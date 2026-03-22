require('express-async-errors');
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const axios = require('axios');

const connectDB = require('../../config/database');
const { cache } = require('../../config/redis');
const logger = require('../../config/logger');

const app = express();
app.use(express.json());

// ─── Order Model ──────────────────────────────────────────────
const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, required: true },
  customerEmail: String,
  customerName: String,

  items: [{
    productId: { type: mongoose.Schema.Types.ObjectId, required: true },
    vendorId: { type: mongoose.Schema.Types.ObjectId, required: true },
    productName: String,
    productImage: String,
    variantName: String,
    variantValue: String,
    sku: String,
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    commissionRate: Number,
    commissionAmount: Number,
    vendorEarning: Number
  }],

  subTotal: { type: Number, required: true },
  shippingCost: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, required: true },

  couponCode: String,
  couponDiscount: Number,

  shippingAddress: {
    fullName: String,
    phone: String,
    street: String,
    city: String,
    state: String,
    country: String,
    zipCode: String
  },

  billingAddress: {
    fullName: String,
    street: String,
    city: String,
    state: String,
    country: String,
    zipCode: String
  },

  status: {
    type: String,
    enum: ['pending', 'payment_pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'refunded', 'return_requested', 'returned'],
    default: 'pending'
  },

  paymentStatus: { type: String, enum: ['pending', 'processing', 'paid', 'failed', 'refunded'], default: 'pending' },
  paymentMethod: String,
  paymentIntentId: String,
  paidAt: Date,

  shipping: {
    carrier: String,
    trackingNumber: String,
    trackingUrl: String,
    estimatedDelivery: Date,
    shippedAt: Date,
    deliveredAt: Date
  },

  statusHistory: [{
    status: String,
    note: String,
    updatedBy: mongoose.Schema.Types.ObjectId,
    timestamp: { type: Date, default: Date.now }
  }],

  notes: String,
  cancelReason: String,
  returnReason: String,
  refundAmount: Number,
  refundedAt: Date,

  isReviewed: { type: Boolean, default: false }
}, { timestamps: true });

orderSchema.pre('save', async function(next) {
  if (!this.orderNumber) {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substr(2, 4).toUpperCase();
    this.orderNumber = `MKT-${timestamp}-${random}`;
  }
  next();
});

orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ 'items.vendorId': 1, status: 1 });
orderSchema.index({ orderNumber: 1 });

const Order = mongoose.model('Order', orderSchema);

// ─── Helpers ──────────────────────────────────────────────────
const notifyService = async (event, data) => {
  try {
    await axios.post(`${process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3006'}/internal/send`, {
      event, data
    });
  } catch (err) {
    logger.warn(`Notification failed: ${err.message}`);
  }
};

const recordCommission = async (item, orderId) => {
  try {
    await axios.post(`${process.env.VENDOR_SERVICE_URL || 'http://localhost:3002'}/commissions/create`, {
      vendorId: item.vendorId,
      orderId,
      orderAmount: item.totalPrice
    });
  } catch (err) {
    logger.warn(`Commission recording failed: ${err.message}`);
  }
};

// ─── Routes ───────────────────────────────────────────────────

// Create order
app.post('/', async (req, res) => {
  const customerId = req.headers['x-user-id'];
  const { items, shippingAddress, billingAddress, paymentMethod, couponCode, notes } = req.body;

  if (!items?.length) return res.status(400).json({ success: false, message: 'Order must have items.' });

  // Calculate totals
  const subTotal = items.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  const shippingCost = req.body.shippingCost || 0;
  const tax = Math.round(subTotal * 0.08 * 100) / 100; // 8% tax
  const couponDiscount = req.body.couponDiscount || 0;
  const discount = couponDiscount;
  const total = subTotal + shippingCost + tax - discount;

  const processedItems = items.map(item => ({
    ...item,
    totalPrice: item.unitPrice * item.quantity
  }));

  const order = await Order.create({
    customerId,
    customerEmail: req.headers['x-user-email'],
    customerName: req.headers['x-user-name'],
    items: processedItems,
    subTotal,
    shippingCost,
    tax,
    discount,
    total,
    couponCode,
    couponDiscount,
    shippingAddress,
    billingAddress: billingAddress || shippingAddress,
    paymentMethod,
    notes,
    statusHistory: [{ status: 'pending', note: 'Order created' }]
  });

  // Send notification
  await notifyService('order.created', { order, customerEmail: req.headers['x-user-email'] });

  res.status(201).json({ success: true, data: order });
});

