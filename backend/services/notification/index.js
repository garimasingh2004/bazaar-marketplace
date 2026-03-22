require('express-async-errors');
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const sgMail = require('@sendgrid/mail');

const connectDB = require('../../config/database');
const logger = require('../../config/logger');

if (process.env.SENDGRID_API_KEY) sgMail.setApiKey(process.env.SENDGRID_API_KEY);

const app = express();
app.use(express.json());

// ─── Notification Model ───────────────────────────────────────
const notificationSchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.ObjectId,
  type: { type: String, enum: ['email', 'in_app', 'push', 'sms'], default: 'in_app' },
  event: String,
  title: { type: String, required: true },
  body: { type: String, required: true },
  data: mongoose.Schema.Types.Mixed,
  isRead: { type: Boolean, default: false },
  readAt: Date,
  emailStatus: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
  emailSentAt: Date
}, { timestamps: true });

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

// ─── Email Templates ──────────────────────────────────────────
const emailTemplates = {
  'order.created': (data) => ({
    subject: `Order Confirmed - #${data.order?.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #6366f1;">Order Confirmed! 🎉</h2>
        <p>Thank you for your order. We've received your order and will notify you when it's processed.</p>
        <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <strong>Order #${data.order?.orderNumber}</strong><br/>
          Total: $${data.order?.total?.toFixed(2)}
        </div>
        <p>You'll receive shipping updates as your order progresses.</p>
      </div>
    `
  }),
  'order.shipped': (data) => ({
    subject: `Your order #${data.order?.orderNumber} has shipped!`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10b981;">Your Order is on the Way! 📦</h2>
        <p>Your order has been shipped and is on its way to you.</p>
        ${data.order?.shipping?.trackingNumber ? `
          <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <strong>Tracking Number:</strong> ${data.order.shipping.trackingNumber}<br/>
            <strong>Carrier:</strong> ${data.order.shipping.carrier || 'Standard Shipping'}
          </div>
        ` : ''}
      </div>
    `
  }),
  'order.delivered': (data) => ({
    subject: `Order #${data.order?.orderNumber} Delivered!`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10b981;">Order Delivered! ✅</h2>
        <p>Your order has been delivered. We hope you love your purchase!</p>
        <p>Please leave a review to help other customers.</p>
      </div>
    `
  }),
  'vendor.approved': (data) => ({
    subject: 'Your vendor application has been approved!',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #6366f1;">Welcome to the Marketplace! 🚀</h2>
        <p>Congratulations! Your vendor application for <strong>${data.businessName}</strong> has been approved.</p>
        <p>You can now start adding products and selling on our platform.</p>
      </div>
    `
  })
};

const sendEmail = async (to, event, data) => {
  const template = emailTemplates[event];
  if (!template || !process.env.SENDGRID_API_KEY) {
    logger.info(`Email template for ${event} not sent (no template or API key)`);
    return false;
  }

  const { subject, html } = template(data);
  try {
    await sgMail.send({
      to,
      from: process.env.FROM_EMAIL || 'noreply@marketplace.com',
      subject,
      html
    });
    return true;
  } catch (err) {
    logger.error(`Email send failed: ${err.message}`);
    return false;
  }
};

// ─── Routes ───────────────────────────────────────────────────

// Get user notifications
app.get('/', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { page = 1, limit = 20, unread } = req.query;

  const filter = { userId, type: 'in_app' };
  if (unread === 'true') filter.isRead = false;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, type: 'in_app', isRead: false })
  ]);

  res.json({ success: true, notifications, total, unreadCount, page: Number(page), pages: Math.ceil(total / limit) });
});

// Mark as read
app.patch('/:id/read', async (req, res) => {
  const userId = req.headers['x-user-id'];
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId },
    { isRead: true, readAt: new Date() }
  );
  res.json({ success: true });
});

// Mark all as read
app.patch('/read-all', async (req, res) => {
  const userId = req.headers['x-user-id'];
  await Notification.updateMany({ userId, isRead: false }, { isRead: true, readAt: new Date() });
  res.json({ success: true });
});

// Internal: send notification from other services
app.post('/internal/send', async (req, res) => {
  const { event, data } = req.body;

  // Determine recipient
  let userId = data.order?.customerId || data.userId;
  let email = data.customerEmail || data.email;

  const notificationMap = {
    'order.created': { title: 'Order Placed', body: `Your order #${data.order?.orderNumber} has been confirmed.` },
    'order.confirmed': { title: 'Order Confirmed', body: `Your order #${data.order?.orderNumber} is being prepared.` },
    'order.shipped': { title: 'Order Shipped', body: `Your order #${data.order?.orderNumber} is on its way!` },
    'order.delivered': { title: 'Order Delivered', body: `Your order #${data.order?.orderNumber} has been delivered.` },
    'order.cancelled': { title: 'Order Cancelled', body: `Your order has been cancelled.` },
    'vendor.approved': { title: 'Vendor Approved', body: `Your vendor application has been approved!` }
  };

  const notifData = notificationMap[event];
  if (notifData && userId) {
    await Notification.create({
      userId,
      type: 'in_app',
      event,
      ...notifData,
      data
    });
  }

  // Send email
  if (email) {
    const sent = await sendEmail(email, event, data);
    if (userId && notifData) {
      await Notification.findOneAndUpdate(
        { userId, event, type: 'in_app', createdAt: { $gte: new Date(Date.now() - 60000) } },
        { emailStatus: sent ? 'sent' : 'failed', emailSentAt: sent ? new Date() : undefined }
      );
    }
  }

  res.json({ success: true });
});

// ─── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3006;
connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017', 'marketplace_notifications').then(() => {
  app.listen(PORT, () => logger.info(`🔔 Notification Service running on port ${PORT}`));
});

module.exports = app;
