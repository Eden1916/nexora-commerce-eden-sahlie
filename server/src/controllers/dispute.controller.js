const { PrismaClient } = require("../../generated/prisma");
const { PrismaPg } = require("@prisma/adapter-pg");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// ─── CUSTOMER ────────────────────────────────────────────────────────────────

// POST /api/orders/seller-orders/:sellerOrderId/report
// Customer reports an issue — funds stay HELD, flagged for admin
exports.reportIssue = async (req, res) => {
  try {
    const { sellerOrderId } = req.params;
    const { reason } = req.body;

    if (!reason || reason.trim() === "") {
      return res.status(400).json({
        status: "error",
        message: "reason is required",
      });
    }

    const sellerOrder = await prisma.sellerOrder.findUnique({
      where: { id: sellerOrderId },
      include: { order: true },
    });

    if (!sellerOrder) {
      return res.status(404).json({ status: "error", message: "Seller order not found" });
    }

    // Must belong to this customer
    if (sellerOrder.order.customerId !== req.user.id) {
      return res.status(403).json({ status: "error", message: "Forbidden" });
    }

    // Can only report on SHIPPED or DELIVERED orders
    if (!["SHIPPED", "DELIVERED"].includes(sellerOrder.deliveryStatus)) {
      return res.status(400).json({
        status: "error",
        message: "Can only report an issue on orders that have been shipped or delivered",
      });
    }

    // Funds must still be HELD
    if (sellerOrder.fundStatus !== "HELD") {
      return res.status(400).json({
        status: "error",
        message: `Cannot report an issue — funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      });
    }

    // Cannot report twice
    if (sellerOrder.issueReportedAt !== null) {
      return res.status(400).json({
        status: "error",
        message: "An issue has already been reported for this order",
      });
    }

    const updated = await prisma.sellerOrder.update({
      where: { id: sellerOrderId },
      data: {
        issueReportedAt: new Date(),
        issueReason: reason.trim(),
      },
    });

    res.json({
      status: "success",
      message: "Issue reported — funds remain held pending admin review",
      sellerOrder: updated,
    });
  } catch (err) {
    console.error("Report issue error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// ─── ADMIN ───────────────────────────────────────────────────────────────────

// GET /api/admin/disputes
// Admin views all seller orders with a reported issue
exports.getDisputes = async (req, res) => {
  try {
    const disputes = await prisma.sellerOrder.findMany({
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

    const sellerOrder = await prisma.sellerOrder.findUnique({
      where: { id: sellerOrderId },
    });

    if (!sellerOrder) {
      return res.status(404).json({ status: "error", message: "Seller order not found" });
    }

    if (sellerOrder.fundStatus !== "HELD") {
      return res.status(400).json({
        status: "error",
        message: `Funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      });
    }

    const payment = await prisma.payment.findUnique({
      where: { orderId: sellerOrder.orderId },
    });

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.sellerOrder.update({
        where: { id: sellerOrderId },
        data: {
          fundStatus: "RELEASED",
          releasedAmount: sellerOrder.subtotal,
        },
      });

      const fundTransaction = await tx.fundTransaction.create({
        data: {
          sellerOrderId,
          paymentId: payment.id,
          orderItemId: null,
          amount: sellerOrder.subtotal,
          transactionType: "RELEASE",
          createdBy: req.user.id,
          reason: reason?.trim() || "Admin released funds after dispute review",
        },
      });

      return { updated, fundTransaction };
    });

    res.json({
      status: "success",
      message: "Funds released to seller",
      sellerOrder: result.updated,
      fundTransaction: result.fundTransaction,
    });
  } catch (err) {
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

    const sellerOrder = await prisma.sellerOrder.findUnique({
      where: { id: sellerOrderId },
    });

    if (!sellerOrder) {
      return res.status(404).json({ status: "error", message: "Seller order not found" });
    }

    if (sellerOrder.fundStatus !== "HELD") {
      return res.status(400).json({
        status: "error",
        message: `Funds are already ${sellerOrder.fundStatus.toLowerCase()}`,
      });
    }

    const payment = await prisma.payment.findUnique({
      where: { orderId: sellerOrder.orderId },
    });

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.sellerOrder.update({
        where: { id: sellerOrderId },
        data: {
          fundStatus: "REFUNDED",
          refundedAmount: sellerOrder.subtotal,
        },
      });

      const fundTransaction = await tx.fundTransaction.create({
        data: {
          sellerOrderId,
          paymentId: payment.id,
          orderItemId: null,
          amount: sellerOrder.subtotal,
          transactionType: "REFUND",
          createdBy: req.user.id,
          reason: reason?.trim() || "Admin refunded customer after dispute review",
        },
      });

      return { updated, fundTransaction };
    });

    res.json({
      status: "success",
      message: "Funds refunded to customer",
      sellerOrder: result.updated,
      fundTransaction: result.fundTransaction,
    });
  } catch (err) {
    console.error("Admin refund error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};
