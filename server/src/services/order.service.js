const prisma = require("../config/prisma");
const AppError = require("../errors/AppError");
const {
  releaseFundsOnConfirm,
  refundForCancellation,
} = require("./fund.service");
const { getReviewFlags } = require("../utils/reviewFlags");
const rules = require("../config/rules");

// ─── CUSTOMER ────────────────────────────────────────────────────────────────

// GET /api/orders — customer views their own orders
async function getCustomerOrders(customerId) {
  return prisma.order.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    include: {
      payment: {
        select: {
          transactionRef: true,
          amount: true,
          status: true,
          paidAt: true,
        },
      },
      sellerOrders: {
        include: {
          sellerProfile: { select: { storeName: true } },
          orderItems: {
            include: {
              product: {
                select: { id: true, name: true, imageUrl: true },
              },
            },
          },
        },
      },
    },
  });
}

// GET /api/orders/:orderId — customer views a single order.
// Returns { order } or null; ownership check stays in the caller
// (same 403 the controller produced) — passed back as AppError(403).
async function getCustomerOrderById(orderId, userId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      payment: true,
      sellerOrders: {
        include: {
          sellerProfile: { select: { storeName: true } },
          orderItems: {
            include: {
              product: {
                select: { id: true, name: true, imageUrl: true, price: true },
              },
            },
          },
        },
      },
    },
  });

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  // Customers can only see their own orders
  if (order.customerId !== userId) {
    throw new AppError("Forbidden", 403);
  }

  return order;
}

// POST /api/orders/seller-orders/:sellerOrderId/confirm
// Customer confirms receipt — releases funds (HELD → RELEASED)
async function confirmReceipt(userId, sellerOrderId) {
  const sellerOrder = await prisma.sellerOrder.findUnique({
    where: { id: sellerOrderId },
    include: { order: true },
  });

  if (!sellerOrder) {
    throw new AppError("Seller order not found", 404);
  }

  // Must belong to this customer
  if (sellerOrder.order.customerId !== userId) {
    throw new AppError("Forbidden", 403);
  }

  // Can only confirm if SHIPPED or DELIVERED
  if (!["SHIPPED", "DELIVERED"].includes(sellerOrder.deliveryStatus)) {
    throw new AppError(
      "Can only confirm receipt when the order has been shipped or delivered",
      400
    );
  }

  // Funds must still be HELD (not already released or refunded)
  if (sellerOrder.fundStatus !== "HELD") {
    throw new AppError(
      `Funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      400
    );
  }

  // Cannot confirm if an issue has been reported
  if (sellerOrder.issueReportedAt !== null) {
    throw new AppError(
      "Cannot confirm receipt — an issue has been reported on this order",
      400
    );
  }

  // Get the payment for this order
  const payment = await prisma.payment.findUnique({
    where: { orderId: sellerOrder.orderId },
  });

  // Run release inside a transaction
  return releaseFundsOnConfirm({ sellerOrder, payment, userId });
}

// ─── SELLER ──────────────────────────────────────────────────────────────────

// GET /api/orders/seller — seller views their own seller orders
async function getSellerOrders(userId) {
  const sellerProfile = await prisma.sellerProfile.findUnique({
    where: { userId },
  });

  if (!sellerProfile) {
    throw new AppError("Seller profile not found", 404);
  }

  return prisma.sellerOrder.findMany({
    where: { sellerId: sellerProfile.id },
    orderBy: { order: { createdAt: "desc" } },
    include: {
      order: {
        select: {
          id: true,
          shippingAddress: true,
          createdAt: true,
          customer: { select: { name: true, email: true } },
        },
      },
      orderItems: {
        include: {
          product: { select: { id: true, name: true, imageUrl: true } },
        },
      },
    },
  });
}

// PATCH /api/orders/seller-orders/:sellerOrderId/status
// Seller updates delivery status (PROCESSING → SHIPPED → DELIVERED)
async function updateDeliveryStatus(userId, sellerOrderId, deliveryStatus) {
  const sellerProfile = await prisma.sellerProfile.findUnique({
    where: { userId },
  });

  if (!sellerProfile) {
    throw new AppError("Seller profile not found", 404);
  }

  const sellerOrder = await prisma.sellerOrder.findUnique({
    where: { id: sellerOrderId },
  });

  if (!sellerOrder) {
    throw new AppError("Seller order not found", 404);
  }

  // Must be this seller's order
  if (sellerOrder.sellerId !== sellerProfile.id) {
    throw new AppError("Forbidden", 403);
  }

  // Cannot update inactive orders
  if (sellerOrder.deliveryStatus === "CANCELLED") {
    throw new AppError("Cannot update a cancelled order", 400);
  }

  if (sellerOrder.fundStatus === "REFUNDED") {
    throw new AppError("Cannot update an order whose funds were refunded", 400);
  }

  // Enforce progression: PROCESSING → SHIPPED → DELIVERED
  const statusRank = { PROCESSING: 0, SHIPPED: 1, DELIVERED: 2, CANCELLED: -1 };
  if (statusRank[deliveryStatus] <= statusRank[sellerOrder.deliveryStatus]) {
    throw new AppError(
      `Cannot move from ${sellerOrder.deliveryStatus} to ${deliveryStatus}`,
      400
    );
  }

  return prisma.sellerOrder.update({
    where: { id: sellerOrderId },
    data: {
      deliveryStatus,
      ...(deliveryStatus === "SHIPPED" && { shippedAt: new Date() }),
      ...(deliveryStatus === "DELIVERED" && { deliveredAt: new Date() }),
    },
  });
}

// ─── ADMIN ───────────────────────────────────────────────────────────────────

// POST /api/admin/orders/:sellerOrderId/cancel (adminCancelOrder)
async function adminCancelOrder(adminId, sellerOrderId, reason) {
  const sellerOrder = await prisma.sellerOrder.findUnique({
    where: { id: sellerOrderId },
    include: {
      orderItems: true,
      order: { select: { createdAt: true } },
    },
  });

  if (!sellerOrder) {
    throw new AppError("Seller order not found", 404);
  }

  if (sellerOrder.deliveryStatus !== "PROCESSING") {
    throw new AppError(
      `Only PROCESSING orders can be cancelled. This order is ${sellerOrder.deliveryStatus}.`,
      400
    );
  }

  if (sellerOrder.fundStatus !== "HELD") {
    throw new AppError(
      `Funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      400
    );
  }

  const { cancelEligible } = getReviewFlags(sellerOrder);
  if (!cancelEligible) {
    const placedAt = sellerOrder.order?.createdAt ?? null;
    const elapsed = placedAt ? (new Date() - new Date(placedAt)) / (1000 * 60 * 60 * 24) : 0;
    const remaining = Math.max(0, Math.ceil(rules.cancelAfterDays - elapsed));
    throw new AppError(
      `This order is not yet eligible for cancellation (${rules.cancelAfterDays} days after placement). Eligible in ${remaining} day${remaining !== 1 ? "s" : ""}.`,
      400
    );
  }

  const payment = await prisma.payment.findUnique({
    where: { orderId: sellerOrder.orderId },
  });

  return refundForCancellation({ sellerOrder, payment, adminId, reason });
}

module.exports = {
  getCustomerOrders,
  getCustomerOrderById,
  confirmReceipt,
  getSellerOrders,
  updateDeliveryStatus,
  adminCancelOrder,
};
