const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const { reportIssue } = require("../controllers/dispute.controller");
const { validateReport } = require("../middleware/validate.middleware");

/**
 * @swagger
 * /orders/seller-orders/{sellerOrderId}/report:
 *   post:
 *     summary: Customer reports an issue with a seller order
 *     description: |
 *       Flags the seller order for admin review. Funds remain HELD.
 *       The order must be SHIPPED or DELIVERED with no existing issue report.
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
 *             required: [reason]
 *             properties:
 *               reason:
 *                 type: string
 *                 example: Item arrived damaged
 *     responses:
 *       200:
 *         description: Issue reported, funds remain held
 *       400:
 *         description: Order not eligible or already reported
 */
router.post(
  "/seller-orders/:sellerOrderId/report",
  authenticate,
  requireRole("CUSTOMER"),
  validateReport,
  reportIssue
);

module.exports = router;
