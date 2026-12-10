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
 *
 *       **Phone number required:** `shippingAddress` must end with ` | Phone: <number>` where
 *       `<number>` is an optional `+` followed by 9–15 digits (spaces and dashes allowed),
 *       e.g. `"123 Main St, Addis Ababa | Phone: +251912345678"`.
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
 *                 description: >
 *                   Full shipping address with phone appended:
 *                   "Name, Street, City | Phone: +251912345678"
 *                 example: "Jane Doe, 123 Main St, Addis Ababa | Phone: +251912345678"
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
 *         description: Cart is empty, insufficient stock, or phone number missing/invalid
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: error
 *                 message:
 *                   type: string
 *                   example: A valid phone number is required
 *       409:
 *         description: Stock changed during checkout (concurrent purchase)
 */
router.post("/", authenticate, requireRole("CUSTOMER"), validateCheckout, checkout);

module.exports = router;
