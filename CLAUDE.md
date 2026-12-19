# Umbraco Community CSP Manager

CSP management package for Umbraco CMS. Monorepo with 3 independently releasable NuGet packages.

## Project Structure

```
src/
├── Umbraco.Community.CSPManager/          # Main package (NuGet)
│   └── Client/                            # TypeScript/Lit frontend
├── Umbraco.Community.CSPManager.TestSite/ # Dev/testing site (port 44370): two sample sites, see its README
├── Umbraco.Community.CSPManager.DevSetup/ # Dev-only helpers shared by the test sites (never packed)
├── Umbraco.Community.CSPManager.Tests/    # Unit/integration tests
├── Umbraco.Community.CSPManager.Benchmarks/
├── Directory.Build.props                  # Shared NuGet metadata
├── Directory.Packages.props               # Central package versioning
└── uSync/                                 # uSync integration packages
    ├── Umbraco.Community.CSPManager.uSync/           # Base uSync serialization
    ├── Umbraco.Community.CSPManager.uSync.Complete/  # uSync Publisher push/pull
    ├── uSync.TestSite/                    # Test site A (port 44381)
    └── uSync.TestSiteB/                   # Test site B (port 44382)
```

## Tech Stack

- Backend: .NET 10, Umbraco 18+, NPoco ORM
- Frontend: Lit 3.x, Vite 8.x, Node 24+
- Testing: NUnit (backend), Playwright (frontend)
- API: OpenAPI code generation via @hey-api/openapi-ts

## Commands

- Build everything: `dotnet build src/Umbraco.Community.CSPManager.slnx`
- Backend tests (about 2 minutes): `dotnet test src/Umbraco.Community.CSPManager.Tests`
- Run the test site on https://localhost:44370 (admin@example.com / 1234567890):
  `ASPNETCORE_ENVIRONMENT=Development dotnet run --project src/Umbraco.Community.CSPManager.TestSite --launch-profile Umbraco.Web.UI`
- Running a test site rewrites files under its folder (uSync exports, `appsettings.json`, views).
  Don't commit them: `git checkout -- src/Umbraco.Community.CSPManager.TestSite` afterwards.
- One test site process at a time: stopping `dotnet run` can leave the site itself running, and two on
  the same SQLite file hang with "database table is locked". Check `pgrep -f CSPManager.TestSite` is
  empty before starting it again.
- A client change makes the next `dotnet run` rebuild the client and then fail on a missing hashed
  file ("No file exists for the asset"). Run it again, or run `npm run build` in `Client` first.
- Client and Playwright commands: see `src/Umbraco.Community.CSPManager/Client/CLAUDE.md`

## Releasing

All packages use major version aligned to Umbraco (e.g. Umbraco 18 → `18.x.x`).

Single entry point: **Actions → Release → Run workflow** (`release.yml`). Pick the
`package` (`all` / `csp-manager` / `usync` / `usync-complete`) and a `version`
(e.g. `18.0.0` or `18.0.0-beta-1`). Each package is packed, pushed to NuGet, and
gets its own tag + titled GitHub Release:

- CSP Manager → tag `csp-manager-<version>`, release "CSP Manager <version>"
- uSync → tag `usync-<version>`, release "uSync <version>"
- uSync Complete → tag `usync-complete-<version>`, release "uSync Complete <version>"

`all` packs in dependency order (main → uSync → uSync.Complete) against a local
NuGet feed, so a brand-new version resolves without waiting for nuget.org indexing.
Each package still releases independently — patch one without re-releasing the others
by selecting just that package.

**Versions are immutable — never re-release one.** NuGet rejects a duplicate version
and GitHub releases are immutable, so a published version can't be replaced; to ship a
change, bump the version (e.g. `18.0.0-beta-1` → `18.0.0-beta-2`). The publish job is
re-run-safe (NuGet push uses `--skip-duplicate`; the release step skips if the tag
already exists), so re-running after a *partial* failure completes the missing steps
without erroring — but it won't overwrite anything already published.

**Deployment environments:** the `workflow_dispatch` runs from `main`, so each
`nuget-*` environment's protection rules must allow the `main` branch (Settings →
Environments). The old tag-triggered flow only allowed `usync-*` tags, so this needs
adding once per environment.

`csp-manager.yml` / `usync.yml` now only run build + test on push/PR. They pack a
unique prerelease version `0.0.0-ci.<run_number>` and upload the `.nupkg`s as
artifacts (`nuget-packages` / `uSync Build Output`) so a build can be tested before
merge — the unique version stops NuGet serving a stale cached `0.0.0`:

