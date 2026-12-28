# @phottly/saas

Optional accounts, credit accounting, Stripe Checkout, subscriptions and administration for [Phottly](../../README.md). This npm workspace ships in the same repository under the [MIT license](../../LICENSE). Install from the repository root with `npm ci --ignore-scripts`. There is no separate package download.

Run `npm run setup:saas` from the root and follow the [operator guide](../../docs/saas.md) before opening registration. Leave `PHOTTLY_MODE` unset or set it to `studio` to keep the default shared workspace.

The studio imports pricing and shared types from [shared.ts](src/shared.ts). Everything else in this package runs on the server. Account data, generation reservations and the credit ledger share a single SQLite transaction boundary. [Routes](../../src/app/api/saas) enforce browser sessions or verify Stripe webhook signatures. The [dashboard and billing UI](../../src/components/saas) use the studio’s theme and controls.
