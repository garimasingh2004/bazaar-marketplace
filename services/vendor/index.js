require('express-async-errors');
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');

const connectDB = require('../../config/database');
const { cache } = require('../../config/redis');
const logger = require('../../config/logger');

const app = express();
app.use(express.json());

// ─── Vendor Model ─────────────────────────────────────────────
const vendorSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  businessName: { type: String, required: true, trim: true },
  slug: { type: String, unique: true },
  description: String,
  logo: String,
  banner: String,
  email: { type: String, required: true },
  phone: String,
  website: String,

  address: {
    street: String,
    city: String,
    state: String,
    country: { type: String, default: 'US' },
    zipCode: String
  },

  bankDetails: {
    accountHolder: String,
    bankName: String,
    accountNumber: String,  // encrypted in real app
    routingNumber: String,
    paypalEmail: String,
    stripeAccountId: String
  },

  status: { type: String, enum: ['pending', 'active', 'suspended', 'rejected'], default: 'pending' },
  commissionRate: { type: Number, default: 10, min: 0, max: 50 }, // platform commission %
  totalRevenue: { type: Number, default: 0 },
  totalOrders: { type: Number, default: 0 },
  totalProducts: { type: Number, default: 0 },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0 },

  categories: [String],
  tags: [String],
  isVerified: { type: Boolean, default: false },
  verifiedAt: Date,
  rejectionReason: String,

  policies: {
    returnPolicy: String,
    shippingPolicy: String,
    privacyPolicy: String
  },

  socialLinks: {
    facebook: String,
    instagram: String,
    twitter: String
  }
}, { timestamps: true });

vendorSchema.index({ businessName: 'text', description: 'text' });
vendorSchema.index({ status: 1, rating: -1 });

const Vendor = mongoose.model('Vendor', vendorSchema);

// ─── Commission Ledger ────────────────────────────────────────
const commissionSchema = new mongoose.Schema({
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, required: true },
  orderAmount: Number,
  commissionRate: Number,
  commissionAmount: Number,
  vendorEarning: Number,
  status: { type: String, enum: ['pending', 'processing', 'paid', 'failed'], default: 'pending' },
  paidAt: Date,
  paymentReference: String
}, { timestamps: true });

const Commission = mongoose.model('Commission', commissionSchema);

// ─── Helpers ──────────────────────────────────────────────────
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
  next();
};

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// ─── Routes ───────────────────────────────────────────────────

// Vendor onboarding
app.post('/onboard', [
  body('businessName').trim().notEmpty(),
  body('email').isEmail().normalizeEmail(),
  body('description').optional().isLength({ max: 1000 })
], validate, async (req, res) => {
  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  if (userRole !== 'vendor' && userRole !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only vendor accounts can onboard.' });
  }

  const existing = await Vendor.findOne({ userId });
  if (existing) return res.status(409).json({ success: false, message: 'Vendor profile already exists.' });

  let slug = slugify(req.body.businessName);
  const slugExists = await Vendor.findOne({ slug });
  if (slugExists) slug = `${slug}-${Date.now()}`;

  const vendor = await Vendor.create({ ...req.body, userId, slug });

  res.status(201).json({ success: true, data: vendor });
});

