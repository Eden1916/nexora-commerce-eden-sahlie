const {
  reportIssue,
  getDisputes,
  adminRelease,
  adminRefund,
} = require("../services/dispute.service");
const AppError = require("../errors/AppError");

// ─── CUSTOMER ────────────────────────────────────────────────────────────────

// POST /api/orders/seller-orders/:sellerOrderId/report
// Customer reports an issue — funds stay HELD, flagged for admin
exports.reportIssue = async (req, res) => {
  const { sellerOrderId } = req.params;
  const { reason } = req.body;

  if (!reason || reason.trim() === "") {
    return res.status(400).json({
      status: "error",
      message: "reason is required",
    });
  }

  try {
    const updated = await reportIssue(req.user.id, sellerOrderId, reason);

    res.json({
      status: "success",
      message: "Issue reported — funds remain held pending admin review",
      sellerOrder: updated,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Report issue error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// ─── ADMIN ───────────────────────────────────────────────────────────────────

// GET /api/admin/disputes
// Admin views all seller orders with a reported issue
exports.getDisputes = async (req, res) => {
  try {
    const disputes = await getDisputes();

    res.json({ status: "success", disputes });
  } catch (err) {
    console.error("Get disputes error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// POST /api/admin/disputes/:sellerOrderId/release
// Admin decides in seller's favour — releases funds to seller
exports.adminRelease = async (req, res) => {
  try {
    const { sellerOrderId } = req.params;
    const { reason } = req.body;

    const result = await adminRelease(req.user.id, sellerOrderId, reason);

    res.json({
      status: "success",
      message: "Funds released to seller",
      sellerOrder: result.updated,
      fundTransaction: result.fundTransaction,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Admin release error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// POST /api/admin/disputes/:sellerOrderId/refund
// Admin decides in customer's favour — refunds the customer
exports.adminRefund = async (req, res) => {
  try {
    const { sellerOrderId } = req.params;
    const { reason } = req.body;

    const result = await adminRefund(req.user.id, sellerOrderId, reason);

    res.json({
      status: "success",
      message: "Funds refunded to customer",
      sellerOrder: result.updated,
      fundTransaction: result.fundTransaction,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Admin refund error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};
