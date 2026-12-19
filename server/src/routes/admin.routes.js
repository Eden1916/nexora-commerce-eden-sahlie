const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const { getDisputes, adminRelease, adminRefund } = require("../controllers/dispute.controller");
const {
  getDashboard,
  getSellers,
  getAllOrders,
  adminCancelOrder,
  getAdminProducts,
  setProductVisibility,
  revokeSeller,
} = require("../controllers/admin.controller");
const { validateProductVisibility, validateRevoke } = require("../middleware/validate.middleware");

router.use(authenticate, requireRole("ADMIN"));

/**
 * @swagger
 * /admin/dashboard:
 *   get:
 *     summary: Admin dashboard — platform counts, fund totals, and full fund ledger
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
 *                     fundTotals:
 *                       type: object
 *                       properties:
 *                         held:
 *                           type: number
 *                           description: Net funds currently held (HOLD minus RELEASE minus REFUND)
 *                         released:
 *                           type: number
 *                         refunded:
 *                           type: number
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
 *     summary: List all orders with customer and seller details, including review flags
 *     description: |
 *       Each seller order includes three boolean flags computed from env-configured thresholds
 *       (REVIEW_CANCEL_DAYS, REVIEW_RELEASE_DAYS, REVIEW_OVERDUE_DAYS):
 *       - cancelEligible: PROCESSING + no shipment + HELD + N days since placement
 *       - releaseEligible: DELIVERED + HELD + no issue + N days since delivery
 *       - overdueShipment: SHIPPED + HELD + N days since shipment
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All orders with review flags
 */
router.get("/orders", getAllOrders);

/**
 * @swagger
 * /admin/orders/{sellerOrderId}/cancel:
 *   post:
 *     summary: Cancel a PROCESSING seller order — refunds customer and restores stock
 *     description: |
 *       Runs in a single database transaction. Requires cancelEligible (PROCESSING, no shipment,
 *       HELD funds, and at least REVIEW_CANCEL_DAYS days since placement; default 5).
 *       Sets status to CANCELLED, creates a REFUND fund transaction, and increments stock.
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
 *         description: Order is not PROCESSING, funds already settled, or not yet eligible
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
 *     summary: Release held funds to the seller
 *     description: |
 *       Allowed when an issue has been reported, OR when releaseEligible
 *       (DELIVERED + HELD + no issue + at least REVIEW_RELEASE_DAYS days since delivery; default 7).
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
 *         description: Funds already settled or release not yet eligible
 */
router.post("/disputes/:sellerOrderId/release", adminRelease);

/**
 * @swagger
 * /admin/disputes/{sellerOrderId}/refund:
 *   post:
 *     summary: Refund customer (admin rules in customer's favour)
 *     description: |
 *       Allowed when an issue has been reported, OR when the order is SHIPPED/DELIVERED.
 *       Blocked for PROCESSING orders with no reported issue — use cancel instead.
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
 *         description: Funds already settled or order not eligible for refund
 */
router.post("/disputes/:sellerOrderId/refund", adminRefund);

/**
 * @swagger
 * /admin/products:
 *   get:
 *     summary: List all products including HIDDEN (admin view)
 *     description: Optional ?search= (name, case-insensitive) and ?status=ACTIVE|HIDDEN filters.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, HIDDEN]
 *     responses:
 *       200:
 *         description: Product list with store name, category, price, stock, status
 *       400:
 *         description: Invalid status value
 */
router.get("/products", getAdminProducts);

/**
 * @swagger
 * /admin/products/{id}/visibility:
 *   patch:
 *     summary: Set a product's visibility to ACTIVE or HIDDEN (admin moderation)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, HIDDEN]
 *     responses:
 *       200:
 *         description: Product visibility updated
 *       400:
 *         description: status must be ACTIVE or HIDDEN
 *       404:
 *         description: Product not found
 */
router.patch("/products/:id/visibility", validateProductVisibility, setProductVisibility);

/**
 * @swagger
 * /admin/sellers/{id}/revoke:
 *   post:
 *     summary: Revoke an approved seller and choose what happens to their products
 *     description: |
 *       Sets the seller's approvalStatus to REJECTED in a single transaction,
 *       then applies productAction to their products:
 *       - HIDE: set all products to HIDDEN
 *       - DELETE_UNORDERED: delete products with no orders, hide the rest
 *       - KEEP: leave products unchanged
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 *             required: [productAction]
 *             properties:
 *               productAction:
 *                 type: string
 *                 enum: [HIDE, DELETE_UNORDERED, KEEP]
 *     responses:
 *       200:
 *         description: Seller revoked; summary of product actions returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 sellerProfile:
 *                   $ref: '#/components/schemas/SellerProfile'
 *                 summary:
 *                   type: object
 *                   properties:
 *                     hidden:
 *                       type: integer
 *                     deleted:
 *                       type: integer
 *                     kept:
 *                       type: integer
 *       400:
 *         description: Invalid productAction or seller not APPROVED
 *       404:
 *         description: Seller profile not found
 */
router.post("/sellers/:id/revoke", validateRevoke, revokeSeller);

module.exports = router;
