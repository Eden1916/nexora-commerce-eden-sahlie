const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");

const { getDisputes, adminRelease, adminRefund } = require("../controllers/dispute.controller");
const { getDashboard, getSellers, getAllOrders, adminCancelOrder } = require("../controllers/admin.controller");

// All admin routes require ADMIN role
router.use(authenticate, requireRole("ADMIN"));

// GET  /api/admin/dashboard — counts + fund ledger
router.get("/dashboard", getDashboard);

// GET  /api/admin/sellers?status=PENDING — seller applications
router.get("/sellers", getSellers);

// GET  /api/admin/orders — all orders
router.get("/orders", getAllOrders);

// POST /api/admin/orders/:sellerOrderId/cancel — cancel PROCESSING order, refund, restore stock
router.post("/orders/:sellerOrderId/cancel", adminCancelOrder);

// GET  /api/admin/disputes — seller orders with reported issues (HELD)
router.get("/disputes", getDisputes);

// POST /api/admin/disputes/:sellerOrderId/release — release funds to seller
router.post("/disputes/:sellerOrderId/release", adminRelease);

// POST /api/admin/disputes/:sellerOrderId/refund — refund customer
router.post("/disputes/:sellerOrderId/refund", adminRefund);

module.exports = router;
