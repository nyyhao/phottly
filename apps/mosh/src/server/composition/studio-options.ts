export function studioOptions() {
  return {
    preview: process.env.APP_ENV === 'local' && process.env.GENERATION_PROVIDERS === 'fake',
    checkoutEnabled: Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim()),
  };
}
