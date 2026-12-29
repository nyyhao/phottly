import type Stripe from 'stripe';
export type StripeClient = {
  readonly checkout: {
    readonly sessions: {
      create(
        params: Stripe.Checkout.SessionCreateParams,
        options?: Stripe.RequestOptions,
      ): Promise<Stripe.Checkout.Session>;
    };
  };
  readonly billingPortal: {
    readonly sessions: {
      create(params: Stripe.BillingPortal.SessionCreateParams): Promise<Stripe.BillingPortal.Session>;
    };
  };
  readonly customers: {
    create(params: Stripe.CustomerCreateParams): Promise<Stripe.Customer>;
  };
  readonly coupons: {
    retrieve(id: string): Promise<Stripe.Coupon>;
    create(params: Stripe.CouponCreateParams): Promise<Stripe.Coupon>;
  };
  readonly invoices: {
    retrieve(id: string): Promise<Stripe.Invoice>;
  };
  readonly webhooks: {
    constructEvent(payload: string | Buffer, signature: string, secret: string): Stripe.Event;
  };
};
