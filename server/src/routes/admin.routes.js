const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const { getDisputes, adminRelease, adminRefund } = require("../controllers/dispute.controller");
const { getDashboard, getSellers, getAllOrders, adminCancelOrder } = require("../controllers/admin.controller");

router.use(authenticate, requireRole("ADMIN"));

/**
 * @swagger
 * /admin/dashboard:
 *   get:
 *     summary: Admin dashboard — platform counts and full fund ledger
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 dashboard:
 *                   type: object
 *                   properties:
 *                     counts:
 *                       type: object
 *                       properties:
 *                         users:
 *                           type: integer
 *                         approvedSellers:
 *                           type: integer
 *                         products:
 *                           type: integer
 *                         orders:
 *                           type: integer
 *                     fundLedger:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/FundTransaction'
 */
router.get("/dashboard", getDashboard);

/**
 * @swagger
 * /admin/sellers:
 *   get:
 *     summary: List seller applications with optional status filter
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, APPROVED, REJECTED]
 *     responses:
 *       200:
 *         description: Seller list
 */
router.get("/sellers", getSellers);

/**
 * @swagger
 * /admin/orders:
 *   get:
 *     summary: List all orders with customer and seller details
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All orders
 */
router.get("/orders", getAllOrders);

/**
 * @swagger
 * /admin/orders/{sellerOrderId}/cancel:
 *   post:
 *     summary: Cancel a PROCESSING seller order — refunds customer and restores stock
 *     description: |
 *       Runs in a single database transaction. Sets status to CANCELLED,
 *       creates a REFUND fund transaction, and increments stock for each order item.
 *       Only works on orders that are still PROCESSING with funds HELD.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerOrderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 example: Seller did not ship within the allowed period
 *     responses:
 *       200:
 *         description: Order cancelled, stock restored, funds refunded
 *       400:
 *         description: Order is not PROCESSING or funds already settled
 *       409:
 *         description: Concurrent state change detected
 */
router.post("/orders/:sellerOrderId/cancel", adminCancelOrder);

/**
 * @swagger
 * /admin/disputes:
 *   get:
 *     summary: List all open disputes (seller orders with reported issues and HELD funds)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Open disputes list
 */
router.get("/disputes", getDisputes);

/**
 * @swagger
 * /admin/disputes/{sellerOrderId}/release:
 *   post:
 *     summary: Release held funds to the seller (admin rules in seller's favour)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerOrderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Funds released
 *       400:
 *         description: Funds already settled
 */
router.post("/disputes/:sellerOrderId/release", adminRelease);

/**
 * @swagger
 * /admin/disputes/{sellerOrderId}/refund:
 *   post:
 *     summary: Refund customer (admin rules in customer's favour)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerOrderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Funds refunded
 *       400:
 *         description: Funds already settled
 */
router.post("/disputes/:sellerOrderId/refund", adminRefund);

module.exports = router;
