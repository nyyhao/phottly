# Hosting Phottly

Use one long-running Node.js process or one container with a persistent, local filesystem. This page covers the default private studio with one password and one shared library. Give access only to people who can share both the library and the generation budget.

For separate accounts, managed generation, credit packs and Stripe subscriptions, follow the [SaaS guide](saas.md). The storage, upload and reverse proxy limits here also apply to that mode.

## Environment

Run `npm run setup` once to create `.env.local` or set the variables in your host’s secret manager. The [example environment](../.env.example) lists the studio settings. Restart after changing settings.

| Variable                 | Purpose                                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `PHOTTLY_MODE`           | Defaults to `studio`. Set `saas` only with the [account settings](saas.md).                                                              |
| `PHOTTLY_ORIGIN`         | Exact browser origin, including any nonstandard port. Use HTTPS for remote access. The default local address is `http://127.0.0.1:3000`. |
| `PHOTTLY_PASSWORD`       | A unique random password of 20 to 512 characters. Changing it invalidates existing sessions.                                             |
| `PHOTTLY_DATA_DIR`       | Directory for database and media. Defaults to `.phottly` under the working directory or `/data` in Docker.                               |
| Provider keys            | Optional. A server key is shared by the workspace. A tab key takes precedence for new work.                                              |
| `PHOTTLY_MODERATION_URL` | Optional HTTPS endpoint operated by the host. See the request format below.                                                              |
| `PHOTTLY_MODERATION_KEY` | Optional bearer credential for that endpoint.                                                                                            |

Keep secrets outside source control, build arguments, public directories, and browser-exposed environment variables. Protect the environment file and data directory with owner-only permissions. Use a provider spending limit and a separate, revocable key for the studio.

## Remote access

Keep the service on loopback behind a trusted reverse proxy or private network. Configure the proxy to terminate TLS, forward the original `Host` including its port, and preserve the browser’s `Origin` header. Restrict accepted hostnames to your studio domain. Bind the Docker port to `127.0.0.1` on the host as shown in the [README](../README.md).

- Set a request size limit of about 26 MiB for multipart overhead. Phottly enforces its own smaller file and batch limits.
- Forward byte ranges so video playback and seeking work. Allow time for uploads and result downloads.
- Disable caching for the document and `/api/`. Keep passwords, cookies, request bodies, and `X-Provider-Key` headers out of logs and tracing tools.
- Rate-limit sign-in and generation at the edge. For internet access, put an identity-aware gateway in front of the studio.
- A session lasts seven days. The lock action revokes the current session. Change the password and restart the service to invalidate every existing session.

## Storage and recovery

The studio keeps a SQLite database, its journal files, downloaded originals, and small image previews together. Allow write access for the server user. Keep this directory outside `public/`. The Docker process runs as the non-root `node` user and uses a named volume by default in the documented command.

To back up, stop the studio after current submissions finish and copy the entire data directory, including SQLite sidecar files. Encrypt and restrict access to backups. To restore, stop the studio, restore the directory with its permissions, change the studio password, and start again. Manage disk space and backup retention on the host.

- Uploads are limited to 10 MiB each, 24 MiB combined, and at most four photos. Use single-frame JPEG, PNG, or WebP with both sides at least 64 pixels and up to 40 megapixels. References are oriented, flattened onto white, and re-encoded as JPEGs with a maximum edge of 1,920 pixels.
- The library retains prompts, generation settings, job state, favorites, and results. Uploaded references are discarded after submission. To reuse settings with source photos, add the references again. **Edit**, **Remix**, and **Animate** can make a new reference directly from a saved result.
- Individual saved images are limited to 36 MiB and 70 megapixels. MP4 files are limited to 192 MiB. Inline provider responses also have a 48 MiB limit before base64 decoding.
- The server reserves each batch before dispatch. It accepts up to eight unfinished outputs at once. A repeated request with the same batch ID returns the existing jobs while they are retained.
- For queued providers, keep a browser tab open while work runs. The studio polls by task ID and copies finished results into the library. Reopen the studio to resume tracking. A job started with a tab key needs that key again after a reload. Provider links can expire while the studio is closed.
- The studio stops tracking submissions after 15 minutes and queued jobs after 24 hours. If a submission is interrupted before a task ID arrives, check the provider dashboard before submitting again. Phottly never automatically resubmits a generation.
- Deletion removes the local job and associated media. Provider copies and existing backups follow their own retention rules.

## Optional content check

The operator can provide an HTTPS service that accepts a JSON POST. It receives `settings`, including the user prompt and selected provider, and `images`, an array of sanitized JPEG data URLs. If configured, `PHOTTLY_MODERATION_KEY` is sent as a bearer token. Provider credentials are excluded.

The service must return a successful HTTP status and one of these JSON decisions.

```json
{ "allow": true }
```

```json
{ "allow": false }
```

A refusal stops the request. Timeouts, redirects, malformed responses, and service errors also stop the request before provider submission. The check has a 20-second deadline and a 4 KiB response limit. Leaving the URL blank skips this step. Each provider’s own policies continue to apply.
