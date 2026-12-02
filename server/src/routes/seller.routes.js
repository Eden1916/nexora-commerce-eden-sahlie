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

// Seller routes
router.post("/apply", authenticate, apply);
router.get("/profile", authenticate, getMyProfile);
router.patch("/profile", authenticate, requireRole("SELLER"), updateMyProfile);
router.get("/my-products", authenticate, requireRole("SELLER"), getMyProducts);

// Admin routes
router.get("/pending", authenticate, requireRole("ADMIN"), listPending);
router.patch("/pending/:id", authenticate, requireRole("ADMIN"), review);

// Shorthand approve/reject used by admin dashboard frontend
router.patch("/:id/approve", authenticate, requireRole("ADMIN"), async (req, res) => {
  req.body.decision = "APPROVED";
  req.params.id = req.params.id;
  return review(req, res);
});

router.patch("/:id/reject", authenticate, requireRole("ADMIN"), async (req, res) => {
  req.body.decision = "REJECTED";
  return review(req, res);
});

module.exports = router;
