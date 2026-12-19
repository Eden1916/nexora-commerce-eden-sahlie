// Plain-JavaScript input validators. Each returns 400 with
// { status: "error", message } on invalid input, or calls next().
// These run BEFORE the controllers; the controllers keep their own
// checks as a second layer.

function fail(res, message) {
  return res.status(400).json({ status: "error", message });
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim() !== "";
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ─── AUTH ────────────────────────────────────────────────────────────────────

function validateRegister(req, res, next) {
  const body = req.body || {};
  const { name, email, password } = body;

  if (!isNonEmptyString(name)) {
    return fail(res, "name, email and password are required");
  }
  if (!isNonEmptyString(email) || !EMAIL_PATTERN.test(email.trim())) {
    return fail(res, "email must be a valid email address");
  }
  if (!isNonEmptyString(password)) {
    return fail(res, "password is required");
  }

  next();
}

function validateLogin(req, res, next) {
  const body = req.body || {};
  const { email, password } = body;

  if (!isNonEmptyString(email)) {
    return fail(res, "email and password are required");
  }
  if (!isNonEmptyString(password)) {
    return fail(res, "email and password are required");
  }

  next();
}

// ─── CHECKOUT ────────────────────────────────────────────────────────────────

const PHONE_PORTION_PATTERN = /(?:^|,\s*|\s)\|\s*Phone:\s*(\+?[0-9][0-9 -]{7,10}[0-9])\s*$/;
const PHONE_DIGITS_PATTERN = /^\+?\d{9,12}$/;

function validateCheckout(req, res, next) {
  const body = req.body || {};
  const { shippingAddress } = body;

  // Missing value keeps the existing controller message
  if (shippingAddress === undefined || shippingAddress === null) {
    return fail(res, "shippingAddress is required");
  }
  if (!isNonEmptyString(shippingAddress)) {
    return fail(res, "shippingAddress is required");
  }
  if (shippingAddress.trim().length > 500) {
    return fail(res, "shippingAddress must be 500 characters or less");
  }

  // The client appends "| Phone: <number>" to the address string.
  // Require that portion to be present and valid: optional leading +,
  // then 9-15 digits total (spaces and dashes allowed in between).
  const phoneMatch = shippingAddress.match(PHONE_PORTION_PATTERN);
  if (!phoneMatch) {
    return fail(res, "A valid phone number is required");
  }
  const digitsOnly = phoneMatch[1].replace(/[\s-]/g, "");
  if (!PHONE_DIGITS_PATTERN.test(digitsOnly)) {
    return fail(res, "A valid phone number is required");
  }

  next();
}

// ─── CART ────────────────────────────────────────────────────────────────────

// POST /api/cart/items — accepts integers and numeric strings ("2"),
// matching what the current controller tolerates.
function validateCartItem(req, res, next) {
  const body = req.body || {};
  const { productId, quantity } = body;

  if (!isNonEmptyString(productId)) {
    return fail(res, "productId and a quantity of at least 1 are required");
  }

  if (quantity === undefined || quantity === null) {
    return fail(res, "productId and a quantity of at least 1 are required");
  }

  const qty = typeof quantity === "string" ? Number(quantity) : quantity;
  if (
    typeof qty !== "number" ||
    !Number.isFinite(qty) ||
    !Number.isInteger(qty) ||
    qty < 1
  ) {
    return fail(res, "quantity must be a whole number of at least 1");
  }

  next();
}

// PATCH /api/cart/items/:itemId — quantity is an integer >= 0
// (0 removes the item), matching the current controller.
function validateCartQuantityUpdate(req, res, next) {
  const body = req.body || {};
  const { quantity } = body;

  const qty =
    typeof quantity === "string"
      ? parseInt(quantity, 10)
      : quantity;

  if (
    quantity === undefined ||
    quantity === null ||
    typeof qty !== "number" ||
    Number.isNaN(qty) ||
    !Number.isInteger(qty) ||
    qty < 0
  ) {
    return fail(res, "quantity is required and must be 0 or more");
  }

  next();
}

// ─── PRODUCTS ────────────────────────────────────────────────────────────────

// Accepts numbers and numeric strings, mirroring the controller's
// parseFloat(price) / parseInt(stock).
function parsePrice(v) {
  if (typeof v === "string" && v.trim() === "") return NaN;
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : NaN;
}

function hasAtMostTwoDecimals(n) {
  // Round-trip to 2 decimals and compare: true for 79.99, 0, 10.5;
  // false for 12.345. A direct n*100 integer check breaks on
  // floating-point values like 79.99 * 100 = 7998.999999999999.
  return Math.round(n * 100) / 100 === n;
}

function parseStock(v) {
  const n = typeof v === "string" ? parseInt(v, 10) : v;
  return typeof n === "number" && Number.isInteger(n) ? n : NaN;
}

function validateProductCreate(req, res, next) {
  const body = req.body || {};
  const { name, price, stock, categoryId } = body;

  if (!isNonEmptyString(name)) {
    return fail(res, "name, price and categoryId are required");
  }

  const priceNum = parsePrice(price);
  if (price === undefined || Number.isNaN(priceNum) || priceNum < 0) {
    return fail(res, "price must be a number of 0 or more");
  }
  if (!hasAtMostTwoDecimals(priceNum)) {
    return fail(res, "price must have at most 2 decimal places");
  }

  if (stock !== undefined) {
    const stockNum = parseStock(stock);
    if (Number.isNaN(stockNum) || stockNum < 0) {
      return fail(res, "stock must be an integer of 0 or more");
    }
  }

  if (!isNonEmptyString(categoryId)) {
    return fail(res, "name, price and categoryId are required");
  }

  next();
}

// For update, validate only the fields present in the body
// (the frontend sends { status } alone when toggling visibility).
function validateProductUpdate(req, res, next) {
  const body = req.body || {};
  const { name, price, stock, categoryId } = body;

  if (name !== undefined && !isNonEmptyString(name)) {
    return fail(res, "name must be a non-empty string");
  }

  if (price !== undefined) {
    const priceNum = parsePrice(price);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      return fail(res, "price must be a number of 0 or more");
    }
    if (!hasAtMostTwoDecimals(priceNum)) {
      return fail(res, "price must have at most 2 decimal places");
    }
  }

  if (stock !== undefined) {
    const stockNum = parseStock(stock);
    if (Number.isNaN(stockNum) || stockNum < 0) {
      return fail(res, "stock must be an integer of 0 or more");
    }
  }

  if (categoryId !== undefined && !isNonEmptyString(categoryId)) {
    return fail(res, "categoryId must be a non-empty string");
  }

  next();
}

