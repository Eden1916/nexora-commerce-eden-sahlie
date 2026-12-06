const prisma = require("../config/prisma");
const AppError = require("../errors/AppError");

// Each function below is a self-contained transaction moved verbatim from
// its original controller. They are intentionally NOT shared/merged: the
// where clauses, data payloads and operation order differ per flow.

// RELEASE on customer confirm-receipt (moved from order.controller.confirmReceipt)
// Expects the already-loaded sellerOrder (with .order) and payment.
async function releaseFundsOnConfirm({ sellerOrder, payment, userId }) {
  const sellerOrderId = sellerOrder.id;

  return prisma.$transaction(async (tx) => {
    // Guarded update: only succeeds while funds are HELD and no issue
    // has been reported since the pre-check (race hardening).
    const updated = await tx.sellerOrder.updateMany({
      where: { id: sellerOrderId, fundStatus: "HELD", issueReportedAt: null },
      data: {
        fundStatus: "RELEASED",
        releasedAmount: sellerOrder.subtotal,
        deliveredAt: sellerOrder.deliveredAt ?? new Date(),
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        "Order state changed before the fund action could complete. Please retry.",
        409
      );
    }

    // Re-read to return the same shape as before
    const updatedSellerOrder = await tx.sellerOrder.findUnique({
      where: { id: sellerOrderId },
    });

    const fundTransaction = await tx.fundTransaction.create({
      data: {
        sellerOrderId,
        paymentId: payment.id,
        orderItemId: null,
        amount: sellerOrder.subtotal,
        transactionType: "RELEASE",
        createdBy: userId,
        reason: "Customer confirmed receipt",
      },
    });

    return { updatedSellerOrder, fundTransaction };
  });
}

// RELEASE on admin dispute decision in seller's favour
// (moved from dispute.controller.adminRelease)
async function releaseFundsByAdmin({ sellerOrder, payment, adminId, reason }) {
  const sellerOrderId = sellerOrder.id;

  return prisma.$transaction(async (tx) => {
    // Guarded update: only succeeds while funds are HELD (race hardening).
    const updated = await tx.sellerOrder.updateMany({
      where: { id: sellerOrderId, fundStatus: "HELD" },
      data: {
        fundStatus: "RELEASED",
        releasedAmount: sellerOrder.subtotal,
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        "Order state changed before the fund action could complete. Please retry.",
        409
      );
    }

    // Re-read to return the same shape as before
    const reloaded = await tx.sellerOrder.findUnique({
      where: { id: sellerOrderId },
    });

    const fundTransaction = await tx.fundTransaction.create({
      data: {
        sellerOrderId,
        paymentId: payment.id,
        orderItemId: null,
        amount: sellerOrder.subtotal,
        transactionType: "RELEASE",
        createdBy: adminId,
        reason: reason?.trim() || "Admin released funds after dispute review",
      },
    });

    return { updated: reloaded, fundTransaction };
  });
}

// REFUND on admin dispute decision in customer's favour
// (moved from dispute.controller.adminRefund)
async function refundFundsByAdmin({ sellerOrder, payment, adminId, reason }) {
  const sellerOrderId = sellerOrder.id;

  return prisma.$transaction(async (tx) => {
    // Guarded update: only succeeds while funds are HELD (race hardening).
    const updated = await tx.sellerOrder.updateMany({
      where: { id: sellerOrderId, fundStatus: "HELD" },
      data: {
        fundStatus: "REFUNDED",
        refundedAmount: sellerOrder.subtotal,
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        "Order state changed before the fund action could complete. Please retry.",
        409
      );
    }

    // Re-read to return the same shape as before
    const reloaded = await tx.sellerOrder.findUnique({
      where: { id: sellerOrderId },
    });

    const fundTransaction = await tx.fundTransaction.create({
      data: {
        sellerOrderId,
        paymentId: payment.id,
        orderItemId: null,
        amount: sellerOrder.subtotal,
        transactionType: "REFUND",
        createdBy: adminId,
        reason: reason?.trim() || "Admin refunded customer after dispute review",
      },
    });

    return { updated: reloaded, fundTransaction };
  });
}

// REFUND + cancellation + stock restore on admin cancel
// (moved from admin.controller.adminCancelOrder)
// Uses the same conditional updateMany (deliveryStatus PROCESSING,
// fundStatus HELD) and throws AppError(…, 409) with the same message
// the old string-matching produced.
async function refundForCancellation({ sellerOrder, payment, adminId, reason }) {
  const sellerOrderId = sellerOrder.id;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.sellerOrder.updateMany({
      where: { id: sellerOrderId, deliveryStatus: "PROCESSING", fundStatus: "HELD" },
      data: {
        deliveryStatus: "CANCELLED",
        fundStatus: "REFUNDED",
        refundedAmount: sellerOrder.subtotal,
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        "Order state changed before cancellation could complete. Please retry.",
        409
      );
    }

    const fundTransaction = await tx.fundTransaction.create({
      data: {
        sellerOrderId,
        paymentId: payment.id,
        orderItemId: null,
        amount: sellerOrder.subtotal,
        transactionType: "REFUND",
        createdBy: adminId,
        reason: reason?.trim() || "Admin cancelled unshipped order",
      },
    });

    for (const item of sellerOrder.orderItems) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    return { fundTransaction };
  });
}

module.exports = {
  releaseFundsOnConfirm,
  releaseFundsByAdmin,
  refundFundsByAdmin,
  refundForCancellation,
};
