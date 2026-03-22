require('express-async-errors');
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
const axios = require('axios');

const connectDB = require('../../config/database');
const logger = require('../../config/logger');

const app = express();

// Stripe webhook needs raw body
app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());

// ─── Payment Transaction Model ────────────────────────────────
const transactionSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'usd' },
  paymentMethod: String,
  paymentIntentId: String,
  stripeChargeId: String,
  status: { type: String, enum: ['pending', 'processing', 'succeeded', 'failed', 'refunded', 'partially_refunded'], default: 'pending' },
  refundAmount: Number,
  refundId: String,
  refundedAt: Date,
  metadata: mongoose.Schema.Types.Mixed,
  failureCode: String,
  failureMessage: String
}, { timestamps: true });

const Transaction = mongoose.model('Transaction', transactionSchema);

// ─── Routes ───────────────────────────────────────────────────

// Create payment intent
app.post('/create-intent', async (req, res) => {
  const { orderId, amount, currency = 'usd', metadata = {} } = req.body;
  const customerId = req.headers['x-user-id'];

  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(amount * 100), // cents
    currency,
    automatic_payment_methods: { enabled: true },
    metadata: { orderId: orderId?.toString(), customerId: customerId?.toString(), ...metadata }
  });

  await Transaction.create({
    orderId,
    customerId,
    amount,
    currency,
    paymentIntentId: paymentIntent.id,
    status: 'pending',
    metadata
  });

  res.json({
    success: true,
    data: {
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    }
  });
});

// Confirm payment (called after frontend Stripe.js confirms)
app.post('/confirm', async (req, res) => {
  const { paymentIntentId, orderId } = req.body;

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  const status = paymentIntent.status === 'succeeded' ? 'succeeded' : 'failed';
  const transaction = await Transaction.findOneAndUpdate(
    { paymentIntentId },
    { status, stripeChargeId: paymentIntent.latest_charge },
    { new: true }
  );

  if (status === 'succeeded') {
    // Update order payment status
    try {
      await axios.patch(
        `${process.env.ORDER_SERVICE_URL || 'http://localhost:3004'}/${orderId}/status`,
        { status: 'confirmed', note: 'Payment confirmed' },
        { headers: { 'x-user-role': 'admin', 'x-user-id': 'payment-service' } }
      );
    } catch (err) {
      logger.warn(`Order update failed: ${err.message}`);
    }
  }

  res.json({ success: true, data: { status, transaction } });
});

// Refund
app.post('/refund', async (req, res) => {
  const userRole = req.headers['x-user-role'];
  if (!['admin', 'vendor'].includes(userRole)) {
    return res.status(403).json({ success: false, message: 'Not authorized.' });
  }

  const { paymentIntentId, amount, reason = 'requested_by_customer' } = req.body;

  const transaction = await Transaction.findOne({ paymentIntentId });
  if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found.' });

  const refundAmount = amount ? Math.round(amount * 100) : undefined;

  const refund = await stripe.refunds.create({
    payment_intent: paymentIntentId,
    amount: refundAmount,
    reason
  });

  const refundedTotal = (transaction.refundAmount || 0) + (amount || transaction.amount);
  const newStatus = refundedTotal >= transaction.amount ? 'refunded' : 'partially_refunded';

  await Transaction.findByIdAndUpdate(transaction._id, {
    status: newStatus,
    refundAmount: refundedTotal,
    refundId: refund.id,
    refundedAt: new Date()
  });

  res.json({ success: true, data: { refundId: refund.id, status: newStatus } });
});

// Stripe webhook handler
app.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    logger.error(`Webhook signature verification failed: ${err.message}`);
    return res.status(400).json({ error: 'Webhook signature failed.' });
  }

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object;
      await Transaction.findOneAndUpdate(
        { paymentIntentId: pi.id },
        { status: 'succeeded', stripeChargeId: pi.latest_charge }
      );
      logger.info(`Payment succeeded: ${pi.id}`);
      break;
    }
    case 'payment_intent.payment_failed': {
      const pi = event.data.object;
      await Transaction.findOneAndUpdate(
        { paymentIntentId: pi.id },
        { status: 'failed', failureCode: pi.last_payment_error?.code, failureMessage: pi.last_payment_error?.message }
      );
      logger.warn(`Payment failed: ${pi.id}`);
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      logger.info(`Charge refunded: ${charge.id}`);
      break;
    }
  }

  res.json({ received: true });
});

// Get transaction history
app.get('/transactions', async (req, res) => {
  const customerId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  const filter = userRole === 'admin' ? {} : { customerId };
  const { page = 1, limit = 20 } = req.query;

  const [transactions, total] = await Promise.all([
    Transaction.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Transaction.countDocuments(filter)
  ]);

  res.json({ success: true, transactions, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// ─── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3005;
connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017', 'marketplace_payments').then(() => {
  app.listen(PORT, () => logger.info(`💳 Payment Service running on port ${PORT}`));
});

module.exports = app;
