/**
 * Business-rule thresholds read from environment variables.
 * Invalid or missing values fall back to the stated defaults.
 * 0 is a valid value (immediate eligibility).
 */

function readDays(envVal, defaultVal) {
  if (envVal === undefined || String(envVal).trim() === "") return defaultVal;
  const n = Number(envVal);
  return Number.isFinite(n) && n >= 0 ? n : defaultVal;
}

module.exports = {
  /** Days after order creation before admin can cancel a PROCESSING order */
  cancelAfterDays: readDays(process.env.REVIEW_CANCEL_DAYS, 5),
  /** Days after delivery before admin can release funds without a dispute */
  releaseAfterDays: readDays(process.env.REVIEW_RELEASE_DAYS, 7),
  /** Days after shipment before admin flags the order as overdue */
  overdueAfterDays: readDays(process.env.REVIEW_OVERDUE_DAYS, 14),
};
