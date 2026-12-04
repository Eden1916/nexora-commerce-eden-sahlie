# Nexora Commerce — API Documentation

Base URL: `http://localhost:5000/api`

Interactive documentation is available at `http://localhost:5000/api-docs` (Swagger UI).

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <JWT_TOKEN>
```

Tokens are obtained from `POST /auth/login` or `POST /auth/register`.

---

## Roles

| Role | Description |
|------|-------------|
| `CUSTOMER` | Registered buyer. Can browse, cart, checkout, and manage own orders. |
| `SELLER` | Approved seller. Can manage own products and fulfil orders. |
| `ADMIN` | Platform administrator. Created directly in the database. |

---

## Endpoints Summary

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | None | Register as customer |
| POST | `/auth/login` | None | Login and receive JWT |

### Seller
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/seller/apply` | Any | Apply as seller |
| GET | `/seller/profile` | Any | Get own seller profile |
| PATCH | `/seller/profile` | SELLER | Update store name and description |
| GET | `/seller/my-products` | SELLER | Get own products (all statuses) |

### Categories
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/categories` | None | List all categories |

### Products
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/products` | None | List active products (search, filter, paginate) |
| GET | `/products/:id` | None | Product detail |
| POST | `/products` | SELLER | Create product |
| PATCH | `/products/:id` | SELLER | Update own product |
| DELETE | `/products/:id` | SELLER | Delete own product |

### Cart
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/cart` | CUSTOMER | Get cart |
| POST | `/cart/items` | CUSTOMER | Add item |
| PATCH | `/cart/items/:id` | CUSTOMER | Update quantity (0 = remove) |
| DELETE | `/cart/items/:id` | CUSTOMER | Remove item |

### Checkout
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/checkout` | CUSTOMER | Place order from cart |

### Orders
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/orders/my` | CUSTOMER | My orders |
| GET | `/orders/my/:orderId` | CUSTOMER | Single order detail |
| POST | `/orders/seller-orders/:id/confirm` | CUSTOMER | Confirm receipt → release funds |
| POST | `/orders/seller-orders/:id/report` | CUSTOMER | Report issue → flag for admin |
| GET | `/orders/seller` | SELLER | Seller's incoming orders |
| PATCH | `/orders/seller-orders/:id/status` | SELLER | Update delivery status |

### Admin
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/dashboard` | ADMIN | Counts + fund ledger |
| GET | `/admin/sellers` | ADMIN | Seller applications (filterable by status) |
| PATCH | `/seller/:id/approve` | ADMIN | Approve seller |
| PATCH | `/seller/:id/reject` | ADMIN | Reject seller |
| GET | `/admin/orders` | ADMIN | All orders |
| POST | `/admin/orders/:id/cancel` | ADMIN | Cancel PROCESSING order |
| GET | `/admin/disputes` | ADMIN | Open disputes |
| POST | `/admin/disputes/:id/release` | ADMIN | Release funds to seller |
| POST | `/admin/disputes/:id/refund` | ADMIN | Refund customer |
