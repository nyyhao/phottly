# Run Phottly as a paid studio

[Phottly](../README.md) includes an optional [SaaS package](../packages/saas) under the MIT license. It provides individual libraries, email sign-in, credit accounting, an admin dashboard and Stripe billing. Each operator uses their own accounts and sets their own prices. The private studio remains the default.

![Credits and billing in Mosh with a one-time top-up and a monthly plan](billing.webp)

_Example data and prices from an isolated test studio._

## 1. Start with registration closed

Use Node.js 24 LTS on one persistent server. Have a sender address on a verified Resend domain and at least one [provider key](providers.md) ready. You can try the account and credit system without Stripe.

```sh
npm ci --ignore-scripts
npm run setup:saas
```

The setup script writes [these settings](../packages/saas/env.example) and a random session secret to `.env.local` with owner-only permissions. If `.env.local` exists, the script puts the new settings in `.env.saas.local` for you to merge. Next.js does not automatically load that second file. Neither file is overwritten. Keep both out of git and outside the public directory.

| Setting                   | What to provide                                                                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PHOTTLY_MODE`            | `saas`. The shared studio password is inactive in this mode.                                                                                                   |
| `PHOTTLY_ORIGIN`          | Exact browser origin. Use `http://127.0.0.1:3000` locally and a dedicated HTTPS origin remotely. Include any nonstandard port.                                 |
| `PHOTTLY_SAAS_SECRET`     | Keep the generated value private and stable. In a secret manager, use a unique random 32-byte value encoded as base64url.                                      |
| `PHOTTLY_DATA_DIR`        | Persistent local path, defaulting to `.phottly` or `/data` in Docker. Give staging and production different volumes.                                           |
| `PHOTTLY_ADMIN_EMAILS`    | Comma-separated addresses of trusted operators. Use mailboxes protected by multi-factor authentication.                                                        |
| `PHOTTLY_MAIL_FROM`       | Bare sender email address, such as `studio@example.org`.                                                                                                       |
| `RESEND_API_KEY`          | Server credential for [sending email through Resend](https://resend.com/docs/api-reference/emails/send-email).                                                 |
| Provider credentials      | Set the keys you want to offer, such as `WAVESPEED_API_KEY`, `FAL_KEY` or `KIE_API_KEY`. The server pays the provider. Customers cannot supply their own keys. |
| `PHOTTLY_REGISTRATION`    | `closed` by default. Existing users and configured admins can sign in. Use `open` to allow new customers.                                                      |
| `PHOTTLY_WELCOME_CREDITS` | One-time grant per new verified email. Defaults to `0`. Positive values can attract repeated registrations.                                                    |

Leave the Stripe credentials blank and `PHOTTLY_OFFERS=[]` for the first run. Restart after any change to the environment.

```sh
npm run build
npm start
```

Open the configured origin. Request a code for an administrator email, sign in, and open **Admin → Accounts**. Choose your account, add a few credits and record a reason. The same flow works in all three themes. A real generation can incur a provider charge even during a Stripe test.

### Accounts and storage

- Codes have eight digits, expire after ten minutes and allow five attempts. A successful sign-in invalidates other pending codes for that email. The server stores digests of codes and session tokens.
- Sessions last seven days. The browser receives an HTTP-only, same-site cookie marked secure over HTTPS. Sign out to revoke a session. Newly promoted admins must sign in again. Rotate `PHOTTLY_SAAS_SECRET` and restart to invalidate all sessions and pending codes.
- Account data and media live in the `saas/` subdirectory of the configured data directory. The private studio library stays separate. Switching modes does not transfer accounts or media.
- The admin dashboard exposes account and billing information. Customers’ prompts, photos and results stay out of the dashboard. The server operator still controls the files and backups.

## 2. Set generation rates

Put a single line of JSON in the environment. This example charges two credits per image, four per video second, and overrides two model rates.

```dotenv
PHOTTLY_RATES={"image":2,"videoSecond":4,"models":{"google/nano-banana-3:2K":5,"kling-4.5":8}}
```

Use IDs from the [model catalog](../src/lib/catalog.ts). The most specific matching rule wins in this order.

1. `provider/model:resolution`
2. `provider/model`
3. `model:resolution`
4. `model`
5. `image` or `videoSecond`

Use integer rates from 0 to 100,000. Zero disables a selection. To restrict generation to specific models, set both base rates to zero and add explicit overrides. Video overrides are also per second. A 5-second clip at 8 credits per second costs 40 credits. Three images at 2 credits each cost 6 credits. **Free mode** is the blank composer and follows the same pricing rules.

Review the provider cost for each duration, quality and resolution, including failures and fees. The defaults are examples. They do not track provider prices automatically. With no configured provider or enabled model, new credit sales stop. Existing subscriptions still renew and the portal stays available.

## 3. Connect Stripe in a sandbox

Use a dedicated Stripe account or sandbox, with standard Stripe-hosted Checkout and customer portal URLs. This integration handles fixed prices and one currency per offer.

1. Create a one-time Price for each credit pack and a recurring Price billed every month for each plan. Use a fixed positive amount, per-unit pricing and quantity one. Monthly Prices must use licensed billing.
2. [Configure the customer portal](https://docs.stripe.com/customer-management/integrate-customer-portal) for payment method updates, invoice history and cancellation at period end. Leave plan switching, quantity changes, discounts and prorations off.
3. Set `STRIPE_SECRET_KEY` to a server-side **test** key. Set `STRIPE_WEBHOOK_SECRET` to the signing secret for the event destination below. The CLI and hosted destination use separate signing secrets.
4. Replace the sample Price IDs below. Keep the JSON on one line. Give each offer a unique lowercase ID and a unique Stripe Price ID. The checkout currency and money amount come from Stripe.

```dotenv
PHOTTLY_OFFERS=[{"id":"top-up","name":"Top up","price":"price_REPLACEPACK","kind":"pack","credits":100},{"id":"plus","name":"Studio Plus","price":"price_REPLACEPLAN","kind":"monthly","credits":500}]
```

Each offer grants 1 to 10,000,000 credits. Configure up to 12 offers. Existing orders retain their original terms. Give changed offers new IDs and Prices. To stop new sales while continuing to process renewals and cancellations, set `PHOTTLY_OFFERS=[]` and leave both Stripe credentials and webhook delivery in place.

### Payment events

Register a [Stripe webhook destination](https://docs.stripe.com/webhooks) at `https://your-studio.example.org/api/saas/webhook`. Select snapshot events on your own account. Use the same API version as the installed SDK, currently `2026-12-16.endive`. Preserve the request body and `Stripe-Signature` header. Exempt this one POST route from any proxy sign-in page.

| Purpose      | Events                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Checkout     | `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`                      |
| Plan credits | `invoice.paid`                                                                                                                                                     |
| Plan status  | `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` |
| Refunds      | `refund.created`, `refund.updated`, `refund.failed`                                                                                                                |
| Disputes     | `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`                                                                                        |

For local testing with an authenticated [Stripe CLI](https://docs.stripe.com/webhooks#test-webhook), run this in another terminal. Use the displayed signing secret in your local environment and restart Phottly.

```sh
stripe listen --forward-to http://127.0.0.1:3000/api/saas/webhook
```

Start a purchase inside Phottly so the event can be linked to a real local order. Generic sample events lack that relationship. [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment) depends on verified payments. Visiting the return URL never grants credits.

### Supported billing behavior

- One-time packs grant credits after a paid Checkout session. A pending session can be resumed. Monthly plans grant credits on the first paid invoice and each paid renewal. An account can have one pending or active monthly plan.
- The server checks the signature, saved order, Stripe customer, mode, Price, quantity, currency, amount and payment. It records each confirmed payment once. Late or repeated notifications cannot grant it twice.
- Credits carry over. Cancellation stops future renewals when it takes effect. Issuing a money refund in Stripe reverses the corresponding credits. Partial refunds use the cumulative refunded proportion, rounded down to whole credits. Disputes withhold affected credits and a win restores them. A customer who has already spent the credits can have a negative balance.
- The payment flow expects one full payment for the configured amount. Trials, prorations, manual invoice settlement, metered prices, payment splits, tax additions, multi-currency conversion, account credits applied to invoices, custom checkout domains and Stripe Connect are outside this integration. Review your tax and invoicing requirements before accepting payments.

## 4. Operate the studio

![SaaS administrator overview with fictional accounts](admin.webp)

- **Accounts** shows each customer's plan, balance and generation count. Search by email, select a customer and open **Activity** to trace credits, charges and reversals. The weekly chart uses UTC and excludes charges returned for failed jobs. Credit adjustments and access changes require a reason. Keep personal details and credentials out of reasons.
- **Suspend** revokes sessions and blocks generation and new purchases. The customer can sign back in to manage billing. Suspension does not cancel a subscription. Handle any cancellation or refund in Stripe.
- **Payments** shows gross confirmed amounts by currency before fees and refunds, plus the 50 latest receipts and any credit reversals. **Admin log** shows the 50 most recent admin actions. The database retains the history.
- **Credits and billing** lets customers see their balance, buy credits, manage subscriptions and review their own activity. Checkout opens in another tab to preserve the draft.
- The server checks the quoted cost and reserves the entire batch in a transaction before sending it to the provider. Each unsuccessful output returns its own credits once. The server continues collecting queued jobs after the browser closes. It times out unconfirmed submissions after 15 minutes and queued jobs after 24 hours. Never assume that a local timeout also cancelled a provider charge.

## 5. Before opening registration

- [ ] Use one long-running Node.js process or container with a durable local volume. Follow the [proxy, upload and backup guidance](hosting.md). Use HTTPS, preserve the original host and origin, and disable caching for the document and APIs.
- [ ] Keep production credentials and the data directory out of the build context and public files. Use fresh storage and a fresh account secret for live mode. A database bound to Stripe test mode refuses live billing and vice versa.
- [ ] Test sign-in, generation, account isolation and a failed job. Check that the debit and any returned credits are correct. Verify provider budget limits and storage alerts.
- [ ] In a Stripe sandbox, test a pack, repeated webhook delivery, a renewal, cancellation, refund and access to the portal. Inspect webhook delivery errors in Stripe. Resolve mismatches before replaying affected events. Reconcile receipts against Stripe before making manual credit adjustments.
- [ ] Configure live Prices, portal, webhook and keys independently. Use a non-local HTTPS origin. Confirm that **Admin** shows the intended billing mode. Monitor delivery failures, rejected payments and unexpected spending.
- [ ] Limit sign-in, uploads and billing requests at the reverse proxy. The service also limits email sends, generation requests (20 per account per minute), billing actions (10 per account per minute) and unfinished outputs (8 per account, 48 overall).
- [ ] Back up the entire stopped data directory, including SQLite sidecar files and media. Encrypt backups and test recovery. After a restore, rotate the session secret and reconcile the restored payment and credit history with Stripe before reopening access.
- [ ] Establish support, cancellation, privacy and retention policies for your service. Review provider terms and configure any [external content check](hosting.md#optional-content-check) you require. Set `PHOTTLY_REGISTRATION=open` and restart when ready.
