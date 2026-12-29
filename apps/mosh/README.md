# Phottly Mosh

We’ve just open-sourced Phottly, a long-running, battle-tested web and iOS app. This directory contains the original full web SaaS, modernized for self-hosting. It includes the generation worker and mobile billing integration. The native iOS client is outside this release.

![Mosh studio with a reference, a batch of illustrations and the photoshoot controls](../../docs/full-studio.webp)

Build a cast from your own references, generate a series, change one frame, or turn a still into a clip. The studio offers **Free mode, Selfies, Photoshoot, Video, Edit and Remix**. Free mode means an open-ended prompt. In a paid installation, it still uses credits. **Create** also works directly from text without a saved subject.

The pink-and-black [Mosh UI components](src/components/mosh) ship with this app. The separate [Mosh UI repository](https://github.com/nyyhao/mosh-ui) includes a searchable gallery, interactive examples and instructions for using them in another React app.

## Run a local preview

Use Node.js 24.15 or later in the 24.x line, npm, Docker Compose v2 and FFmpeg with H.264 support. Run all commands in this directory. The preview needs no external API keys, card, SMTP server or customer data. It runs real accounts, storage, credits, queues and workflows with locally generated illustrations and silent clips.

```sh
cd apps/mosh
npm ci --ignore-scripts
npm run setup
npm run services
npm run db:migrate
npm run worker
```

Leave the worker running. From a second terminal in `apps/mosh`, run `npm run dev`. Open [the local studio](http://127.0.0.1:3100/sign-up). Create an account with an example address and a unique password. Local email signup confirms automatically and grants a preview subscription.

1. Open **Create → Image**, write a prompt and generate an image. Check **Assets** for the saved result.
2. Open **Content Studio** and add a reference you have permission to use. Choose a mode and review the credit estimate before generating.
3. In **Workflows**, add a prompt and a generator. Drag the output of the prompt to the generator’s prompt input and press **Run**.

![Connected prompt and image nodes with a completed local render](../../docs/workflow.webp)

To try the [admin dashboard](http://127.0.0.1:3100/admin), replace the example address with the confirmed account you just created. Use a shell with access to the intended database.

```sh
npm run admin -- studio@example.org
```

Refresh the session. Admins can manage accounts, adjust credits, grant subscriptions, inspect jobs, change provider order, turn modes on or off, review reports and reconcile storage. Admin access can expose private prompts and media. Grant it only to trusted operators.

### Local services

`npm run setup` creates a private `.env.local` with random credentials and preserves any existing file. Compose binds PostgreSQL to port 45670, GoTrue to 45671, S3-compatible storage to 45672 and a separate test auth instance to 45673, all on loopback. The migration command waits for GoTrue, creates the local bucket, applies [Drizzle migrations](src/server/kernel/infrastructure/db/migrations) and initializes Graphile Worker.

Stop Next.js and the worker with **Ctrl+C**. `npm run services:stop` stops the containers and keeps their volumes. Keep the matching `.env.local` for subsequent runs. If a render stays queued, check the worker terminal. If a video fails, check `ffmpeg -encoders` for `libx264`. Use `127.0.0.1` throughout local setup so the browser and authentication origin agree.

## Connect real providers

Use a **fresh database, auth instance and bucket** for each deployment. Keep simulated balances and test payments isolated. Copy variable names from [the empty environment template](.env.example) into your secret manager. Give the web process and worker the same server configuration. Set `GENERATION_PROVIDERS=live` and `PHOTTLY_LOCAL_PREVIEW=false`. Restart both processes after changing keys.

| Provider                                                           | Server variable       | Role                              |
| ------------------------------------------------------------------ | --------------------- | --------------------------------- |
| [fal](https://docs.fal.ai/model-apis/model-endpoints/queue)        | `FAL_KEY`             | Image, edit and video queues      |
| [WaveSpeed](https://wavespeed.ai/models/google/nano-banana-3/edit) | `WAVESPEED_API_KEY`   | Image, edit and video queues      |
| [Kie.ai](https://docs.kie.ai/)                                     | `KIE_API_KEY`         | Image and video jobs              |
| [PoYo](https://poyo.ai/)                                           | `POYO_API_KEY`        | Image, video and Gemini planning  |
| [Replicate](https://replicate.com/)                                | `REPLICATE_API_TOKEN` | Gemini planning                   |
| [DeepSeek](https://platform.deepseek.com/)                         | `DEEPSEEK_API_KEY`    | Optional text planning for slides |

One supported rendering provider is enough for direct generation. For planned shoots, selfies, remix and image analysis, configure Gemini through PoYo or Replicate. Check **Admin → Providers** for the models served by each configured provider. Enable providers and use the arrow controls to set their priority. A safety refusal stops the attempt. The app can try another eligible provider after supported operational failures.

The [catalog](src/server/contexts/generation/domain/models/catalog.ts) defines available sizes, durations and example costs. It includes Nano Banana 3, GPT Image 2.6 Flare and Sunburst, Seedream 5 Pro, Seedance 2.6 and Flash, Kling 3.0 and Grok Imagine 1.5. Individual adapters support different subsets. Review [request builders](src/server/contexts/generation/infrastructure/providers), provider availability, output limits and actual prices before offering a model to customers.

## Host the full app

Use `APP_ENV=staging` for testing and `APP_ENV=production` for live operation. The Compose file is a local development stack. Build a separate deployment with a private database and object store.

1. **Database and identity.** Run PostgreSQL 17 and a compatible [GoTrue server](https://github.com/supabase/auth) sharing the database. Initialize GoTrue’s `auth` schema first. Set `DATABASE_URL`, `GOTRUE_URL` and the matching `SUPABASE_JWT_SECRET`. The auth adapter uses shared-secret JWTs and calls GoTrue directly. Assign migration privileges separately from runtime access where possible. Back up the database before `npm run db:migrate`.
2. **Origin and email.** Set `APP_ORIGIN` to the exact HTTPS origin. Configure GoTrue’s site URL, redirect allowlist, SMTP delivery and email confirmation. The reset email must send the token hash to `/reset-password?token_hash={{ .TokenHash }}` on your origin. For OAuth, configure Google or Apple in GoTrue, allow `/auth/oauth-callback`, and enable the appropriate `NEXT_PUBLIC_*_OAUTH` flag before building. Keep provider secrets in GoTrue.
3. **Storage.** Supply `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY` and `R2_BUCKET`. For a compatible S3 service set `S3_ENDPOINT` and optionally `S3_FORCE_PATH_STYLE=true`. The client uses region `auto`. Grant only the bucket access needed by the app. Use a private bucket with HTTPS signed URLs reachable by the browser and generation providers. Restrict CORS to your web origin and the required methods. Test upload, playback, download and deletion.
4. **Access.** Configure `TURNSTILE_SECRET_KEY` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` for email signup. Set a random independent `MODERATION_HMAC_SECRET` of at least 32 characters. Keep the database, worker, storage administration and auth administration endpoints off the public internet. If a reverse proxy replaces an incoming IP header with one verified client address, set `TRUSTED_IP_HEADER` to `x-real-ip`, `cf-connecting-ip` or `x-forwarded-for` as appropriate. Otherwise leave it unset.
5. **Web and worker.** Install dependencies, run migrations, build with `npm run build`, and supervise `npm run start` and `npm run worker` separately. The web server binds to `127.0.0.1:3100`. Put a TLS proxy in front, enforce request and spending limits and monitor worker failures. The worker needs FFmpeg, database and storage access. Use `WORKER_CONCURRENCY` and `DATABASE_POOL_MAX` to fit the service limits.
6. **Registration.** Email signup starts closed outside local preview. Check `npm run registration -- status`. After verifying mail, Turnstile, payment, retention and moderation settings, run `npm run registration -- open`. Run `npm run registration -- close` to pause email signup. Manage OAuth registration separately at the identity provider.

### Payments and credits

Review [plans](src/server/contexts/billing/domain/models/plan-catalog.ts), [packs](src/server/contexts/billing/domain/models/credit-packs.ts) and [credit pricing](src/server/contexts/billing/domain/models/pricing.ts) before launch. The examples determine real checkout amounts when billing is enabled. Validate provider costs, taxes, receipts and refunds in a test deployment.

- **Stripe** uses `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` together. Use test credentials outside production and live credentials in production. Configure the customer portal and register `/api/v1/webhooks/stripe`. Preserve the signed request body. Checkout uses inline prices.
- Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created` and `charge.dispute.funds_withdrawn`. Verify retries, renewals, cancellations, credit reversals and duplicate delivery with your [Stripe webhook configuration](https://docs.stripe.com/webhooks).
- **RevenueCat** is optional. Replace the sample [subscription IDs](src/server/contexts/billing/domain/models/revenuecat-catalog.ts) and [consumable IDs](src/server/contexts/billing/domain/models/credit-packs.ts) with your own. Map your app user IDs to studio accounts. Configure `/api/v1/webhooks/revenuecat` with an authorization value matching `REVENUECAT_WEBHOOK_SECRET`. Sandbox events require explicit opt-in outside production.

### Media and consent

Users supply their own references and prompts. This release omits the original photo library, preset packs, content modules, private word lists and hosted legal pages. Provide your own policies and user-facing disclosures. Update the [consent roster and version](src/contracts/consent.ts) when changing data recipients. Keep signed URLs, prompts and media out of shared logs.

Uploaded and generated files expire after 365 days by default. Change the [retention period](src/config/media-retention.ts) before launch if you need a different lifetime. Changes apply to new files. Existing files retain the expiration dates recorded when they were saved. The worker handles expiry. Configure object storage and backup retention separately.

To attach your own content checks, set `PHOTTLY_MODERATION_URL` to an HTTPS endpoint and optionally `PHOTTLY_MODERATION_KEY` for bearer authentication. The [adapter](src/server/contexts/moderation/infrastructure/policy.ts) posts a text or image object where a mode requests a check. Image requests carry a signed URL or Base64 data with a content type. Return `{"allow":true}` or `{"allow":false}`. Configured checks fail closed on timeouts and invalid replies. Review each mode’s [definition](src/modes) for which inputs and outputs it checks. Provider safeguards still apply. Leave optional Discord and Expo integration credentials empty unless you operate those services.

## Verify changes

Run the following inside `apps/mosh`. Unit tests and the build work without a configured service stack.

```sh
npm run format:check
npm run check
npm run build
npm audit
```

For the service tests, start the local Compose stack and apply migrations. Integration tests reset **the dedicated test database**. Keep `TEST_DATABASE_URL` separate. Stop any running web server and worker before the browser test. It starts its own processes, creates an example account in local preview and uses simulated providers.

```sh
RUN_GOTRUE_INTEGRATION_TESTS=1 npm run test:integration
npx playwright install chromium
npm run test:e2e
```

After adding or removing a mode, run `npm run modes:sync`. Generate schema changes with `npm run db:generate -- --name change_name` and review the SQL before applying it.

[Back to Phottly](../../README.md) · [MIT license](../../LICENSE)