```
gh run download <run-id> -n nuget-packages
dotnet nuget add source ./<downloaded-folder> -n pr-test
dotnet add package Umbraco.Community.CSPManager -v 0.0.0-ci.<run_number> --prerelease
```

**Required `build` check:** `main` requires a status check named `build`. Every PR
workflow is path-filtered, so each one names its job `build` and the filters are
kept collectively exhaustive: `csp-manager.yml` (main package, TestSite, DevSetup), `usync.yml` (uSync +
main package sources), `docs-build.yml` (`docs/**` + the docs workflows) and
`repo-hygiene.yml` (`.github/**`, `.claude/**`, root `*.md`, `.env.*` and dotfiles, runs actionlint). A PR
that matches none of them never reports `build` and sits pending forever, so when
adding a new top-level path, add it to one of those filters. `claude-code-review.yml`
skips bot, draft and fork PRs on purpose.

**Dependency range:** the supporting packages declare `[18.2.0, 19.0.0)` for their
internal CSP Manager dependencies, assembled in `src/Directory.Build.props` from
`CspManagerDependencyFloor` (`18.2.0`) and `CspManagerDependencyCeiling` (`19.0.0`).
Bump the floor when a supporting package starts using CSP Manager API that older
releases don't have (18.2.0 added node policies, which uSync uses). Stable releases
read the floor from that file; the release workflow overrides it to the exact version
for prerelease builds (e.g. `[18.2.0-beta-1, 19.0.0)`) — no manual csproj edits for
betas — and refuses a uSync prerelease of a version below the floor (e.g. `18.1.1-beta-1`). Floor/ceiling are separate (no commas) because .NET's `-p:` parser splits
property values on commas.

**NuGet trusted publishing:** each package's policy must reference workflow
`release.yml` (environments `nuget-csp` / `nuget-usync` / `nuget-usync-complete`
are unchanged).

## Cloud Sessions

`.claude/hooks/session-start.sh` (SessionStart hook, Claude Code cloud only) installs the
.NET 10 SDK from Ubuntu's apt feed (the dotnet.microsoft.com download hosts are blocked by
the default network policy), Node 24 via nvm, and restores NuGet + both clients. The
uSync.Complete client needs `pkgs.dev.azure.com` (the `@jumoo` npm registry) in the
environment's allowed domains; without it only that project fails to build.

The Node version lives in one place, `NODE_MAJOR` in the hook. The environment's Setup
script runs the same hook; there `CLAUDE_ENV_FILE` is unset, so the hook writes the Node PATH
to the top of `~/.bashrc` instead, replacing its own earlier lines (the top, because the image's
`~/.bashrc` returns early for non-interactive shells). Neither route reaches every tool shell,
so the hook also links `node`, `npm`, `npx` and `corepack` into `~/.local/bin`, which is ahead
of the image's Node 22 on `PATH`. Check with `node -v` (expect 24).

## Umbraco CLI

The `umbraco-cli` skill (`.claude/skills/umbraco-cli/`) drives `@umbraco-cms/mcp-dev` against
the three test sites via `--env .env.<site>` (`csp-manager`, `usync-a`, `usync-b`). Those
three files are committed on purpose so cloud sessions have them: they hold only dev
credentials for localhost test sites. Any other `.env*` stays gitignored. In Development,
each test site creates that API user on startup (`DevApiUserSeeder` in the DevSetup project,
configured by `TestSite:ApiUser` in `appsettings.Development.json`), so fresh clones work.

## Dependency Updates

Maximise compatibility: only bump a dependency when it brings a benefit (security fix,
bug fix or API we need). Versions in `src/Directory.Packages.props` and the clients'
`@umbraco-cms/backoffice` become the floor consumers must run, so a routine bump
(e.g. Umbraco `18.1.1` → `18.2.0`) needlessly raises the minimum. `.github/dependabot.yml`
therefore disables NuGet/npm version-update PRs (`open-pull-requests-limit: 0`);
Dependabot security updates still open PRs. GitHub Actions stay on, grouped monthly.

## Development Principles

- Security by Design: all code should enhance security, never compromise it
- Content-Like Management: CSP policies as easy to manage as Umbraco content
- Performance: minimal impact on request processing and page load times
- Extensibility: support custom integrations via notification system
