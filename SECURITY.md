# Security

Please use [GitHub private vulnerability reporting](https://github.com/nyyhao/phottly/security/advisories/new) for sensitive reports. Include the affected commit, the expected behavior, and a minimal reproduction with dummy data. Keep credentials, private prompts, media, and server logs out of public issues.

## Operating the studio

- The default studio is a single private workspace. All unlocked sessions can read and modify the same library and use server credentials for generation.
- Use a unique random password and HTTPS for remote access. Restrict access at the network boundary. Keep the development server on loopback.
- Protect the environment file and data volume. The library stores prompts and media on disk. Use encrypted storage and backups when needed.
- Review your chosen provider’s retention and usage terms before sharing photos. If a separate content check is enabled, its operator also receives the prompt and reference pictures.
- Keep the runtime and dependencies current. See the [hosting guide](docs/hosting.md) for request limits, backup handling, and session behavior.

## Operating SaaS

- Follow the [SaaS deployment checklist](docs/saas.md). Keep registration closed during setup. Use dedicated Stripe, mail and generation credentials and separate test and live storage.
- Protect administrator mailboxes with multi-factor authentication. Changing `PHOTTLY_SAAS_SECRET` and restarting invalidates account sessions and pending codes. Rotate it when changing administrator access.
- Keep email addresses, sign-in codes, webhook bodies and signatures, checkout links, cookies and admin reasons out of logs. Protect the database and backups as sensitive customer data. Restrict access to the machine and never serve the data directory as static files.
- Set network rate limits and provider spending caps. Monitor webhook failures, account activity, storage and generation spend.

If you suspect exposure, revoke affected credentials at their source, rotate the studio password or account secret, and restart the service. Review billing and data access with the provider.
