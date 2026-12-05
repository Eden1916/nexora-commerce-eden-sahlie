# Nexora Commerce — Testing Report

**Intern:** Eden Sahlie  
**Application ID:** NXT-2026-01140  
**Project:** Nexora Commerce  
**Testing Period:** December 1–4, 2026  
**Testing Tools:** Postman (manual API testing), Browser (frontend UI testing)

---

## 1. Testing Strategy

Testing was conducted at two levels:

- **Manual API Testing (Postman):** All backend endpoints were tested using a Postman collection with environment variables for tokens and IDs.
- **UI Testing (Browser):** All customer, seller, and administrator workflows were verified end-to-end through the React frontend.

---

## 2. Test Environment

| Component | Detail |
|-----------|--------|
| Backend URL | http://localhost:5000 |
| Frontend URL | http://localhost:5173 |
| Database | PostgreSQL (local) |
| Node.js | v24.14.0 |
| Browser | Chrome |

---

## 3. Test Summary

| Category | Total | Passed | Failed |
|----------|-------|--------|--------|
| API test cases (TC-01 to TC-08) | 8 | 8 | 0 |
| UI checks (Section 5) | 15 | 15 | 0 |

Screenshots for each test case are stored in `docs/screenshots/` and linked under each test case.

---

## 4. Test Cases

### TC-01 — Multi-Seller Checkout

| Field | Detail |
|-------|--------|
| **Scenario** | A customer buys one item from Seller A and one item from Seller B in a single checkout |
| **Steps** | 1. Login as customer · 2. Add product from Seller A to cart · 3. Add product from Seller B to cart · 4. POST /api/checkout with shippingAddress |
| **Expected** | One payment record created · One parent order created · Two seller orders (one per seller) · Two HOLD fund transactions with correct per-seller amounts |
| **Result** | ✅ PASS |
| **Notes** | Response contained `sellerOrders` array with two entries, each with correct `subtotal`. Fund ledger showed two HOLD transactions (79.99 and 299.99) created by the same checkout, payment reference `SIM-1796392298881-BO078PZ8`. The checkout screenshot shows a subtotal of 79.98999999999999: this came from a test product whose stored price had a floating-point artifact. The price was corrected in the database to 79.99, and new checkouts return the correct value. |

**Evidence:**

![TC-01: Checkout request and response, part 1 (request and first seller order)](screenshots/TC01-checkout-response-1.png)

![TC-01: Checkout response, part 2 (second seller order and payment)](screenshots/TC01-checkout-response-2.png)

![TC-01: Fund ledger with two HOLD transactions](screenshots/TC01-ledger-holds.png)

---

### TC-02 — Inventory Consistency (Overselling Prevention)

| Field | Detail |
|-------|--------|
| **Scenario** | A product with stock = 1 is purchased. A second checkout attempts to buy the same product. |
| **Steps** | 1. Set a product stock to 1 · 2. Add to cart in two separate sessions · 3. Submit both checkouts as close together as possible |
| **Expected** | Only one checkout succeeds · The second receives a 400 or 409 stock error · Stock never goes below 0 · Failed checkout creates no order or HOLD transaction |
| **Result** | ✅ PASS |
| **Notes** | Atomic `updateMany` with `gte` condition prevented overselling. Failed checkout rolled back cleanly. |

**Evidence:**

![TC-02: Product stock before the test (stock = 1)](screenshots/TC02-stock-before.png)

![TC-02: First checkout response (success)](screenshots/TC02-response-1.png)

![TC-02: Second checkout response (rejected)](screenshots/TC02-response-2.png)

![TC-02: Product stock after the test (0)](screenshots/TC02-stock-after.png)

---

### TC-03 — Seller Permissions (Isolation)

| Field | Detail |
|-------|--------|
| **Scenario** | Seller A attempts to update or view a seller order belonging to Seller B |
| **Steps** | 1. Login as Seller A · 2. PATCH /api/orders/seller-orders/{sellerOrderId_of_B}/status |
| **Expected** | 403 Forbidden · Seller A can only access their own seller orders |
| **Result** | ✅ PASS |
| **Notes** | Backend checks `sellerOrder.sellerId !== sellerProfile.id` and returns 403. |

**Evidence:**

![TC-03: Seller A updating Seller B order: 403 Forbidden](screenshots/TC03-seller-403.png)

---

### TC-04 — Admin Cancellation and Refund (Unshipped Order)

| Field | Detail |
|-------|--------|
| **Scenario** | Admin cancels a seller order that is still PROCESSING |
| **Steps** | 1. Place an order (creates PROCESSING seller order) · 2. Login as admin · 3. POST /api/admin/orders/{sellerOrderId}/cancel |
| **Expected** | Seller order status becomes CANCELLED · REFUND fund transaction created · Stock restored for each order item · All in one database transaction |
| **Result** | ✅ PASS |
| **Notes** | Verified stock incremented in database. Fund ledger shows HOLD then REFUND for the seller order. |

**Evidence:**

![TC-04: Stock before cancellation](screenshots/TC04-stock-before.png)

![TC-04: Cancel response: CANCELLED](screenshots/TC04-cancel-response.png)

![TC-04: Stock after cancellation (restored)](screenshots/TC04-stock-after.png)

![TC-04: Fund ledger: HOLD then REFUND](screenshots/TC04-ledger.png)

---

### TC-05 — Customer Fund Release (Confirm Receipt)

