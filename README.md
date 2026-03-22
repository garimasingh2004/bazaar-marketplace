# Bazaar — Multi-Vendor Marketplace

A production-grade, full-stack multi-vendor marketplace built with the MERN stack and a microservices architecture.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        React Frontend                        │
│              (Vite + Tailwind + Zustand + RQ)                │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP
┌──────────────────────────▼──────────────────────────────────┐
│                      API Gateway                             │
│         (Express · Rate Limiting · JWT Auth · Proxy)         │
└───┬─────────┬──────────┬──────────┬──────────┬─────────────┘
    │         │          │          │          │
 :3001     :3002      :3003      :3004      :3005     :3006
Auth      Vendor    Product    Order     Payment  Notification
Service   Service   Service    Service   Service   Service
    │         │          │          │          │          │
    └─────────┴──────────┴──────────┴──────────┴──────────┘
                           │                │
                       MongoDB           Redis
                   (6 databases)        (cache)
```

## Features

### Customer
- Browse & search products with filters (category, price, rating)
- Product detail pages with image gallery, variants, reviews
- Shopping cart with quantity management
- Secure checkout with Stripe
- Order tracking (by order number)
- Account dashboard with order history

### Vendor
- Self-service onboarding with business profile
- Product management (CRUD, inventory, variants, images)
- Order management with status updates & shipment tracking
- Commission & earnings dashboard with charts
- Customer review replies

### Admin
- Vendor application approval/rejection workflow
- Platform-wide product moderation
- Order management across all vendors
- Revenue analytics dashboard

### Technical
- 6 independent microservices (auth, vendor, product, order, payment, notification)
- JWT access + refresh token rotation
- Redis caching for product/vendor listings
- Stripe PaymentIntents + webhook handling
- SendGrid transactional email
- Docker Compose for one-command deployment

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Framer Motion |
| State | Zustand (auth, cart), TanStack Query (server state) |
| Backend | Node.js, Express.js |
| Database | MongoDB (Mongoose) — 1 DB per service |
| Cache | Redis (ioredis) |
| Auth | JWT (access + refresh tokens) |
| Payments | Stripe PaymentIntents |
| Email | SendGrid |
| Storage | AWS S3 (for images) |
| Deploy | Docker + Docker Compose |

---

## Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- MongoDB (local or Atlas)
- Redis

### 1. Clone and install

```bash
git clone <repo>
cd marketplace
npm run install:all
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your values:
# - JWT_SECRET and JWT_REFRESH_SECRET (openssl rand -hex 64)
# - STRIPE_SECRET_KEY (from Stripe dashboard)
# - SENDGRID_API_KEY (optional)
```

### 3a. Run with Docker (recommended)

```bash
docker-compose up -d
```

Access:
- Frontend: http://localhost:3000
- API Gateway: http://localhost:5000

### 3b. Run locally (development)

```bash
# Terminal 1 — Start all backend microservices
cd backend
npm run dev:all

# Terminal 2 — Start frontend
cd frontend
npm run dev
```

---

## Microservice Ports

| Service | Port | Database |
|---|---|---|
| API Gateway | 5000 | — |
| Auth Service | 3001 | marketplace_auth |
| Vendor Service | 3002 | marketplace_vendors |
| Product Service | 3003 | marketplace_products |
| Order Service | 3004 | marketplace_orders |
| Payment Service | 3005 | marketplace_payments |
| Notification Service | 3006 | marketplace_notifications |

---

## API Reference

### Auth (`/api/auth`)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Create account |
| POST | `/login` | Sign in |
| POST | `/refresh` | Refresh access token |
| POST | `/logout` | Sign out |
| GET | `/me` | Get current user |
| PUT | `/me` | Update profile |

### Vendors (`/api/vendors`)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/onboard` | Submit vendor application |
| GET | `/` | List active vendors |
| GET | `/slug/:slug` | Get vendor by slug |
| GET | `/profile` | Get own vendor profile |
| PUT | `/profile` | Update own profile |
| PATCH | `/:id/status` | Admin: approve/reject |
| GET | `/dashboard/stats` | Vendor dashboard stats |
| GET | `/commissions` | Vendor commission ledger |

