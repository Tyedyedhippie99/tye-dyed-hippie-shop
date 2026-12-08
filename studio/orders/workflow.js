export const productionStages = [
  'New Request', 'Customer Contacted', 'Details and Price Confirmed', 'In Production', 'Artwork Finished',
];
export const approvalStages = [
  'Approval Not Requested', 'Completed Artwork Photographs Sent', 'Awaiting Customer Approval', 'Customer Approved',
];
export const shippingStages = ['Not Ready to Ship', 'Ready to Ship', 'Shipped'];
export const outcomes = ['Open', 'Completed', 'Cancelled'];
export const customerApproved = 'Customer Approved';
export const statuses = [...productionStages, ...approvalStages.slice(1), 'Awaiting Payment', 'Full Payment Received',
  ...shippingStages.slice(1), ...outcomes.slice(1)];

const legacyProduction = {
  Contacted: 'Customer Contacted', 'Quote Provided': 'Customer Contacted', 'Order Confirmed': 'Details and Price Confirmed',
  Ready: 'Artwork Finished',
};

export function parseManagement(order) {
  const prior = order.status;
  return {
    artwork: null, tax: 0, shipping: 0,
    productionStatus: productionStages.includes(prior) ? prior : legacyProduction[prior] || 'New Request',
    approvalStatus: approvalStages[0], paymentRequested: false,
    shippingStatus: prior === 'Shipped' ? 'Shipped' : shippingStages[0],
    outcome: outcomes.slice(1).includes(prior) ? prior : 'Open',
    ...JSON.parse(order.management),
  };
}

export const quoteTotal = management => management.artwork == null ? null : management.artwork + management.tax + management.shipping;

export function paymentBalance(management, paid, pending) {
  const total = quoteTotal(management);
  const full = total > 0 && paid >= total;
  let state = management.paymentRequested ? 'Awaiting Payment' : 'Unpaid';
  if (full) state = paid === total ? 'Full Payment Received' : 'Overpaid';
  else if (paid) state = total == null ? 'Payment received · quote pending' : 'Partially paid';
  else if (pending) state = 'Awaiting confirmation';
  return { total, paid, pending, state, full };
}

export function workflowStatus(management, balance) {
  if (management.outcome !== 'Open') return management.outcome;
  if (management.shippingStatus !== shippingStages[0]) return management.shippingStatus;
  if (management.approvalStatus === customerApproved || management.stockConfirmation) {
    if (balance.full) return 'Full Payment Received';
    if (management.paymentRequested) return 'Awaiting Payment';
  }
  if (management.stockConfirmation) return 'Order Confirmed';
  return management.approvalStatus === approvalStages[0] ? management.productionStatus : management.approvalStatus;
}
