const rules = require("../config/rules");

/**
 * Returns three boolean flags for a seller order that the admin UI
 * uses to surface eligible actions.
 *
 * @param {object} sellerOrder  - Prisma SellerOrder row (must include sellerOrder.order.createdAt)
 * @param {Date}   now          - current time (injected so callers can test)
 */
function daysSince(date, now) {
  if (!date) return -1;
  const d = new Date(date);
  if (isNaN(d.getTime())) return -1;
  return (now - d) / (1000 * 60 * 60 * 24);
}

function getReviewFlags(sellerOrder, now = new Date()) {
  const { deliveryStatus, fundStatus, shippedAt, deliveredAt, issueReportedAt } = sellerOrder;

  // Placement date lives on the parent Order, not on SellerOrder.
  // Guard: if the relation was not included in the query, cancelEligible is false.
  const orderCreatedAt = sellerOrder.order?.createdAt ?? null;

  const cancelEligible =
    deliveryStatus === "PROCESSING" &&
    shippedAt === null &&
    fundStatus === "HELD" &&
    daysSince(orderCreatedAt, now) >= rules.cancelAfterDays;

  const releaseEligible =
    deliveryStatus === "DELIVERED" &&
    fundStatus === "HELD" &&
    issueReportedAt === null &&
    daysSince(deliveredAt, now) >= rules.releaseAfterDays;

  const overdueShipment =
    deliveryStatus === "SHIPPED" &&
    fundStatus === "HELD" &&
    daysSince(shippedAt, now) >= rules.overdueAfterDays;

  return { cancelEligible, releaseEligible, overdueShipment };
}

module.exports = { getReviewFlags };