### Products (`/api/products`)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List products (filterable) |
| POST | `/` | Create product (vendor) |
| GET | `/:id` | Get product by ID |
| GET | `/slug/:slug` | Get product by slug |
| PUT | `/:id` | Update product |
| DELETE | `/:id` | Archive product |
| PATCH | `/:id/approve` | Admin: approve product |
| GET | `/:id/reviews` | Get product reviews |
| POST | `/:id/reviews` | Submit review |
| POST | `/:id/reviews/:reviewId/reply` | Vendor reply to review |

### Orders (`/api/orders`)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create order |
| GET | `/my-orders` | Customer's orders |
| GET | `/:id` | Get order detail |
| GET | `/track/:orderNumber` | Public order tracking |
| PATCH | `/:id/status` | Update order status |
| POST | `/:id/cancel` | Cancel order |
| GET | `/vendor/orders` | Vendor's orders |
| GET | `/admin/all` | Admin: all orders |

### Payments (`/api/payments`)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/create-intent` | Create Stripe PaymentIntent |
| POST | `/confirm` | Confirm payment |
| POST | `/refund` | Issue refund |
| POST | `/webhook` | Stripe webhook |
| GET | `/transactions` | Transaction history |

---

## Project Structure

```
marketplace/
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── server.js               # API Gateway
│   ├── middleware/
│   │   ├── auth.js             # JWT verification
│   │   └── errorHandler.js
│   ├── config/
│   │   ├── database.js
│   │   ├── redis.js
│   │   └── logger.js
│   └── services/
│       ├── auth/index.js
│       ├── vendor/index.js
│       ├── product/index.js
│       ├── order/index.js
│       ├── payment/index.js
│       └── notification/index.js
└── frontend/
    └── src/
        ├── App.jsx              # Routes
        ├── store/
        │   ├── authStore.js     # Auth (Zustand)
        │   └── cartStore.js     # Cart (Zustand)
        ├── utils/
        │   ├── api.js           # Axios + interceptors
        │   └── helpers.js
        ├── components/
        │   ├── shared/          # PublicLayout, UI, ProductCard
        │   ├── vendor/          # VendorLayout
        │   └── admin/           # AdminLayout
        └── pages/
            ├── HomePage.jsx
            ├── ProductsPage.jsx
            ├── ProductDetailPage.jsx
            ├── CartPage.jsx
            ├── CheckoutPage.jsx
            ├── OrderTrackingPage.jsx
            ├── VendorStorePage.jsx
            ├── LoginPage.jsx
            ├── RegisterPage.jsx
            ├── admin/
            │   ├── Dashboard.jsx
            │   ├── Vendors.jsx
            │   ├── Products.jsx
            │   └── Orders.jsx
            ├── vendor/
            │   ├── Dashboard.jsx
            │   ├── Products.jsx
            │   ├── Orders.jsx
            │   ├── Commissions.jsx
            │   └── Onboarding.jsx
            └── customer/
                ├── OrdersPage.jsx
                └── ProfilePage.jsx
```

---

## Stripe Integration

1. Create a Stripe account at https://stripe.com
2. Add `STRIPE_SECRET_KEY` and `VITE_STRIPE_PUBLIC_KEY` to `.env`
3. For webhooks locally, use Stripe CLI:
```bash
stripe listen --forward-to localhost:3005/webhook
# Copy the webhook secret into STRIPE_WEBHOOK_SECRET
```

## Creating an Admin Account

After registering a normal account, update the user role in MongoDB:
```js
// In MongoDB shell or Compass
db.users.updateOne({ email: "admin@yoursite.com" }, { $set: { role: "admin" } })
```

---

## License

MIT