// Get all vendors (public, paginated, filterable)
app.get('/', async (req, res) => {
  const {
    page = 1, limit = 20, status = 'active',
    search, category, sortBy = 'rating', order = 'desc'
  } = req.query;

  const cacheKey = `vendors:${JSON.stringify(req.query)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return res.json({ success: true, ...cached });

  const filter = { status };
  if (search) filter.$text = { $search: search };
  if (category) filter.categories = category;

  const sort = { [sortBy]: order === 'desc' ? -1 : 1 };
  const skip = (page - 1) * limit;

  const [vendors, total] = await Promise.all([
    Vendor.find(filter).sort(sort).skip(skip).limit(Number(limit))
      .select('-bankDetails -userId'),
    Vendor.countDocuments(filter)
  ]);

  const result = { vendors, total, page: Number(page), pages: Math.ceil(total / limit) };
  await cache.set(cacheKey, result, 300); // 5 min cache

  res.json({ success: true, ...result });
});

// Get vendor by slug (public)
app.get('/slug/:slug', async (req, res) => {
  const vendor = await Vendor.findOne({ slug: req.params.slug, status: 'active' })
    .select('-bankDetails -userId');
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found.' });
  res.json({ success: true, data: vendor });
});

// Get current vendor profile
app.get('/profile', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor profile not found.' });
  res.json({ success: true, data: vendor });
});

// Update vendor profile
app.put('/profile', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const restricted = ['status', 'commissionRate', 'totalRevenue', 'totalOrders', 'isVerified', 'userId'];
  restricted.forEach(f => delete req.body[f]);

  const vendor = await Vendor.findOneAndUpdate(
    { userId },
    { $set: req.body },
    { new: true, runValidators: true }
  );

  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found.' });
  await cache.delPattern('vendors:*');
  res.json({ success: true, data: vendor });
});

// Admin: review vendor application
app.patch('/:id/status', async (req, res) => {
  const userRole = req.headers['x-user-role'];
  if (userRole !== 'admin') return res.status(403).json({ success: false, message: 'Admin only.' });

  const { status, rejectionReason, commissionRate } = req.body;
  const update = { status };
  if (status === 'active') update.verifiedAt = new Date();
  if (rejectionReason) update.rejectionReason = rejectionReason;
  if (commissionRate !== undefined) update.commissionRate = commissionRate;

  const vendor = await Vendor.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found.' });

  await cache.delPattern('vendors:*');
  res.json({ success: true, data: vendor });
});

// Dashboard stats
app.get('/dashboard/stats', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found.' });

  const commissions = await Commission.aggregate([
    { $match: { vendorId: vendor._id } },
    { $group: {
      _id: '$status',
      total: { $sum: '$vendorEarning' },
      count: { $sum: 1 }
    }}
  ]);

  const pending = commissions.find(c => c._id === 'pending');
  const paid = commissions.find(c => c._id === 'paid');

  res.json({
    success: true,
    data: {
      vendor: {
        id: vendor._id,
        businessName: vendor.businessName,
        status: vendor.status,
        rating: vendor.rating,
        reviewCount: vendor.reviewCount
      },
      stats: {
        totalRevenue: vendor.totalRevenue,
        totalOrders: vendor.totalOrders,
        totalProducts: vendor.totalProducts,
        pendingPayout: pending?.total || 0,
        paidPayout: paid?.total || 0
      }
    }
  });
});

// Commission records
app.get('/commissions', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found.' });

  const { page = 1, limit = 20, status } = req.query;
  const filter = { vendorId: vendor._id };
  if (status) filter.status = status;

  const [commissions, total] = await Promise.all([
    Commission.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Commission.countDocuments(filter)
  ]);

  res.json({ success: true, commissions, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// Internal: create commission record (called by order service)
app.post('/commissions/create', async (req, res) => {
  const { vendorId, orderId, orderAmount } = req.body;
  const vendor = await Vendor.findById(vendorId);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found.' });

  const commissionAmount = (orderAmount * vendor.commissionRate) / 100;
  const vendorEarning = orderAmount - commissionAmount;

  const commission = await Commission.create({
    vendorId,
    orderId,
    orderAmount,
    commissionRate: vendor.commissionRate,
    commissionAmount,
    vendorEarning
  });

  // Update vendor stats
  await Vendor.findByIdAndUpdate(vendorId, {
    $inc: { totalRevenue: vendorEarning, totalOrders: 1 }
  });

  res.status(201).json({ success: true, data: commission });
});

// ─── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3002;
connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017', 'marketplace_vendors').then(() => {
  app.listen(PORT, () => logger.info(`🏪 Vendor Service running on port ${PORT}`));
});

module.exports = app;
