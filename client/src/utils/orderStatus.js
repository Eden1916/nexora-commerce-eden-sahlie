// Overall status for an order, derived from its seller orders.
// The Order model has no status field — the client computes it.

export const orderToneClass = {
  green: 'bg-emerald-100 text-emerald-700',
  blue: 'bg-blue-100 text-blue-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-600',
}

export function getOrderOverallStatus(sellerOrders = []) {
  const all = (sellerOrders || []).filter(Boolean)
  if (all.length === 0) {
    return { label: 'Processing', tone: 'blue', detail: '', disputeOpen: false }
  }

  const cancelled = all.filter(so => so.deliveryStatus === 'CANCELLED')
  const active = all.filter(so => so.deliveryStatus !== 'CANCELLED')
  const disputeOpen = all.some(so => so.issueReportedAt && so.fundStatus === 'HELD')

  // All seller orders cancelled
  if (active.length === 0) {
    return { label: 'Cancelled', tone: 'red', detail: '', disputeOpen }
  }

  // All non-cancelled still processing
  if (active.every(so => so.deliveryStatus === 'PROCESSING')) {
    return { label: 'Processing', tone: 'blue', detail: '', disputeOpen }
  }

  // All non-cancelled delivered
  if (active.every(so => so.deliveryStatus === 'DELIVERED')) {
    return {
      label: 'Completed',
      tone: 'green',
      detail: cancelled.length > 0 ? 'partially cancelled' : '',
      disputeOpen,
    }
  }

  // Mixed progress
  const delivered = active.filter(so => so.deliveryStatus === 'DELIVERED').length
  return {
    label: 'In progress',
    tone: 'amber',
    detail: `${delivered} of ${active.length} delivered`,
    disputeOpen,
  }
}

export const deliveryStatusClass = {
  PROCESSING: 'bg-amber-100 text-amber-700',
  SHIPPED: 'bg-blue-100 text-blue-700',
  DELIVERED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-red-100 text-red-600',
}