| Field | Detail |
|-------|--------|
| **Scenario** | Customer confirms receipt on a SHIPPED seller order with HELD funds and no reported issue |
| **Steps** | 1. Seller marks order SHIPPED · 2. Customer POST /api/orders/seller-orders/{id}/confirm |
| **Expected** | RELEASE fund transaction created · Seller order `fundStatus` becomes RELEASED · A second confirm attempt is rejected with "Funds are already released" |
| **Result** | ✅ PASS |
| **Notes** | Second confirm returned 400 "Funds are already released". |

**Evidence:**

![TC-05: Confirm receipt: funds RELEASED](screenshots/TC05-confirm.png)

![TC-05: Second confirm rejected (400)](screenshots/TC05-second-confirm.png)

---

### TC-06 — Report Issue Blocks Fund Release

| Field | Detail |
|-------|--------|
| **Scenario** | Customer reports an issue on a SHIPPED seller order. Confirm receipt is then attempted. |
| **Steps** | 1. Seller marks order SHIPPED · 2. Customer POST /api/orders/seller-orders/{id}/report with reason · 3. Customer attempts POST /api/orders/seller-orders/{id}/confirm |
| **Expected** | Issue saved with `issueReportedAt` timestamp · Confirm receipt rejected with "Cannot confirm receipt — an issue has been reported" · Funds remain HELD |
| **Result** | ✅ PASS |
| **Notes** | `issueReportedAt` and `issueReason` persisted correctly. Admin dispute appeared in GET /api/admin/disputes. |

**Evidence:**

![TC-06: Report issue response with issueReportedAt](screenshots/TC06-report.png)

![TC-06: Confirm receipt blocked](screenshots/TC06-confirm-blocked.png)

![TC-06: Dispute listed for the admin](screenshots/TC06-dispute-list.png)

---

### TC-07 — Conflict Prevention (Refund After Release)

| Field | Detail |
|-------|--------|
| **Scenario** | Admin attempts to refund a seller order that has already been released by the customer |
| **Steps** | 1. Customer confirms receipt → funds RELEASED · 2. Admin POST /api/admin/disputes/{id}/refund |
| **Expected** | Admin refund request rejected with "Funds are already released" · Total released plus refunded never exceeds amount held |
| **Result** | ✅ PASS |
| **Notes** | Backend conditional update `WHERE fund_status = 'HELD'` prevents double action. |

**Evidence:**

![TC-07: Funds already RELEASED](screenshots/TC07-released.png)

![TC-07: Admin refund rejected](screenshots/TC07-refund-rejected.png)

---

### TC-08 — Role-Based Access Control

| Field | Detail |
|-------|--------|
| **Scenario** | Various endpoints are accessed with wrong roles or no token |
| **Steps** | 1. POST /api/checkout without token → 401 · 2. POST /api/checkout with SELLER token → 403 · 3. GET /api/admin/dashboard with CUSTOMER token → 403 · 4. PATCH /api/products/{id} with CUSTOMER token → 403 |
| **Expected** | 401 for missing token · 403 for wrong role |
| **Result** | ✅ PASS |
| **Notes** | All role checks enforced by `auth.middleware.js` and `role.middleware.js`. |

**Evidence:**

![TC-08: Access control results (401, 403, 403, 403)](screenshots/TC08-access-control.png)

---

## 5. Additional UI Tests

| Test | Result |
|------|--------|
| Register as customer → redirect to catalog | ✅ PASS |
| Register as seller → pending status shown on profile page | ✅ PASS |
| Admin approves seller → seller can create products | ✅ PASS |
| Product search filters results live | ✅ PASS |
| Category filter narrows product grid | ✅ PASS |
| Price range slider filters products | ✅ PASS |
| Pagination shows 6 products per page with correct navigation | ✅ PASS |
| Cart groups items by seller with subtotals | ✅ PASS |
| Checkout success screen shows transaction reference | ✅ PASS |
| Customer order page shows delivery timeline | ✅ PASS |
| Inline dispute form submits correctly | ✅ PASS |
| Seller dropdown status update fires immediately | ✅ PASS |
| Admin dashboard fund ledger shows all transaction types | ✅ PASS |
| Admin disputes table shows open disputes with resolve actions | ✅ PASS |
| Admin cancel order button visible only for PROCESSING orders | ✅ PASS |

---

## 6. Known Limitations

| Item | Detail |
|------|--------|
| Automated time-based rules | 5-day cancel, 7-day release, and 14-day overdue checks are not automated. The proposal defers these to Phase 2. Admin can perform equivalent actions manually. |
| No real payment gateway | Payment is simulated. All checkouts succeed with a generated transaction reference. |
| Image upload | Products use image URLs only. File upload is deferred to Phase 2. |
| Email notifications | Not implemented in MVP. Deferred to Phase 2. |
| Role changes in the JWT | The user role is stored in the JWT at login, so a newly approved seller must log in again to get seller access. |
| Automated tests | Testing is manual (Postman and browser). Automated tests with Jest and Supertest are deferred to Phase 2. |

---

## 7. Acceptance Criteria Status

| Criteria | Status |
|----------|--------|
| All critical test cases pass | ✅ |
| Multi-seller checkout creates correct seller orders and HOLD transactions | ✅ |
| Inventory cannot become negative during concurrent purchases | ✅ |
| Sellers cannot access another seller's orders | ✅ |
| Cancellation restores inventory and refunds without duplicate processing | ✅ |
| Fund release and refunds respect eligibility rules and cannot conflict | ✅ |
| Reported issues prevent premature fund release | ✅ |
| Critical defects fixed and regression-tested | ✅ |