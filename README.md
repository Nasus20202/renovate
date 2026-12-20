# Renovate

Runs Renovate self-hosted on a schedule via a GitHub App, managing dependency updates across all repositories.

## Presets

| Preset | Use in `extends` | For |
|---|---|---|
| `default.json` | `github>Nasus20202/renovate` | All repositories |
| `argocd.json` | `github>Nasus20202/renovate:argocd` | Argo CD GitOps repositories; includes the default preset and adds managers for Kubernetes, Argo CD, Helm values and CloudNativePG images |

### CloudNativePG images

CNPG `imageName` tags like `19.0-standard-trixie` are tracked as two dependencies: the PostgreSQL version and the Debian release. Debian releases are ordered by Renovate's [Debian versioning](https://docs.renovatebot.com/modules/versioning/debian/), so no codenames are listed here.

A new Debian release is proposed once Debian marks it stable, and is never automerged. Before merging, check that CNPG publishes the new tag and whether any database needs a reindex. The PR removes the digest, and the next Renovate run pins it again.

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
