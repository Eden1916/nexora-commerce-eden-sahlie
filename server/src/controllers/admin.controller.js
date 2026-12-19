const prisma = require("../config/prisma");
const { adminCancelOrder } = require("../services/order.service");
const AppError = require("../errors/AppError");
const { getReviewFlags } = require("../utils/reviewFlags");

// GET /api/admin/dashboard
// Returns counts, pre-computed fund totals, and the full fund ledger.
exports.getDashboard = async (req, res) => {
  try {
    const [
      userCount,
      sellerCount,
      productCount,
      orderCount,
      fundTransactions,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.sellerProfile.count({ where: { approvalStatus: "APPROVED" } }),
      prisma.product.count(),
      prisma.order.count(),
      prisma.fundTransaction.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          sellerOrder: {
            select: {
              id: true,
              subtotal: true,
              deliveryStatus: true,
              fundStatus: true,
              sellerProfile: { select: { storeName: true } },
            },
          },
          payment: { select: { transactionRef: true } },
          creator: { select: { name: true, role: true } },
        },
      }),
    ]);

    // Pre-compute fund totals so the client doesn't need to aggregate
    const held = fundTransactions
      .filter((t) => t.transactionType === "HOLD")
      .reduce((s, t) => s + Number(t.amount), 0);
    const released = fundTransactions
      .filter((t) => t.transactionType === "RELEASE")
      .reduce((s, t) => s + Number(t.amount), 0);
    const refunded = fundTransactions
      .filter((t) => t.transactionType === "REFUND")
      .reduce((s, t) => s + Number(t.amount), 0);

    res.json({
      status: "success",
      dashboard: {
        counts: {
          users: userCount,
          approvedSellers: sellerCount,
          products: productCount,
          orders: orderCount,
        },
        fundTotals: {
          held: Math.round((held - released - refunded) * 100) / 100,
          released: Math.round(released * 100) / 100,
          refunded: Math.round(refunded * 100) / 100,
        },
        fundLedger: fundTransactions,
      },
    });
  } catch (err) {
    console.error("Admin dashboard error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// GET /api/admin/sellers — list all seller applications
exports.getSellers = async (req, res) => {
  try {
    const { status } = req.query; // optional filter: PENDING, APPROVED, REJECTED

    const where = {};
    if (status) where.approvalStatus = status.toUpperCase();

    const sellers = await prisma.sellerProfile.findMany({
      where,
      orderBy: { approvedAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true, createdAt: true } },
      },
    });

    res.json({ status: "success", sellers });
  } catch (err) {
    console.error("Get sellers error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// POST /api/admin/orders/:sellerOrderId/cancel
exports.adminCancelOrder = async (req, res) => {
  try {
    const { sellerOrderId } = req.params;
    const { reason } = req.body;

    const result = await adminCancelOrder(req.user.id, sellerOrderId, reason);

    res.json({
      status: "success",
      message: "Seller order cancelled, funds refunded, and stock restored",
      fundTransaction: result.fundTransaction,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ status: "error", message: err.message });
    }
    console.error("Admin cancel order error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// GET /api/admin/orders — all orders, each seller order annotated with review flags
exports.getAllOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        payment: { select: { transactionRef: true, amount: true, status: true } },
        sellerOrders: {
          include: {
            sellerProfile: { select: { storeName: true } },
            order: { select: { createdAt: true } },
            orderItems: {
              include: {
                product: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    const now = new Date();
    const annotated = orders.map((order) => ({
      ...order,
      sellerOrders: order.sellerOrders.map((so) => ({
        ...so,
        ...getReviewFlags(so, now),
      })),
    }));

    res.json({ status: "success", orders: annotated });
  } catch (err) {
    console.error("Get all orders error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// GET /api/admin/products — all products including HIDDEN, with optional ?search= and ?status=
exports.getAdminProducts = async (req, res) => {
  try {
    const { search, status } = req.query;

    const where = {};
    if (search) {
      where.name = { contains: search, mode: "insensitive" };
    }
    if (status) {
      const upper = status.toUpperCase();
      if (!["ACTIVE", "HIDDEN"].includes(upper)) {
        return res.status(400).json({ status: "error", message: "status must be ACTIVE or HIDDEN" });
      }
      where.status = upper;
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        sellerProfile: { select: { storeName: true } },
      },
    });

    res.json({ status: "success", products });
  } catch (err) {
    console.error("Admin get products error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// PATCH /api/admin/products/:id/visibility — set status to ACTIVE or HIDDEN
exports.setProductVisibility = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ status: "error", message: "Product not found" });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { status },
      include: {
        category: { select: { id: true, name: true } },
        sellerProfile: { select: { storeName: true } },
      },
    });

    res.json({ status: "success", product: updated });
  } catch (err) {
    console.error("Admin set visibility error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};

// POST /api/admin/sellers/:id/revoke
// Revokes an APPROVED seller and applies a chosen product action in one transaction.
exports.revokeSeller = async (req, res) => {
  try {
    const { id } = req.params;
    const { productAction } = req.body; // validated: HIDE | DELETE_UNORDERED | KEEP

    const sellerProfile = await prisma.sellerProfile.findUnique({
      where: { id },
    });

    if (!sellerProfile) {
      return res.status(404).json({ status: "error", message: "Seller profile not found" });
    }

    if (sellerProfile.approvalStatus !== "APPROVED") {
      return res.status(400).json({
        status: "error",
        message: "Only an approved seller can be revoked",
      });
    }

    const products = await prisma.product.findMany({
      where: { sellerId: id },
      select: {
        id: true,
        status: true,
        _count: { select: { orderItems: true } },
      },
    });

    const withOrders = products.filter((p) => p._count.orderItems > 0).map((p) => p.id);
    const withoutOrders = products.filter((p) => p._count.orderItems === 0).map((p) => p.id);

    let hidden = 0;
    let deleted = 0;
    let kept = 0;

    const updatedProfile = await prisma.$transaction(async (tx) => {
      // Always revoke first
      const profile = await tx.sellerProfile.update({
        where: { id },
        data: { approvalStatus: "REJECTED", approvedAt: null },
      });

      if (productAction === "HIDE") {
        if (products.length > 0) {
          await tx.product.updateMany({
            where: { sellerId: id },
            data: { status: "HIDDEN" },
          });
        }
        hidden = products.length;

      } else if (productAction === "DELETE_UNORDERED") {
        // Delete cart items for products without orders first (FK constraint)
        if (withoutOrders.length > 0) {
          await tx.cartItem.deleteMany({ where: { productId: { in: withoutOrders } } });
          await tx.product.deleteMany({ where: { id: { in: withoutOrders } } });
        }
        // Hide products that have orders
        if (withOrders.length > 0) {
          await tx.product.updateMany({
            where: { id: { in: withOrders } },
            data: { status: "HIDDEN" },
          });
        }
        deleted = withoutOrders.length;
        hidden = withOrders.length;

      } else {
        // KEEP — leave products unchanged, just count them
        kept = products.length;
      }

      return profile;
    });

    res.json({
      status: "success",
      sellerProfile: updatedProfile,
      summary: { hidden, deleted, kept },
    });
  } catch (err) {
    console.error("Admin revoke seller error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};
