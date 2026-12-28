export function makePlan(order: string, customer = 'cus_owner') {
  return {
    id: 'sub_plus',
    customer,
    status: 'active',
    metadata: { phottly_order: order },
    livemode: false,
    cancel_at_period_end: false,
    cancel_at: null,
    items: {
      has_more: false,
      data: [
        {
          price: { id: 'price_plus' },
          quantity: 1,
          current_period_end: Math.floor(Date.now() / 1000) + 86400,
        },
      ],
    },
  };
}
export function makeInvoice(order: string, customer = 'cus_owner', amount = 2000) {
  return {
    id: 'in_initial',
    customer,
    billing_reason: 'subscription_create',
    status: 'paid',
    amount_remaining: 0,
    amount_paid: amount,
    currency: 'usd',
    livemode: false,
    parent: { subscription_details: { subscription: 'sub_plus', metadata: { phottly_order: order } } },
    payments: {
      has_more: false,
      data: [
        {
          status: 'paid',
          amount_paid: amount,
          payment: { type: 'payment_intent', payment_intent: 'pi_start' },
        },
      ],
    },
    lines: {
      has_more: false,
      data: [
        {
          quantity: 1,
          parent: { subscription_item_details: { proration: false } },
          pricing: { price_details: { price: 'price_plus' } },
        },
      ],
    },
  };
}
