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

**Docker admin credentials** default to `admin@nexora.com` / `Admin@12345`. Override them with a root `.env` file (see `.env.example`):

```
JWT_SECRET=your-strong-secret
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=YourStrongPassword
ADMIN_NAME=Nexora Admin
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

## Features by Role

**Customer**
- Browse and search the product catalog with category filter, price range, sort, and pagination
- Multi-seller cart (one cart, products from many sellers)
- Checkout with required phone number appended to shipping address (format: `address | Phone: +251...`)
- Order tracking with overall computed status (Processing / In progress / Completed / Cancelled)
- Confirm receipt to release held funds to the seller
- Report an issue to flag a seller order for admin review
- Navbar notification badges: cart quantity, unseen order-status changes

**Seller**
- Apply to become a seller; profile accessible from PENDING status
- Manage store profile (store name, description)
- Product management: create, update, hide, delete — requires APPROVED status
- Order fulfilment: update delivery status through PROCESSING → SHIPPED → DELIVERED
- Navbar badge for PROCESSING orders

**Admin**
- Approve or reject seller applications
- View all orders across the platform; cancel any PROCESSING order (refunds customer, restores stock)
- Dispute management: view open disputes, release held funds to seller, or refund the customer
- Fund ledger: full history of HOLD / RELEASE / REFUND transactions
- Navbar badge for open disputes

---

## Project Structure

```
nexora-commerce-eden-sahlie/
├── client/          React frontend (Vite)
├── server/          Express REST API
├── docs/            ERD, architecture diagram, API docs, test report
├── docker-compose.yml
└── README.md
```

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm

---

## Local Setup (without Docker)

**Local admin credentials** are set in `server/.env` (see `server/.env.example`). They are independent of the Docker defaults.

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

Create a `.env` file inside `server/` (see `server/.env.example`):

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
npx prisma migrate deploy --config prisma7.config.ts
```

Generate the Prisma client:

```bash
npx prisma generate --config prisma7.config.ts
```

Seed the database:

```bash
npm run seed
```

The seed script creates the product categories (Electronics, Fashion, Home, Books, Beauty, Sports, Toys & Games, Groceries) and, because admin accounts are not created through the API, the administrator account from `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` in `server/.env`. If `ADMIN_PASSWORD` is not set, the admin step is skipped. The script is safe to run more than once.

### 3. Start the backend

```bash
npm run dev
```

The API runs on `http://localhost:5000`. Swagger UI is at `http://localhost:5000/api-docs`.

### 4. Frontend setup

```bash
cd ../client
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`. All `/api` requests are proxied to the backend automatically.

---

## Environment Variables

These variables are read by the server. For Docker, set them in a root `.env` file (see `.env.example`). For local development, set them in `server/.env` (see `server/.env.example`).

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret key for signing JWT tokens |
| `PORT` | Backend port (default: 5000) |
| `NODE_ENV` | `development` or `production` |
| `ADMIN_EMAIL` | Email of the administrator created by `npm run seed` |
| `ADMIN_PASSWORD` | Password of the administrator created by `npm run seed` (admin step is skipped if empty) |
| `ADMIN_NAME` | Display name of the administrator (default: `Administrator`) |
| `REVIEW_CANCEL_DAYS` | Days after placement before admin can cancel a PROCESSING order (default: `5`) |
| `REVIEW_RELEASE_DAYS` | Days after delivery before admin can release funds without a dispute (default: `7`) |
| `REVIEW_OVERDUE_DAYS` | Days after shipment before admin sees an overdue-shipment flag (default: `14`) |

---

## API Overview

Base URL: `http://localhost:5000/api`

Checkout requires a phone number appended to the shipping address in the form `"Full Name, Street, City | Phone: +251912345678"`. The phone portion must be an optional `+` followed by 9–15 digits (spaces and dashes allowed).

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | None | Register as customer |
| POST | `/auth/login` | None | Login |
| POST | `/seller/apply` | Any | Apply as seller |
| GET | `/seller/profile` | Any | Get own seller profile |
| PATCH | `/seller/profile` | Seller | Update store info |
| GET | `/seller/my-products` | Seller | Own products (all statuses) |
| GET | `/seller/pending` | Admin | List pending seller applications |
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
| POST | `/checkout` | Customer | Place order (phone number required) |
| GET | `/orders/my` | Customer | My orders |
| GET | `/orders/my/:orderId` | Customer | Single order detail |
| POST | `/orders/seller-orders/:id/confirm` | Customer | Confirm receipt |
| POST | `/orders/seller-orders/:id/report` | Customer | Report issue |
| GET | `/orders/seller` | Seller | Seller's orders |
| PATCH | `/orders/seller-orders/:id/status` | Seller | Update delivery status |
| GET | `/admin/dashboard` | Admin | Counts + fund ledger |
| GET | `/admin/sellers` | Admin | Seller applications (filter by status) |
| PATCH | `/seller/:id/approve` | Admin | Approve seller |
| PATCH | `/seller/:id/reject` | Admin | Reject seller |
| GET | `/admin/disputes` | Admin | Open disputes |
| POST | `/admin/disputes/:id/release` | Admin | Release funds to seller |
| POST | `/admin/disputes/:id/refund` | Admin | Refund customer |
| GET | `/admin/orders` | Admin | All orders |
| POST | `/admin/orders/:id/cancel` | Admin | Cancel PROCESSING order |

Full interactive API documentation: `http://localhost:5000/api-docs` (local) or `http://localhost:8080/api-docs` (Docker).
Markdown reference: `docs/api.md`.

---

## Architecture

Business-critical flows (checkout, orders, disputes, funds) run through the services layer; simple CRUD reads call Prisma directly from controllers. Validation middleware covers the routes that accept request bodies.

See `docs/architecture.png` for the full system diagram.

---

## Database

The database has 11 tables: `users`, `seller_profiles`, `categories`, `products`, `carts`, `cart_items`, `orders`, `seller_orders`, `order_items`, `payments`, `fund_transactions`.

ERD is available in `docs/erd.png`.

---

## Running Tests

Manual test cases are documented in `docs/testing-report.md` and can be executed using the Postman collection in `docs/nexora-commerce.postman_collection.json`.

---

## Known Limitations

- Role is set to `SELLER` from the moment a user applies; seller permissions depend on `approvalStatus`.
- Products that have been ordered cannot be deleted; sellers should hide them (status `HIDDEN`).
- Seller apply, profile update and delivery-status update validate in the controller, not in middleware.
- Payments are simulated.
- Funds are released or refunded per seller order (no item-level partial refunds).
- Product images are URLs (no file upload).
- Release timers are not automated; release happens on customer confirmation or admin decision.
- No automated test suite; testing is manual (Postman + UI), see `docs/testing-report.md`.

---

## Repository

[https://github.com/Eden1916/nexora-commerce-eden-sahlie](https://github.com/Eden1916/nexora-commerce-eden-sahlie)
