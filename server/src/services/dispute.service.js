const prisma = require("../config/prisma");
const AppError = require("../errors/AppError");
const {
  releaseFundsByAdmin,
  refundFundsByAdmin,
} = require("./fund.service");
const { getReviewFlags } = require("../utils/reviewFlags");
const rules = require("../config/rules");

// ─── CUSTOMER ────────────────────────────────────────────────────────────────

// POST /api/orders/seller-orders/:sellerOrderId/report
// Customer reports an issue — funds stay HELD, flagged for admin
async function reportIssue(userId, sellerOrderId, reason) {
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

  // Can only report on SHIPPED or DELIVERED orders
  if (!["SHIPPED", "DELIVERED"].includes(sellerOrder.deliveryStatus)) {
    throw new AppError(
      "Can only report an issue on orders that have been shipped or delivered",
      400
    );
  }

  // Funds must still be HELD
  if (sellerOrder.fundStatus !== "HELD") {
    throw new AppError(
      `Cannot report an issue — funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      400
    );
  }

  // Cannot report twice
  if (sellerOrder.issueReportedAt !== null) {
    throw new AppError(
      "An issue has already been reported for this order",
      400
    );
  }

  return prisma.sellerOrder.update({
    where: { id: sellerOrderId },
    data: {
      issueReportedAt: new Date(),
      issueReason: reason.trim(),
    },
  });
}

// ─── ADMIN ───────────────────────────────────────────────────────────────────

// GET /api/admin/disputes
async function getDisputes() {
  return prisma.sellerOrder.findMany({
    where: {
      issueReportedAt: { not: null },
      fundStatus: "HELD",
    },
    orderBy: { issueReportedAt: "asc" },
    include: {
      order: {
        select: {
          id: true,
          shippingAddress: true,
          createdAt: true,
          customer: { select: { id: true, name: true, email: true } },
        },
      },
      sellerProfile: { select: { storeName: true } },
      orderItems: {
        include: {
          product: { select: { id: true, name: true } },
        },
      },
    },
  });
}

// POST /api/admin/disputes/:sellerOrderId/release
// Admin decides in seller's favour — releases funds to seller.
// Allowed when: issue reported OR releaseEligible (delivered >= N days, no issue).
async function adminRelease(adminId, sellerOrderId, reason) {
  const sellerOrder = await prisma.sellerOrder.findUnique({
    where: { id: sellerOrderId },
    include: { order: { select: { createdAt: true } } },
  });

  if (!sellerOrder) {
    throw new AppError("Seller order not found", 404);
  }

  if (sellerOrder.fundStatus !== "HELD") {
    throw new AppError(
      `Funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      400
    );
  }

  const { releaseEligible } = getReviewFlags(sellerOrder);
  const hasIssue = sellerOrder.issueReportedAt !== null;

  if (!hasIssue && !releaseEligible) {
    throw new AppError(
      `Release is available when an issue was reported, or ${rules.releaseAfterDays} days after delivery with no issue.`,
      400
    );
  }

  const payment = await prisma.payment.findUnique({
    where: { orderId: sellerOrder.orderId },
  });

  return releaseFundsByAdmin({ sellerOrder, payment, adminId, reason });
}

// POST /api/admin/disputes/:sellerOrderId/refund
// Admin decides in customer's favour — refunds the customer.
// Allowed when: issue reported OR deliveryStatus SHIPPED/DELIVERED.
// Blocked when: PROCESSING + no issue (use cancel instead).
async function adminRefund(adminId, sellerOrderId, reason) {
  const sellerOrder = await prisma.sellerOrder.findUnique({
    where: { id: sellerOrderId },
    include: { order: { select: { createdAt: true } } },
  });

  if (!sellerOrder) {
    throw new AppError("Seller order not found", 404);
  }

  if (sellerOrder.fundStatus !== "HELD") {
    throw new AppError(
      `Funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      400
    );
  }

  const hasIssue = sellerOrder.issueReportedAt !== null;
  const shipped = ["SHIPPED", "DELIVERED"].includes(sellerOrder.deliveryStatus);

  if (!hasIssue && !shipped) {
    throw new AppError(
      "This order has not shipped and no issue was reported. Use order cancellation for unshipped orders.",
      400
    );
  }

  const payment = await prisma.payment.findUnique({
    where: { orderId: sellerOrder.orderId },
  });

  return refundFundsByAdmin({ sellerOrder, payment, adminId, reason });
}

module.exports = {
  reportIssue,
  getDisputes,
  adminRelease,
  adminRefund,
};
