// Dispatches the Renovate workflow on a reliable schedule, because GitHub Actions
// `schedule` events are often delayed or dropped. Authenticates as the Renovate
// GitHub App, so there is no personal token to rotate.
import githubAppJwt from 'universal-github-app-jwt';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
}

async function github<T>(
  path: string,
  token: string,
  { method = 'GET', body }: RequestOptions = {},
): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'renovate-trigger',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body === undefined ? null : JSON.stringify(body),
  });
  if (!res.ok) {
    // Throwing marks the invocation as failed in the Cloudflare dashboard.
    throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export default {
  async scheduled(_controller, env) {
    const repo = env.REPO.split('/')[1];
    if (!repo) throw new Error(`REPO must be "owner/name", got "${env.REPO}"`);

    const { token: jwt } = await githubAppJwt({
      id: env.APP_CLIENT_ID,
      privateKey: env.APP_PRIVATE_KEY,
    });

    const installation = await github<{ id: number }>(`/repos/${env.REPO}/installation`, jwt);
    // Scoped down to dispatching workflows in this one repository.
    const { token } = await github<{ token: string }>(
      `/app/installations/${installation.id}/access_tokens`,
      jwt,
      {
        method: 'POST',
        body: { repositories: [repo], permissions: { actions: 'write' } },
      },
    );

    try {
      await github(`/repos/${env.REPO}/actions/workflows/${env.WORKFLOW}/dispatches`, token, {
        method: 'POST',
        body: { ref: env.REF },
      });
      console.log(`Dispatched ${env.WORKFLOW} on ${env.REPO}@${env.REF}`);
    } finally {
      // Installation tokens live for an hour; revoke this one as soon as it has been used. A failed
      // revoke only logs, so it neither hides a dispatch error nor fails a dispatch that worked.
      await github('/installation/token', token, { method: 'DELETE' }).catch((error: unknown) =>
        console.warn('Could not revoke the installation token:', error),
      );
    }
  },
} satisfies ExportedHandler<Env>;
