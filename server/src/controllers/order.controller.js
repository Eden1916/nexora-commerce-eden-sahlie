const {
  getCustomerOrders,
  getCustomerOrderById,
  confirmReceipt,
  getSellerOrders,
  updateDeliveryStatus,
} = require("../services/order.service");
const AppError = require("../errors/AppError");

// ─── CUSTOMER ────────────────────────────────────────────────────────────────

// GET /api/orders — customer views their own orders
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await getCustomerOrders(req.user.id);

    res.json({ status: "success", orders });
  } catch (err) {
    console.error("Get orders error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// GET /api/orders/:orderId — customer views a single order
exports.getOrderById = async (req, res) => {
  try {
    const order = await getCustomerOrderById(req.params.orderId, req.user.id);

    res.json({ status: "success", order });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Get order error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// POST /api/orders/seller-orders/:sellerOrderId/confirm — customer confirms receipt
// Transitions fund status from HELD → RELEASED for the seller order
exports.confirmReceipt = async (req, res) => {
  try {
    const { sellerOrderId } = req.params;

    const result = await confirmReceipt(req.user.id, sellerOrderId);

    res.json({
      status: "success",
      message: "Receipt confirmed — funds released to seller",
      sellerOrder: result.updatedSellerOrder,
      fundTransaction: result.fundTransaction,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Confirm receipt error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// ─── SELLER ──────────────────────────────────────────────────────────────────

// GET /api/orders/seller — seller views their own seller orders
exports.getMySellerOrders = async (req, res) => {
  try {
    const sellerOrders = await getSellerOrders(req.user.id);

    res.json({ status: "success", sellerOrders });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Get seller orders error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// PATCH /api/orders/seller-orders/:sellerOrderId/status — seller updates delivery status
exports.updateDeliveryStatus = async (req, res) => {
  const { sellerOrderId } = req.params;
  const { deliveryStatus } = req.body;

  const allowedStatuses = ["SHIPPED", "DELIVERED"];
  if (!allowedStatuses.includes(deliveryStatus)) {
    return res.status(400).json({
      status: "error",
      message: "deliveryStatus must be SHIPPED or DELIVERED",
    });
  }

  try {
    const updated = await updateDeliveryStatus(req.user.id, sellerOrderId, deliveryStatus);

    res.json({ status: "success", sellerOrder: updated });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Update delivery status error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};
