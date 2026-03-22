require('express-async-errors');
require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const mongoose = require('mongoose');

const connectDB = require('../../config/database');
const { cache } = require('../../config/redis');
const logger = require('../../config/logger');

const app = express();
app.use(express.json());

// ─── User Model ───────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'vendor', 'admin'], default: 'customer' },
  avatar: String,
  phone: String,
  isVerified: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  refreshTokens: [{ token: String, createdAt: { type: Date, default: Date.now } }],
  lastLogin: Date,
  passwordChangedAt: Date,
  resetPasswordToken: String,
  resetPasswordExpires: Date
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function(candidate) {
  return bcrypt.compare(candidate, this.password);
};

const User = mongoose.model('User', userSchema);

// ─── Token Helpers ────────────────────────────────────────────
const generateTokens = (user) => {
  const payload = { id: user._id, email: user.email, role: user.role };
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

// ─── Validation ───────────────────────────────────────────────
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
  next();
};

// ─── Routes ───────────────────────────────────────────────────
app.post('/register', [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be 8+ characters'),
  body('role').optional().isIn(['customer', 'vendor'])
], validate, async (req, res) => {
  const { name, email, password, role = 'customer', phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ success: false, message: 'Email already registered.' });

  const user = await User.create({ name, email, password, role, phone });
  const { accessToken, refreshToken } = generateTokens(user);

  user.refreshTokens.push({ token: refreshToken });
  await user.save();

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: {
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken
    }
  });
});

app.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], validate, async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email, isActive: true }).select('+password');
  if (!user || !await user.comparePassword(password)) {
    return res.status(401).json({ success: false, message: 'Invalid credentials.' });
  }

  const { accessToken, refreshToken } = generateTokens(user);
  user.refreshTokens.push({ token: refreshToken });
  user.lastLogin = new Date();
  // Keep only last 5 refresh tokens
  if (user.refreshTokens.length > 5) user.refreshTokens.shift();
  await user.save();

  res.json({
    success: true,
    data: {
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
      accessToken,
      refreshToken
    }
  });
});

app.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ success: false, message: 'Refresh token required.' });

  // Check blacklist
  const isBlacklisted = await cache.get(`blacklist:${refreshToken}`);
  if (isBlacklisted) return res.status(401).json({ success: false, message: 'Token revoked.' });

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);

    if (!user || !user.refreshTokens.find(t => t.token === refreshToken)) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token.' });
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user);

    // Rotate refresh token
    user.refreshTokens = user.refreshTokens.filter(t => t.token !== refreshToken);
    user.refreshTokens.push({ token: newRefreshToken });
    await user.save();

    res.json({ success: true, data: { accessToken, refreshToken: newRefreshToken } });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
  }
});

app.post('/logout', async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    // Blacklist for 7 days
    await cache.set(`blacklist:${refreshToken}`, true, 7 * 24 * 3600);
    await User.findOneAndUpdate(
      { 'refreshTokens.token': refreshToken },
      { $pull: { refreshTokens: { token: refreshToken } } }
    );
  }
  res.json({ success: true, message: 'Logged out successfully.' });
});

app.get('/me', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized.' });

  const user = await User.findById(userId).select('-password -refreshTokens');
  if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

  res.json({ success: true, data: user });
});

app.put('/me', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { name, phone, avatar } = req.body;

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { name, phone, avatar } },
    { new: true, runValidators: true }
  ).select('-password -refreshTokens');

  res.json({ success: true, data: user });
});

// ─── Start Service ────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';

connectDB(MONGODB_URI, 'marketplace_auth').then(() => {
  app.listen(PORT, () => logger.info(`🔐 Auth Service running on port ${PORT}`));
});

module.exports = app;
