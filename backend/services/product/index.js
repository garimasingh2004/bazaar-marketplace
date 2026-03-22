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

// ─── Product Model ────────────────────────────────────────────
const productSchema = new mongoose.Schema({
  vendorId: { type: mongoose.Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true },
  slug: { type: String, unique: true },
  description: { type: String, required: true },
  shortDescription: String,
  sku: { type: String, unique: true, sparse: true },

  category: { type: String, required: true },
  subCategory: String,
  tags: [String],
  brand: String,

  images: [{
    url: { type: String, required: true },
    alt: String,
    isPrimary: { type: Boolean, default: false }
  }],

  price: { type: Number, required: true, min: 0 },
  comparePrice: Number, // original price for showing discount
  costPrice: Number,    // vendor cost (private)

  variants: [{
    name: String,       // e.g., "Size", "Color"
    options: [{
      value: String,
      price: Number,
      stock: Number,
      sku: String,
      image: String
    }]
  }],

  inventory: {
    stock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    trackInventory: { type: Boolean, default: true },
    allowBackorder: { type: Boolean, default: false }
  },

  shipping: {
    weight: Number,
    dimensions: { length: Number, width: Number, height: Number },
    freeShipping: { type: Boolean, default: false },
    shippingClass: String
  },

  seo: {
    metaTitle: String,
    metaDescription: String,
    keywords: [String]
  },

  status: { type: String, enum: ['draft', 'active', 'archived', 'out_of_stock'], default: 'draft' },
  isApproved: { type: Boolean, default: false },
  approvedAt: Date,
  isFeatured: { type: Boolean, default: false },

  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0 },
  salesCount: { type: Number, default: 0 },
  viewCount: { type: Number, default: 0 }
}, { timestamps: true });

productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ vendorId: 1, status: 1 });
productSchema.index({ category: 1, status: 1, rating: -1 });
productSchema.index({ price: 1, status: 1 });

const Product = mongoose.model('Product', productSchema);

// ─── Review Model ─────────────────────────────────────────────
const reviewSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, required: true },
  userName: String,
  userAvatar: String,

  rating: { type: Number, required: true, min: 1, max: 5 },
  title: String,
  body: { type: String, required: true },
  images: [String],

  pros: [String],
  cons: [String],

  isVerifiedPurchase: { type: Boolean, default: true },
  isApproved: { type: Boolean, default: true },
  helpfulCount: { type: Number, default: 0 },
  reportCount: { type: Number, default: 0 },

  vendorReply: {
    body: String,
    repliedAt: Date
  }
}, { timestamps: true });

reviewSchema.index({ productId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, productId: 1 }, { unique: true });

const Review = mongoose.model('Review', reviewSchema);

// ─── Helpers ──────────────────────────────────────────────────
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
  next();
};

const generateSlug = async (name) => {
  let base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  let slug = base;
  let count = 0;
  while (await Product.findOne({ slug })) {
    slug = `${base}-${++count}`;
  }
  return slug;
};

