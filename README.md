# Phottly

We’ve just open-sourced Phottly, one of our older projects and a battle-tested web and iOS app, under the [MIT license](LICENSE). This repository contains the web studios, backend, and original [Mosh UI](https://github.com/nyyhao/mosh-ui) library. The native iOS client is outside this release.

![The original Mosh studio with the pink and black interface and an illustrated photoshoot](docs/full-studio.webp)

## Choose a studio

| Start here                             | What you get                                                                                                                           | Setup                                                                                                                    |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| [Full Mosh SaaS](apps/mosh)            | Original studio, reusable subjects, batch generation, visual workflows, accounts, Stripe, credits, admin tools, and background workers | [Local preview](apps/mosh#run-a-local-preview) with PostgreSQL, GoTrue, and S3-compatible storage. No API keys required. |
| [Personal studio](#run-locally)        | A lightweight workspace with all six creation modes, a private library, and three themes                                               | Run the project at the repository root with Node.js. Bring a provider key for generation.                                |
| [Optional SaaS package](packages/saas) | Add passwordless accounts, subscriptions, credit packs, and an admin dashboard to the lightweight studio                               | [Enable SaaS](#optional-paid-saas) at the root. Uses SQLite and Stripe.                                                  |

The full app has its own dependencies, environment, database, and [deployment guide](apps/mosh#host-the-full-app). The root commands below run the lightweight studio.

### Inside the full app

Start with a prompt, bring a reference into a photoshoot, or connect tools on a [workflow canvas](docs/workflow.webp). See all six modes on [desktop](docs/full-modes.webp) or [mobile](docs/full-mobile.webp), or open the [studio home screen](docs/full-home.webp). These previews use a test account and synthetic artwork.

The original pink-and-black component library lives in [apps/mosh/src/components/mosh](apps/mosh/src/components/mosh). Explore its 58 component pages, interactive examples, and installation guide in the standalone [Mosh UI repo](https://github.com/nyyhao/mosh-ui).

## Lightweight studio

A self-hosted AI photo and video studio. Choose a provider, write a prompt or bring a photo, then edit, remix, or animate the result in the same workspace.

![Phottly Studio with the six creation modes, prompt editor, model selector and canvas](docs/studio.webp)

Phottly has a private library, [three themes](#themes), keyboard shortcuts, and a mobile layout. It works with **WaveSpeed, fal, Kie.ai, Replicate, PoYo, OpenAI, Google AI, Ideogram, Black Forest Labs, Runway, and xAI**. Bring one API key to get started. The studio is MIT licensed. Providers bill generation separately.

Run a personal studio by default, or [enable paid SaaS](#optional-paid-saas) for individual accounts, subscriptions and credit packs.

## Run locally

Use Node.js 24 LTS and npm.

```sh
git clone https://github.com/nyyhao/phottly.git
cd phottly
npm ci --ignore-scripts
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Development binds to loopback. Keep the development server on your own machine.

1. Open **Connections** and add a provider key for this tab.
2. Select a mode. Open **Model** to browse the provider’s models or search across providers.
3. Enter a prompt, upload a photo if needed, and select **Generate**. You can also press `⌘ Enter` or `Ctrl Enter`.
4. Open **Library** to search, favorite, download, or delete results. Select a photo to edit, remix, or animate it.

## Modes

| Mode       | What it does                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------- |
| Free mode  | Generate from a blank prompt with optional photo references. Provider charges still apply.    |
| Selfies    | Make a self-portrait from your photo and optional direction.                                  |
| Photoshoot | Generate two to four separate views of one subject. Each view is a separate provider request. |
| Video      | Turn a prompt or a first frame plus motion instructions into a clip.                          |
| Edit       | Describe a specific change to one image.                                                      |
| Remix      | Reinterpret one image with subtle, balanced, or bold variation.                               |

You can drag, paste, or upload JPEG, PNG, and WebP files. The studio validates and re-encodes references before sending them. Models differ in supported sizes, durations, and reference counts. See the [provider guide and model list](docs/providers.md).

## Themes

Choose **Light**, **Dark**, or **Mosh**, Phottly’s original pink-and-black design. Select the pink heart in the toolbar to try Mosh. On a phone, open **Studio options (⋯) → Theme → Mosh**. The theme switch is also available on the lock screen.

Switching themes keeps your prompt and reference images in place. Your browser remembers the choice and shares it across open Phottly tabs.

![Phottly in Mosh with the barbed heart wordmark, pink controls and black canvas](docs/mosh.webp)

## Optional paid SaaS

The [SaaS package](packages/saas) is included under the same MIT license. It stays off until you enable it. Run `npm run setup:saas` and follow the [operator guide](docs/saas.md) to use it on your own server. Registration starts closed.

- Customers sign in by email, keep separate libraries and see the total credit cost before generating.
- Sell one-time packs and monthly plans through Stripe Checkout. Customers can review credit history and manage their subscriptions.
- Admins can track usage and payments, adjust credits with a recorded reason, and suspend or restore access.

![Phottly admin dashboard with a seven-day usage chart, plan totals and searchable accounts](docs/admin.webp)

_Example accounts and activity from a test studio. [See the customer billing screen in Mosh](docs/billing.webp)._

## Run a private studio in production

The default studio uses **one trusted workspace** on a persistent server. Everyone with the studio password can view the same library and spend against configured server keys. Keep the studio private.

```sh
npm run setup
npm run build
npm start
```

The setup command creates `.env.local` with a random password and the origin `http://127.0.0.1:3000`. It preserves any existing file. Open it privately to get your password. For remote use, set `PHOTTLY_ORIGIN` to the browser’s exact HTTPS origin before starting the server. Production stays locked without a configured origin and password.

### Docker

Use the same `.env.local` file. The build context excludes local settings and library data.

```sh
docker build -t phottly .
docker run --name phottly --restart unless-stopped \
  --env-file .env.local -p 127.0.0.1:3000:3000 \
  -v phottly-data:/data phottly
```

See [hosting and backups](docs/hosting.md) for reverse proxy settings, limits, and the optional content check.

## Privacy and cost

- In the default studio, tab keys stay in browser memory until a reload or lock. SaaS uses server keys only. Requests go through your server to the provider you select. Use an instance you trust.
- The server saves prompts, settings, and completed media in its library. Uploaded references are processed in memory. Providers have their own retention policies.
- A configured content check receives your inputs before generation. The studio shows a notice when this is enabled.
- A batch of four images can incur four charges. In the default studio, keep a tab open to collect expiring results. Deleting a pending item stops tracking and may still leave a billed provider job. In SaaS, the server tracks queued jobs and returns credits for failed outputs.

## Contributing

See [development and tests](CONTRIBUTING.md) and [security reporting](SECURITY.md). Phottly is available under the [MIT License](LICENSE).