// ─── DISPUTE / REPORT ────────────────────────────────────────────────────────

function validateReport(req, res, next) {
  const body = req.body || {};
  const { reason } = body;

  // Missing/empty value keeps the existing controller message
  if (reason === undefined || reason === null || !isNonEmptyString(reason)) {
    return fail(res, "reason is required");
  }
  if (reason.trim().length > 500) {
    return fail(res, "reason must be 500 characters or less");
  }

  next();
}

// ─── ADMIN PRODUCT VISIBILITY ────────────────────────────────────────────────

function validateProductVisibility(req, res, next) {
  const { status } = req.body || {};
  if (!["ACTIVE", "HIDDEN"].includes(status)) {
    return fail(res, "status must be ACTIVE or HIDDEN");
  }
  next();
}

// ─── ADMIN REVOKE SELLER ─────────────────────────────────────────────────────

function validateRevoke(req, res, next) {
  const { productAction } = req.body || {};
  if (!["HIDE", "DELETE_UNORDERED", "KEEP"].includes(productAction)) {
    return fail(res, "productAction must be HIDE, DELETE_UNORDERED or KEEP");
  }
  next();
}

module.exports = {
  validateRegister,
  validateLogin,
  validateCheckout,
  validateCartItem,
  validateCartQuantityUpdate,
  validateProductCreate,
  validateProductUpdate,
  validateReport,
  validateProductVisibility,
  validateRevoke,
};
