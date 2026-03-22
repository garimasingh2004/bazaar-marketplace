require('express-async-errors');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { createProxyMiddleware } = require('http-proxy-middleware');

const logger = require('./config/logger');
const { authenticate } = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// ─── Security Middleware ──────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(cookieParser());
app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) } }));

// ─── CORS ─────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Refresh-Token']
}));

// ─── Rate Limiting ────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many auth attempts.' }
});

app.use('/api/', globalLimiter);
app.use('/api/auth/', authLimiter);

// ─── Health Check ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({
  status: 'healthy',
  service: 'api-gateway',
  timestamp: new Date().toISOString(),
  services: {
    auth: process.env.AUTH_SERVICE_URL,
    vendor: process.env.VENDOR_SERVICE_URL,
    product: process.env.PRODUCT_SERVICE_URL,
    order: process.env.ORDER_SERVICE_URL,
    payment: process.env.PAYMENT_SERVICE_URL,
    notification: process.env.NOTIFICATION_SERVICE_URL
  }
}));

// ─── Proxy Options Factory ─────────────────────────────────────
const proxyOptions = (target, pathRewrite = {}) => ({
  target,
  changeOrigin: true,
  pathRewrite,
  on: {
    error: (err, req, res) => {
      logger.error(`Proxy error for ${target}: ${err.message}`);
      res.status(503).json({ success: false, message: 'Service temporarily unavailable.' });
    }
  }
});

// ─── Service Routes ───────────────────────────────────────────
// Auth Service (public + protected)
app.use('/api/auth',
  createProxyMiddleware(proxyOptions(process.env.AUTH_SERVICE_URL || 'http://localhost:3001'))
);

// Vendor Service
app.use('/api/vendors',
  createProxyMiddleware(proxyOptions(process.env.VENDOR_SERVICE_URL || 'http://localhost:3002'))
);

// Product Service
app.use('/api/products',
  createProxyMiddleware(proxyOptions(process.env.PRODUCT_SERVICE_URL || 'http://localhost:3003'))
);

// Order Service
app.use('/api/orders',
  authenticate,
  createProxyMiddleware(proxyOptions(process.env.ORDER_SERVICE_URL || 'http://localhost:3004'))
);

// Payment Service
app.use('/api/payments',
  createProxyMiddleware(proxyOptions(process.env.PAYMENT_SERVICE_URL || 'http://localhost:3005'))
);

// Notification Service
app.use('/api/notifications',
  authenticate,
  createProxyMiddleware(proxyOptions(process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3006'))
);

// ─── 404 Handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ─── Error Handler ────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  logger.info(`🚀 API Gateway running on port ${PORT}`);
});

module.exports = app;
