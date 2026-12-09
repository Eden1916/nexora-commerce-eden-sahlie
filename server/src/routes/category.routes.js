const router = require("express").Router();
const prisma = require("../config/prisma");

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: List all product categories
 *     tags: [Categories]
 *     responses:
 *       200:
 *         description: Array of categories
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 categories:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Category'
 */
router.get("/", async (req, res) => {
  try {
    const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
    res.json({ status: "success", categories });
  } catch (err) {
    console.error("Get categories error:", err);
    res.status(500).json({ status: "error", message: "Internal server error" });
  }
});

module.exports = router;