// Get customer orders
app.get('/my-orders', async (req, res) => {
  const customerId = req.headers['x-user-id'];
  const { page = 1, limit = 10, status } = req.query;

  const filter = { customerId };
  if (status) filter.status = status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Order.countDocuments(filter)
  ]);

  res.json({ success: true, orders, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// Get single order
app.get('/:id', async (req, res) => {
  const customerId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  const filter = { _id: req.params.id };
  if (userRole !== 'admin') filter.customerId = customerId;

  const order = await Order.findOne(filter);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  res.json({ success: true, data: order });
});

// Track order by order number (public with email verification)
app.get('/track/:orderNumber', async (req, res) => {
  const { email } = req.query;
  const order = await Order.findOne({ orderNumber: req.params.orderNumber }).select(
    'orderNumber status shipping statusHistory items.productName items.quantity shippingAddress createdAt'
  );

  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  res.json({
    success: true,
    data: {
      orderNumber: order.orderNumber,
      status: order.status,
      shipping: order.shipping,
      statusHistory: order.statusHistory,
      estimatedDelivery: order.shipping?.estimatedDelivery,
      itemCount: order.items.length
    }
  });
});

// Update order status (vendor/admin)
app.patch('/:id/status', async (req, res) => {
  const userRole = req.headers['x-user-role'];
  const userId = req.headers['x-user-id'];
  const { status, note, trackingNumber, carrier, trackingUrl, estimatedDelivery } = req.body;

  const allowedVendorTransitions = ['processing', 'shipped', 'delivered'];
  if (userRole === 'vendor' && !allowedVendorTransitions.includes(status)) {
    return res.status(403).json({ success: false, message: `Vendors cannot set status to ${status}.` });
  }

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  const update = {
    status,
    $push: { statusHistory: { status, note: note || `Status updated to ${status}`, updatedBy: userId } }
  };

  if (status === 'shipped') {
    update['shipping.trackingNumber'] = trackingNumber;
    update['shipping.carrier'] = carrier;
    update['shipping.trackingUrl'] = trackingUrl;
    update['shipping.estimatedDelivery'] = estimatedDelivery;
    update['shipping.shippedAt'] = new Date();
  }

  if (status === 'delivered') {
    update['shipping.deliveredAt'] = new Date();
  }

  if (status === 'confirmed') {
    // Record commissions for all items
    for (const item of order.items) {
      await recordCommission(item, order._id);
    }
  }

  await Order.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  const updated = await Order.findById(req.params.id);

  // Notify customer
  await notifyService(`order.${status}`, { order: updated });

  res.json({ success: true, data: updated });
});

// Cancel order
app.post('/:id/cancel', async (req, res) => {
  const customerId = req.headers['x-user-id'];
  const { reason } = req.body;

  const order = await Order.findOne({ _id: req.params.id, customerId });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  const cancellable = ['pending', 'payment_pending', 'confirmed'];
  if (!cancellable.includes(order.status)) {
    return res.status(400).json({ success: false, message: 'This order cannot be cancelled.' });
  }

  await Order.findByIdAndUpdate(req.params.id, {
    status: 'cancelled',
    cancelReason: reason,
    $push: { statusHistory: { status: 'cancelled', note: reason || 'Cancelled by customer', updatedBy: customerId } }
  });

  await notifyService('order.cancelled', { orderId: req.params.id, reason });
  res.json({ success: true, message: 'Order cancelled.' });
});

// Vendor orders
app.get('/vendor/orders', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { page = 1, limit = 20, status } = req.query;

  const filter = { 'items.vendorId': new mongoose.Types.ObjectId(userId) };
  if (status) filter.status = status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Order.countDocuments(filter)
  ]);

  res.json({ success: true, orders, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// Admin all orders
app.get('/admin/all', async (req, res) => {
  if (req.headers['x-user-role'] !== 'admin') return res.status(403).json({ success: false, message: 'Admin only.' });
  const { page = 1, limit = 20, status, search } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (search) filter.orderNumber = new RegExp(search, 'i');

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Order.countDocuments(filter)
  ]);

  res.json({ success: true, orders, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// Admin stats
app.get('/admin/stats', async (req, res) => {
  if (req.headers['x-user-role'] !== 'admin') return res.status(403).json({ success: false, message: 'Admin only.' });

  const [statusCounts, revenueByDay] = await Promise.all([
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, revenue: { $sum: '$total' } } }]),
    Order.aggregate([
      { $match: { paymentStatus: 'paid', createdAt: { $gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ])
  ]);

  res.json({ success: true, data: { statusCounts, revenueByDay } });
});

// ─── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3004;
connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017', 'marketplace_orders').then(() => {
  app.listen(PORT, () => logger.info(`📋 Order Service running on port ${PORT}`));
});

module.exports = app;
