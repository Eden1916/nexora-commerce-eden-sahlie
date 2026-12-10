const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const {
  apply,
  getMyProfile,
  review,
  listPending,
  getMyProducts,
  updateMyProfile,
} = require("../controllers/seller.controller");

/**
 * @swagger
 * /seller/apply:
 *   post:
 *     summary: Apply to become a seller
 *     tags: [Seller]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [storeName]
 *             properties:
 *               storeName:
 *                 type: string
 *                 example: Jane's Store
 *               description:
 *                 type: string
 *                 example: Quality handmade products
 *     responses:
 *       201:
 *         description: Application submitted with PENDING status
 *       409:
 *         description: Seller profile already exists
 */
router.post("/apply", authenticate, apply);

/**
 * @swagger
 * /seller/profile:
 *   get:
 *     summary: Get the authenticated seller's profile
 *     tags: [Seller]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Seller profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 sellerProfile:
 *                   $ref: '#/components/schemas/SellerProfile'
 *   patch:
 *     summary: Update the authenticated seller's store info
 *     tags: [Seller]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [storeName]
 *             properties:
 *               storeName:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Profile updated
 */
router.get("/profile", authenticate, getMyProfile);
router.patch("/profile", authenticate, requireRole("SELLER"), updateMyProfile);

/**
 * @swagger
 * /seller/my-products:
 *   get:
 *     summary: Get all products belonging to the authenticated seller (including HIDDEN)
 *     tags: [Seller]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Seller's product list
 */
router.get("/my-products", authenticate, requireRole("SELLER"), getMyProducts);

/**
 * @swagger
 * /seller/pending:
 *   get:
 *     summary: List all pending seller applications (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of pending sellers
 */
router.get("/pending", authenticate, requireRole("ADMIN"), listPending);

/**
 * @swagger
 * /seller/{id}/approve:
 *   patch:
 *     summary: Approve a seller application (Admin only)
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
 *     responses:
 *       200:
 *         description: Seller approved
 */
router.patch("/:id/approve", authenticate, requireRole("ADMIN"), async (req, res) => {
  req.body = { ...req.body, decision: "APPROVED" };
  return review(req, res);
});

/**
 * @swagger
 * /seller/{id}/reject:
 *   patch:
 *     summary: Reject a seller application (Admin only)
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
 *     responses:
 *       200:
 *         description: Seller rejected
 *       404:
 *         description: Seller profile not found
 */
router.patch("/:id/reject", authenticate, requireRole("ADMIN"), async (req, res) => {
  req.body = { ...req.body, decision: "REJECTED" };
  return review(req, res);
});

module.exports = router;
