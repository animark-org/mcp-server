# Releasing @animark-org/mcp

Releases are published by `.github/workflows/release.yml` when a `v*` tag is pushed. It uses npm trusted publishing (GitHub OIDC): there is no `NPM_TOKEN`. The publish job runs in the GitHub Environment `release`, which needs a human approval.

Flow: tag pushed → job `verify` (tag matches `package.json`, typecheck, tests, build, `npm pack --dry-run`, `npm run check-catalog-live`) → **approval** → job `publish` (`npm publish --provenance`, then the GitHub Release).

## What the publish job checks

`setup-node` is configured as in npm's trusted-publishing example: `node-version: 24`, `registry-url: 'https://registry.npmjs.org'`, `package-manager-cache: false`. `registry-url` makes it write an `.npmrc` and export the placeholder `NODE_AUTH_TOKEN=XXXXX-XXXXX-XXXXX-XXXXX`; the real credential still comes from the OIDC exchange at publish time (`id-token: write`). Two steps guard this:

- Node must be 22.14 or newer and npm 11.5.1 or newer.
- No real token: the job fails if `NPM_TOKEN` is set, if `NODE_AUTH_TOKEN` holds anything but the placeholder, or if a workflow file references the `NPM_TOKEN` secret or sets `NODE_AUTH_TOKEN` from a secret.

`package.json` `repository.url` must be exactly `git+https://github.com/animark-org/mcp-server.git` (same case as the GitHub repository): npm checks it against the provenance when publishing.

## One-time setup

### 1. Trusted Publisher on npmjs.com

Package `@animark-org/mcp` → **Settings** → **Trusted Publisher** → **GitHub Actions**, and enter:

| Field | Value |
| --- | --- |
| Organization or user | `animark-org` |
| Repository | `mcp-server` |
| Workflow filename | `release.yml` (file name only, with the extension, no path) |
| Environment name | `release` |

Save. The values are case-sensitive and must match the repository exactly. Entering the environment name makes npm accept tokens from that environment only.

Then, under the package's **Publishing access**, choose "Require two-factor authentication and disallow tokens" so old tokens cannot publish either. After the first successful trusted release, delete any `NPM_TOKEN` repository secret and revoke that token on npmjs.com.

### 2. GitHub Environment `release`

Repository → **Settings** → **Environments** → **New environment** → name `release` (exactly).

1. **Required reviewers**: tick it and add yourself (and anyone else who may approve a release). If "Prevent self-review" is on and you are the only reviewer, nobody can approve: leave it off, or add a second reviewer.
2. **Deployment branches and tags**: choose "Selected branches and tags" → **Add deployment branch or tag rule** → type **Tag**, pattern `v*`.
3. Do not add secrets to this environment. Publishing needs none.

## Releasing 2.4.0

On `main`, after the 20b PR is merged, with `package.json` at `2.4.0` and `CHANGELOG.md` containing `## 2.4.0`:

```bash
git checkout main && git pull --ff-only
git status                      # must be clean
npm ci && npm run typecheck && npm run build && npm test && npm pack --dry-run
git tag -a v2.4.0 -m "v2.4.0"
git push origin v2.4.0
```

Then open the run under **Actions** → **Release**. When `verify` is green, the `publish` job waits: click **Review deployments**, tick `release`, **Approve and deploy**.

If `check-catalog-live` fails, the catalog is out of date with the live site: run `npm run sync-catalog` against a current animark-web checkout, commit, move the tag (`git tag -d v2.4.0; git push origin :refs/tags/v2.4.0`, then tag again), but only before anything was published.

## After publishing: checklist

- [ ] The run is green and the GitHub Release `v2.4.0` exists.
- [ ] `npm view @animark-org/mcp version` prints `2.4.0`; `npm view @animark-org/mcp license` prints `MIT`.
- [ ] The package page on npmjs.com shows version 2.4.0 and the MIT license, and a **Provenance** section ("Built and signed on GitHub Actions") linking to the commit, `release.yml` and the run.
- [ ] `npm audit signatures` in a scratch project that installed the package reports a verified registry signature and provenance attestation.
- [ ] The package page's files list contains `bin`, `dist`, `docs`, `skills`, `README.md`, `README.zh-CN.md`, `CHANGELOG.md`, `SECURITY.md`, `LICENSE` and nothing else (no `src/`).
- [ ] `npx @animark-org/mcp@2.4.0 --version` prints `2.4.0`.
- [ ] No `NPM_TOKEN` secret exists in the repository.
- [ ] Tell the owners of the `animark` facade repository to change the MCP version to 2.4.0, and of animark-web to document `style` (see `docs/followups-20b.md`).
