const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const { checkout } = require("../controllers/checkout.controller");
const { validateCheckout } = require("../middleware/validate.middleware");

/**
 * @swagger
 * /checkout:
 *   post:
 *     summary: Place an order from the cart (customers only)
 *     description: |
 *       Runs inside a single database transaction:
 *       validates stock, groups items by seller, creates the order and seller orders,
 *       runs simulated payment, creates HOLD fund transactions, reduces stock, clears the cart.
 *       If any step fails the entire transaction rolls back.
 *     tags: [Checkout]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [shippingAddress]
 *             properties:
 *               shippingAddress:
 *                 type: string
 *                 example: "123 Main St, Addis Ababa"
 *     responses:
 *       201:
 *         description: Order placed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 message:
 *                   type: string
 *                 order:
 *                   $ref: '#/components/schemas/Order'
 *                 payment:
 *                   type: object
 *                   properties:
 *                     transactionRef:
 *                       type: string
 *                     amount:
 *                       type: number
 *                     status:
 *                       type: string
 *       400:
 *         description: Cart is empty or insufficient stock
 *       409:
 *         description: Stock changed during checkout (concurrent purchase)
 */
router.post("/", authenticate, requireRole("CUSTOMER"), validateCheckout, checkout);

module.exports = router;
