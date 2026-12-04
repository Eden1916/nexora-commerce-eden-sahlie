const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const {
  getMyOrders,
  getOrderById,
  confirmReceipt,
  getMySellerOrders,
  updateDeliveryStatus,
} = require("../controllers/order.controller");

/**
 * @swagger
 * /orders/my:
 *   get:
 *     summary: Get all orders for the authenticated customer
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Customer's order list
 */
router.get("/my", authenticate, requireRole("CUSTOMER"), getMyOrders);

/**
 * @swagger
 * /orders/my/{orderId}:
 *   get:
 *     summary: Get a single order by ID (customer — own orders only)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Order detail
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Order not found
 */
router.get("/my/:orderId", authenticate, requireRole("CUSTOMER"), getOrderById);

/**
 * @swagger
 * /orders/seller-orders/{sellerOrderId}/confirm:
 *   post:
 *     summary: Customer confirms receipt — releases held funds to the seller
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerOrderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Funds released
 *       400:
 *         description: Order not eligible (not shipped, funds already released, or issue reported)
 */
router.post("/seller-orders/:sellerOrderId/confirm", authenticate, requireRole("CUSTOMER"), confirmReceipt);

/**
 * @swagger
 * /orders/seller:
 *   get:
 *     summary: Get all seller orders for the authenticated seller
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Seller's order list with customer and item details
 */
router.get("/seller", authenticate, requireRole("SELLER"), getMySellerOrders);

/**
 * @swagger
 * /orders/seller-orders/{sellerOrderId}/status:
 *   patch:
 *     summary: Seller updates delivery status (PROCESSING → SHIPPED → DELIVERED)
 *     tags: [Orders]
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
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deliveryStatus]
 *             properties:
 *               deliveryStatus:
 *                 type: string
 *                 enum: [SHIPPED, DELIVERED]
 *     responses:
 *       200:
 *         description: Status updated
 *       400:
 *         description: Invalid status transition
 *       403:
 *         description: Not your order
 */
router.patch("/seller-orders/:sellerOrderId/status", authenticate, requireRole("SELLER"), updateDeliveryStatus);

module.exports = router;
