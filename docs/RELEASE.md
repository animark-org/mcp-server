# Releasing @animark-org/mcp

Releases are published by `.github/workflows/release.yml` when a `v*` tag is pushed. It uses npm trusted publishing (GitHub OIDC): there is no `NPM_TOKEN`. The publish job runs in the GitHub Environment `release`, which needs a human approval.

Flow: tag pushed → job `verify` (tag matches `package.json`, typecheck, tests, build, `npm pack --dry-run`, `npm run check-catalog-live`) → **approval** → job `publish` (`npm publish --provenance`, then the GitHub Release).

## What the publish job checks

The publish job uses Node 24 (22.14 or newer is required) and npm 11.5.1 or newer, and both are checked in the job. `setup-node` is given `registry-url: 'https://registry.npmjs.org'` (npm needs it for the OIDC exchange) and `package-manager-cache: false`. `setup-node` then exports a placeholder `NODE_AUTH_TOKEN`; that is allowed. The job fails if a real `NODE_AUTH_TOKEN` or `NPM_TOKEN` is present, or if the workflow references the `NPM_TOKEN` secret. The job needs `id-token: write` (OIDC) and `contents: write` (the GitHub Release step).

`package.json` `repository.url` must be `git+https://github.com/animark-org/mcp-server.git` (same case as the repository) or provenance and trusted publishing are rejected.

## One-time setup

### 1. Trusted Publisher on npmjs.com

Package `@animark-org/mcp` → **Settings** → **Trusted Publisher** → **GitHub Actions**, and enter:

| Field | Value |
| --- | --- |
| Organization or user | `animark-org` |
| Repository | `mcp-server` |
| Workflow filename | `release.yml` (file name only, with the extension, no path) |
| Environment name | `release` |

In the same form, tick **npm publish** as the permitted action (a Trusted Publisher without it cannot publish).

Save. The values are case-sensitive and must match the repository exactly. Entering the environment name makes npm accept tokens from that environment only.

Then, under the package's **Publishing access**, choose "Require two-factor authentication and disallow tokens" so old tokens cannot publish either. After the first successful trusted release, delete any `NPM_TOKEN` repository secret and revoke that token on npmjs.com.

### 2. GitHub Environment `release`

Repository → **Settings** → **Environments** → **New environment** → name `release` (exactly).

1. **Required reviewers**: tick it and add yourself (and anyone else who may approve a release). If "Prevent self-review" is on and you are the only reviewer, nobody can approve: leave it off, or add a second reviewer.
2. **Deployment branches and tags**: choose "Selected branches and tags" → **Add deployment branch or tag rule** → type **Tag** (not Branch), pattern `v*`. If the rule does not allow the tag, the publish job fails before any step starts, with the annotation "Tag \"v2.4.0\" is not allowed to deploy to release due to environment protection rules".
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
