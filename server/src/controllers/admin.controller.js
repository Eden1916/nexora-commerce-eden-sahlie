const { PrismaClient } = require("../../generated/prisma");
const { PrismaPg } = require("@prisma/adapter-pg");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// GET /api/admin/dashboard
// Returns counts: users, sellers (approved), products, orders
// and the full fund transaction ledger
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

    res.json({
      status: "success",
      dashboard: {
        counts: {
          users: userCount,
          approvedSellers: sellerCount,
          products: productCount,
          orders: orderCount,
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

// GET /api/admin/orders — list all orders with full detail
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
            orderItems: {
              include: {
                product: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    res.json({ status: "success", orders });
  } catch (err) {
    console.error("Get all orders error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
};
