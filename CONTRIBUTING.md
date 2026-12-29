# Contributing to Phottly

Use Node.js 24 LTS. Install dependencies with `npm ci --ignore-scripts`. The development server starts on [127.0.0.1:3000](http://127.0.0.1:3000) with `npm run dev`.

## Work on the full Mosh app

The root commands cover the lightweight studio and optional SaaS package. The [full Mosh app](apps/mosh) has an independent lockfile, TypeScript configuration, and test suite. For changes there, run `npm ci --ignore-scripts`, `npm run format:check`, `npm run check` and `npm run build` from `apps/mosh`. For auth, worker, storage, billing or interface changes, also run the [service and browser tests](apps/mosh#verify-changes).

The embedded [Mosh components](apps/mosh/src/components/mosh) also ship in [Mosh UI](https://github.com/nyyhao/mosh-ui). Keep component behavior, examples and tests consistent when updating both copies.

## Check a lightweight studio change

```sh
npm run format
npm run check
npm run build
```

`npm run check` runs ESLint, TypeScript, and Vitest. The tests use temporary SQLite databases, synthetic pictures, and simulated provider responses. They require no API keys.

For browser tests, install FFmpeg with VP9 support and run the following after building.

```sh
npx playwright install chromium
npm run test:e2e
```

Browser tests start production servers on loopback ports 33197 (studio) and 33198 (SaaS). Each uses temporary storage and a test transport that rejects unexpected upstream calls. To use a local Chromium executable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Work on SaaS

The [workspace package](packages/saas) contains the account, ledger, Stripe and admin logic. Run `npm test -- tests/saas.test.ts tests/stripe.test.ts tests/setup.test.ts` for a focused check. Tests locally sign webhook bodies with the Stripe SDK and simulate API responses. Keep test transports under `tests/`. Verify both modes when changing an API, library operation, environment setting or customer interface. Update the [operator guide](docs/saas.md) alongside any pricing or webhook change.

## Add a model

1. Confirm the current official request and response schemas for both text and reference-image inputs. Check the maximum prompt length, image count, supported ratios, resolutions, and video durations.
2. Update [the catalog](src/lib/catalog.ts) and map both paths in [the provider adapters](src/server/providers). Keep credentials and remote task URLs on the server. Use the existing media download path.
3. Add transport tests for each new request shape, pending and completed states, and malformed responses. Verify the controls for all applicable modes, including the mobile layout.
4. Update [the provider guide](docs/providers.md). Document any account requirements and limitations.

Keep changes focused. Use synthetic fixtures, remove credentials and personal information from screenshots, and avoid attaching provider responses or real library files to issues. Report sensitive problems through the [security process](SECURITY.md).
