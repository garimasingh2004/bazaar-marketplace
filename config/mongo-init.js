// mongo-init.js — runs once when MongoDB container first starts
db = db.getSiblingDB('marketplace_auth');
db.createCollection('users');
db.users.createIndex({ email: 1 }, { unique: true });

db = db.getSiblingDB('marketplace_vendors');
db.createCollection('vendors');
db.vendors.createIndex({ userId: 1 }, { unique: true });
db.vendors.createIndex({ slug: 1 }, { unique: true });
db.vendors.createIndex({ status: 1 });

db = db.getSiblingDB('marketplace_products');
db.createCollection('products');
db.products.createIndex({ slug: 1 }, { unique: true });
db.products.createIndex({ vendorId: 1, status: 1 });
db.products.createIndex({ category: 1, status: 1 });
db.products.createIndex({ name: 'text', description: 'text' });
db.createCollection('reviews');
db.reviews.createIndex({ productId: 1, userId: 1 }, { unique: true });

db = db.getSiblingDB('marketplace_orders');
db.createCollection('orders');
db.orders.createIndex({ customerId: 1 });
db.orders.createIndex({ orderNumber: 1 }, { unique: true });
db.orders.createIndex({ 'items.vendorId': 1 });

db = db.getSiblingDB('marketplace_payments');
db.createCollection('transactions');
db.transactions.createIndex({ paymentIntentId: 1 });
db.transactions.createIndex({ customerId: 1 });

db = db.getSiblingDB('marketplace_notifications');
db.createCollection('notifications');
db.notifications.createIndex({ userId: 1, isRead: 1 });

print('✅ MongoDB databases and indexes initialized.');
