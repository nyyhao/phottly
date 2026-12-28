# Phottly

A self-hosted AI photo and video studio. Choose a provider, write a prompt or bring a photo, then edit, remix, or animate the result in the same workspace.

![Phottly Studio with the six creation modes, prompt editor, model selector and canvas](docs/studio.webp)

Phottly has a private library, [three themes](#themes), keyboard shortcuts, and a mobile layout. It works with **WaveSpeed, fal, Kie.ai, Replicate, PoYo, OpenAI, Google AI, Ideogram, Black Forest Labs, Runway, and xAI**. Bring one API key to get started. The studio is MIT licensed. Providers bill generation separately.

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

## Run in production

Phottly is designed for **one trusted workspace** on a persistent server. Everyone with the studio password can view the same library and spend against configured server keys. Keep the studio private.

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

- Tab keys stay in browser memory until a reload or lock. Requests go through your server to the provider you select. Use an instance you trust.
- The server saves prompts, settings, and completed media in its library. Uploaded references are processed in memory. Providers have their own retention policies.
- A configured content check receives your inputs before generation. The studio shows a notice when this is enabled.
- A batch of four images can incur four charges. Deleting a pending item stops local tracking and may still leave a billed provider job. Keep the studio open while work is pending so it can collect expiring results.

## Contributing

See [development and tests](CONTRIBUTING.md) and [security reporting](SECURITY.md). Phottly is available under the [MIT License](LICENSE).