const updateProductRating = async (productId) => {
  const result = await Review.aggregate([
    { $match: { productId: new mongoose.Types.ObjectId(productId), isApproved: true } },
    { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  if (result.length) {
    await Product.findByIdAndUpdate(productId, {
      rating: Math.round(result[0].avgRating * 10) / 10,
      reviewCount: result[0].count
    });
  }
};

// ─── Product Routes ───────────────────────────────────────────
app.post('/', [
  body('name').trim().notEmpty(),
  body('description').notEmpty(),
  body('price').isFloat({ min: 0 }),
  body('category').notEmpty()
], validate, async (req, res) => {
  const vendorId = req.headers['x-vendor-id'] || req.body.vendorId;
  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  if (userRole !== 'vendor' && userRole !== 'admin') {
    return res.status(403).json({ success: false, message: 'Vendors only.' });
  }

  const slug = await generateSlug(req.body.name);
  const product = await Product.create({ ...req.body, vendorId: vendorId || userId, slug });

  await cache.delPattern('products:*');
  res.status(201).json({ success: true, data: product });
});

app.get('/', async (req, res) => {
  const {
    page = 1, limit = 24, category, subCategory, vendorId,
    search, minPrice, maxPrice, sortBy = 'createdAt', order = 'desc',
    status = 'active', featured
  } = req.query;

  const cacheKey = `products:list:${JSON.stringify(req.query)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return res.json({ success: true, ...cached });

  const filter = { status, isApproved: true };
  if (search) filter.$text = { $search: search };
  if (category) filter.category = category;
  if (subCategory) filter.subCategory = subCategory;
  if (vendorId) filter.vendorId = vendorId;
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }
  if (featured === 'true') filter.isFeatured = true;

  const sort = { [sortBy]: order === 'desc' ? -1 : 1 };
  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(Number(limit)).select('-costPrice'),
    Product.countDocuments(filter)
  ]);

  const result = { products, total, page: Number(page), pages: Math.ceil(total / limit) };
  await cache.set(cacheKey, result, 120);
  res.json({ success: true, ...result });
});

app.get('/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).select('-costPrice');
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  // Increment view count async
  Product.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } }).exec();

  res.json({ success: true, data: product });
});

app.get('/slug/:slug', async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, status: 'active', isApproved: true })
    .select('-costPrice');
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });
  Product.findByIdAndUpdate(product._id, { $inc: { viewCount: 1 } }).exec();
  res.json({ success: true, data: product });
});

app.put('/:id', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];
  const restricted = ['vendorId', 'slug', 'salesCount', 'viewCount', 'rating', 'reviewCount'];
  restricted.forEach(f => delete req.body[f]);
  if (userRole !== 'admin') delete req.body.isApproved;

  const filter = { _id: req.params.id };
  if (userRole !== 'admin') filter.vendorId = userId;

  const product = await Product.findOneAndUpdate(filter, { $set: req.body }, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  await cache.delPattern('products:*');
  res.json({ success: true, data: product });
});

app.delete('/:id', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  const filter = { _id: req.params.id };
  if (userRole !== 'admin') filter.vendorId = userId;

  const product = await Product.findOneAndUpdate(filter, { status: 'archived' }, { new: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  await cache.delPattern('products:*');
  res.json({ success: true, message: 'Product archived.' });
});

// Admin: approve product
app.patch('/:id/approve', async (req, res) => {
  if (req.headers['x-user-role'] !== 'admin') return res.status(403).json({ success: false, message: 'Admin only.' });
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { isApproved: true, approvedAt: new Date(), status: 'active' },
    { new: true }
  );
  await cache.delPattern('products:*');
  res.json({ success: true, data: product });
});

// ─── Review Routes ────────────────────────────────────────────
app.post('/:productId/reviews', [
  body('rating').isInt({ min: 1, max: 5 }),
  body('body').trim().notEmpty().isLength({ min: 10 })
], validate, async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { productId } = req.params;

  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  const existing = await Review.findOne({ userId, productId });
  if (existing) return res.status(409).json({ success: false, message: 'You have already reviewed this product.' });

  const review = await Review.create({
    ...req.body,
    productId,
    vendorId: product.vendorId,
    userId,
    userName: req.headers['x-user-name'] || 'Customer'
  });

  await updateProductRating(productId);
  await cache.del(`product:reviews:${productId}`);

  res.status(201).json({ success: true, data: review });
});

app.get('/:productId/reviews', async (req, res) => {
  const { productId } = req.params;
  const { page = 1, limit = 10, sortBy = 'createdAt', rating } = req.query;

  const cacheKey = `product:reviews:${productId}:${JSON.stringify(req.query)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return res.json({ success: true, ...cached });

  const filter = { productId, isApproved: true };
  if (rating) filter.rating = Number(rating);

  const [reviews, total, ratingBreakdown] = await Promise.all([
    Review.find(filter).sort({ [sortBy]: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Review.countDocuments(filter),
    Review.aggregate([
      { $match: { productId: new mongoose.Types.ObjectId(productId), isApproved: true } },
      { $group: { _id: '$rating', count: { $sum: 1 } } }
    ])
  ]);

  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  ratingBreakdown.forEach(r => { breakdown[r._id] = r.count; });

  const result = { reviews, total, page: Number(page), pages: Math.ceil(total / limit), ratingBreakdown: breakdown };
  await cache.set(cacheKey, result, 300);
  res.json({ success: true, ...result });
});

app.post('/:productId/reviews/:reviewId/helpful', async (req, res) => {
  const review = await Review.findByIdAndUpdate(
    req.params.reviewId,
    { $inc: { helpfulCount: 1 } },
    { new: true }
  );
  res.json({ success: true, helpfulCount: review.helpfulCount });
});

// Vendor reply to review
app.post('/:productId/reviews/:reviewId/reply', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const product = await Product.findOne({ _id: req.params.productId, vendorId: userId });
  if (!product) return res.status(403).json({ success: false, message: 'Not your product.' });

  const review = await Review.findByIdAndUpdate(
    req.params.reviewId,
    { vendorReply: { body: req.body.body, repliedAt: new Date() } },
    { new: true }
  );
  res.json({ success: true, data: review });
});

// Categories
app.get('/meta/categories', async (req, res) => {
  const categories = await Product.distinct('category', { status: 'active', isApproved: true });
  res.json({ success: true, data: categories });
});

// ─── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3003;
connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017', 'marketplace_products').then(() => {
  app.listen(PORT, () => logger.info(`📦 Product Service running on port ${PORT}`));
});

module.exports = app;
