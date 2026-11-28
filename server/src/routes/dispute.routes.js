const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const {
  reportIssue,
  getDisputes,
  adminRelease,
  adminRefund,
} = require("../controllers/dispute.controller");

// POST /api/orders/seller-orders/:sellerOrderId/report — customer
router.post(
  "/seller-orders/:sellerOrderId/report",
  authenticate,
  requireRole("CUSTOMER"),
  reportIssue
);

module.exports = router;
