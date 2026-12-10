# Nexora Commerce

**Multi-Seller Marketplace Platform**

Eden Sahlie · NXT-2026-01140 · Nexora Technologies Internship Program

---

## Run with Docker

Prerequisite: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Docker Compose v2).

Start everything with a single command from the project root:

```
docker compose up --build
```

- App (nginx-served client): http://localhost:8080
- API (Express server): http://localhost:5000
- Swagger UI: http://localhost:8080/api-docs

The default admin credentials come from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (defaults: `admin@nexora.com` / `Admin@12345`). Override them by setting the variables in a root `.env` file or your environment, e.g.:

```
JWT_SECRET=your-strong-secret
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=YourStrongPassword
```

Change them outside demos. Stop with `docker compose down`; reset all data (including the database volume) with `docker compose down -v`. The seed is idempotent and runs on every start.

---

## Overview

Nexora Commerce is a full-stack web application where independent sellers list products and customers buy from multiple sellers in a single checkout. Payment is simulated. Funds are held after checkout and released only when the customer confirms receipt or the administrator intervenes.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Frontend | React 19, Vite, React Router v7, Axios, Tailwind CSS v4 |
| Backend | Node.js, Express |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| Auth | JWT, bcrypt |

---

## Project Structure

```
nexora-commerce-eden-sahlie/
├── client/          React frontend (Vite)
├── server/          Express REST API
├── docs/            ERD, architecture diagram, API docs, test report
└── README.md
```

---

## Features

- JWT authentication with three roles: Customer, Seller, Admin
- Seller application and admin approval/rejection workflow
- Product catalog with search, category filter, price range filter, sort, and pagination
- Multi-seller cart — one cart, products from multiple sellers
- Simulated checkout — splits order by seller, holds funds (HELD)
- Seller marks orders SHIPPED → DELIVERED
- Customer confirms receipt → funds RELEASED to seller
- Customer reports issue → funds stay HELD, flagged for admin
- Admin resolves disputes — release to seller or refund customer
- Admin cancels unshipped orders — refunds customer and restores stock
- Admin dashboard — platform counts, fund ledger, seller approvals, all orders

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm

---

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/Eden1916/nexora-commerce-eden-sahlie.git
cd nexora-commerce-eden-sahlie
```

### 2. Backend setup

```bash
cd server
npm install
```

Create a `.env` file inside `server/`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/nexora_commerce"
JWT_SECRET="your_jwt_secret_here"
PORT=5000
NODE_ENV=development
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me
ADMIN_NAME=Administrator
```

Run the database migrations:

```bash
npx prisma migrate deploy
```

Generate the Prisma client:

```bash
npx prisma generate
```

Seed the database:

```bash
npm run seed
```
The seed script creates the product categories (Electronics, Fashion, Home & Kitchen, Books, Beauty & Personal Care, Sports & Outdoors, Toys & Games, Groceries) and, because admin accounts are not created through the API, the administrator account from ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME in .env. If ADMIN_PASSWORD is not set, the admin step is skipped. The script is safe to run more than once: existing categories and the existing admin are not duplicated.

### 3. Start the backend

```bash
npm run dev
```

The API runs on `http://localhost:5000`.

### 4. Frontend setup

```bash
cd ../client
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`. All `/api` requests are proxied to the backend automatically.

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret key for signing JWT tokens |
| `PORT` | Backend port (default: 5000) |
| `NODE_ENV` | `development` or `production` |
| `ADMIN_EMAIL` | Email of the administrator created by `npm run seed` |
| `ADMIN_PASSWORD` | Password of the administrator created by `npm run seed` (admin step is skipped if empty) |
| `ADMIN_NAME` | Display name of the administrator (default: `Administrator`)|

---

## API Overview

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | None | Register as customer |
| POST | `/auth/login` | None | Login |
| POST | `/seller/apply` | Customer | Apply as seller |
| GET | `/seller/profile` | Seller | Get own profile |
| PATCH | `/seller/profile` | Seller | Update store info |
| GET | `/categories` | None | List categories |
| GET | `/products` | None | List products (search, filter, paginate) |
| GET | `/products/:id` | None | Product detail |
| POST | `/products` | Seller | Create product |
| PATCH | `/products/:id` | Seller | Update product |
| DELETE | `/products/:id` | Seller | Delete product |
| GET | `/cart` | Customer | Get cart |
| POST | `/cart/items` | Customer | Add item |
| PATCH | `/cart/items/:id` | Customer | Update quantity |
| DELETE | `/cart/items/:id` | Customer | Remove item |
| POST | `/checkout` | Customer | Place order |
| GET | `/orders/my` | Customer | My orders |
| POST | `/orders/seller-orders/:id/confirm` | Customer | Confirm receipt |
| POST | `/orders/seller-orders/:id/report` | Customer | Report issue |
| GET | `/orders/seller` | Seller | Seller's orders |
| PATCH | `/orders/seller-orders/:id/status` | Seller | Update delivery status |
| GET | `/admin/dashboard` | Admin | Counts + fund ledger |
| GET | `/admin/sellers` | Admin | Seller applications |
| PATCH | `/seller/:id/approve` | Admin | Approve seller |
| PATCH | `/seller/:id/reject` | Admin | Reject seller |
| GET | `/admin/disputes` | Admin | Open disputes |
| POST | `/admin/disputes/:id/release` | Admin | Release funds to seller |
| POST | `/admin/disputes/:id/refund` | Admin | Refund customer |
| GET | `/admin/orders` | Admin | All orders |
| POST | `/admin/orders/:id/cancel` | Admin | Cancel PROCESSING order |

Full API documentation is available in `docs/api.md`.

---

## Database

The database has 11 tables: `users`, `seller_profiles`, `categories`, `products`, `carts`, `cart_items`, `orders`, `seller_orders`, `order_items`, `payments`, `fund_transactions`.

ERD is available in `docs/erd.png`.

---

## Running Tests

Manual test cases are documented in `docs/testing-report.md` and can be executed using the Postman collection in `docs/nexora-commerce.postman_collection.json`.

---

## Repository

[https://github.com/Eden1916/nexora-commerce-eden-sahlie](https://github.com/Eden1916/nexora-commerce-eden-sahlie)
