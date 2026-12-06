const { processCheckout } = require("../services/checkout.service");
const AppError = require("../errors/AppError");

// POST /api/checkout — authenticated customer
exports.checkout = async (req, res) => {
  const { shippingAddress } = req.body;
  const customerId = req.user.id;

  if (!shippingAddress) {
    return res.status(400).json({
      status: "error",
      message: "shippingAddress is required",
    });
  }

  try {
    const result = await processCheckout(customerId, shippingAddress);

    res.status(201).json({
      status: "success",
      message: "Checkout completed successfully",
      order: result.order,
      sellerOrders: result.sellerOrders,
      payment: {
        id: result.payment.id,
        transactionRef: result.payment.transactionRef,
        amount: result.payment.amount,
        status: result.payment.status,
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        status: "error",
        message: err.message,
      });
    }
    console.error("Checkout error:", err);
    return res.status(500).json({
      status: "error",
      message: "Internal server error",
    });
  }
};
