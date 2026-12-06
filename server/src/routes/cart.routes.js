const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const { getCart, addItem, updateItem, removeItem } = require("../controllers/cart.controller");
const {
  validateCartItem,
  validateCartQuantityUpdate,
} = require("../middleware/validate.middleware");

/**
 * @swagger
 * /cart:
 *   get:
 *     summary: Get the authenticated customer's cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cart with items
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 cart:
 *                   $ref: '#/components/schemas/Cart'
 */
router.get("/", authenticate, getCart);

/**
 * @swagger
 * /cart/items:
 *   post:
 *     summary: Add a product to the cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId, quantity]
 *             properties:
 *               productId:
 *                 type: string
 *                 format: uuid
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *     responses:
 *       201:
 *         description: Item added, returns updated cart
 *       400:
 *         description: Insufficient stock
 */
router.post("/items", authenticate, validateCartItem, addItem);

/**
 * @swagger
 * /cart/items/{itemId}:
 *   patch:
 *     summary: Update cart item quantity (set to 0 to remove)
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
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
 *             required: [quantity]
 *             properties:
 *               quantity:
 *                 type: integer
 *                 minimum: 0
 *     responses:
 *       200:
 *         description: Cart updated
 *   delete:
 *     summary: Remove an item from the cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Item removed
 */
router.patch("/items/:itemId", authenticate, validateCartQuantityUpdate, updateItem);
router.delete("/items/:itemId", authenticate, removeItem);

module.exports = router;
