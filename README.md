# Renovate

Runs Renovate self-hosted on a schedule via a GitHub App, managing dependency updates across all repositories.

## Hourly trigger

GitHub's `schedule` events are unreliable, so a Cloudflare Worker (`trigger/`) dispatches
the workflow every hour on the full hour (UTC). It signs in as the Renovate GitHub App, so
there is no personal token to rotate. The GitHub cron stays as a fallback at :30 every 6 hours.

`.github/workflows/deploy-trigger.yaml` deploys the Worker on every push to `main` that touches
`trigger/`, and builds it without deploying on pull requests. Renovate keeps its dependencies
(`trigger/package.json`) up to date.

Setup (once):

1. Give the GitHub App the **Actions: Read and write** repository permission, then accept the
   new permission on its installation.
2. Add repository secrets `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers") and
   `CLOUDFLARE_ACCOUNT_ID`.
3. Run the "Deploy trigger Worker" workflow, or push a change under `trigger/`.

Check runs in the Worker's logs in the Cloudflare dashboard, or with `pnpm exec wrangler tail`
in `trigger/`.
