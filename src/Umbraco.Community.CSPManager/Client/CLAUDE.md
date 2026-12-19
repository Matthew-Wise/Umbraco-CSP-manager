# CSP Manager - Frontend Client

## Build Commands

- `npm run build:ts` - TypeScript checking only (fast, use during development)
- `npm run build` - Full build (TypeScript + Vite bundling)
- `npm run dev` - Dev server with hot reload
- `npm run generate-client` - Regenerate OpenAPI client from the backend OpenAPI document (test site
  running on 44370). `@hey-api/openapi-ts` 0.99 can't run on TypeScript 7: until it can, run
  `npm i --no-save typescript@5.9.3` first, then `npx prettier --write src/api` and `npm ci` after.

## Testing

- `npm test` - Run Playwright E2E tests
- `npm run test:ui` - Playwright UI mode for debugging
- `npm run test:headed` - See browser during tests
- Playwright needs the test site running on 44370 and a `.env` in this folder (gitignored) with
  `URL=https://localhost:44370`, `UMBRACO_USER_LOGIN=admin@example.com` and
  `UMBRACO_USER_PASSWORD=1234567890`. In a cloud session also set
  `NO_PROXY=localhost,127.0.0.1,events.localhost` and run `npx playwright test --trace off`.
- The specs use the test site's two sample sites (see the test site's `README.md`), which a fresh
  test site imports from uSync: Nordlys Coffee Roasters (`localhost:44370` en-US,
  `localhost:44370/da` da-DK) and Harbourside Live (`localhost:44370/events`,
  `events.localhost:44370`). Names, hostnames, paths and keys are in `tests/helpers/test-constants.ts`.
  The specs delete every node policy, including the sample sites' seeded ones. The specs can't
  import `src/paths.ts` (it needs the backoffice's modules), so they build workspace URLs themselves.
- `CspApiHelpers` sets up auth cookies and bearer placeholder headers in E2E specs
- Custom test ID attribute: `data-mark`

## Architecture

- Lit 3.x web components extending `UmbLitElement`
- Manifest-based extension registration (all manifests aggregated in `bundle.manifests.ts`)
- Observable state via `UmbObjectState` with `observe()` subscriptions
- Repository pattern: repositories handle API calls, contexts manage state
- Node policies share the `csp-policy` entity type and workspace with the global policies (`isGlobalPolicyId()` distinguishes them).
- The tree under Frontend mirrors the Content tree, pruned to branches with a policy: `Definitions/node-policies` gives each policy its content's sort order, icon and ancestors, and `tree/node-policy-tree.ts` (pure) builds the tree from that one list. A node's policy for all cultures is its item (`csp-policy`, unique = policy id); its culture policies come first among its children, then the content below it. Content items have their document type's icon; the policy kind (complete, inherit and add, switched off, this content only) is a flag shown as an entity sign (`entity-signs/manifest.ts`), and `csp-tree-item.element.ts` fades (`muted`) what has no effect. Content without one is a faded `csp-content-node` item (unique = content key) with no workspace (`no-link-tree-item.context.ts` gives it no path) and an Add Node Policy action that presets the content. Orphans go in a `csp-orphaned-policies` folder. A change can move items at any depth, so `reloadNodePoliciesInTree` reloads every item whose children were loaded, and the workspace expands the tree down to the open policy (`tree/reveal-in-tree.ts`). "Add Node Policy" (`modals/add-node-policy-modal`) picks any content node (`umb-input-document`; the sites are shortcuts), a culture and complete or inherit-and-add, then opens the unsaved draft `create/{contentKey}/{culture}/{inheritance}` (`invariant` for all cultures). The server builds the draft (`Definitions/draft`: a complete one is a copy of what the node gets today, an inherit-and-add one is empty) and refuses one that couldn't be saved. Policies are labelled with the node name and culture (`nodePolicyLabel`).
- An inherit-and-add (`Extend`) policy only has sources and its on/off switch: the views hide report-only, reporting and upgrade-insecure-requests, the repository doesn't send them (`withoutUnusedSettings`), and Evaluate checks the effective policy instead. The policy type can't be changed in the UI after creation: the two types hold different things.
- The Effective view (`workspace/views/effective`) shows what `Definitions/effective` returns for the node and a culture. It is only registered for node policies, through the condition `conditions/node-policy.condition.ts`. Views get the effective policy from the workspace context (`getEffective(culture)`), which keeps the answer until the policy is saved, and ask the context whether the policy `isExtending()`.
- The Sources view of an `Extend` policy lists what it inherits as locked rows: `Definitions/inherited` through the workspace context's `getInherited()`, asked again each time a policy is opened. `views/policy-origin.ts` renders "comes from" with its link for both this and the Effective view.
- Delete is a tree action (`entity-actions/delete-node-policy.action.ts`), not a workspace button. `conditions/node-policy-entity.condition.ts` keeps it off the two global policies. It dispatches `UmbEntityDeletedEvent`; the workspace context listens and moves to Frontend when the open policy is the deleted one.
- Languages come from the backoffice's `UMB_APP_LANGUAGE_CONTEXT` (already loaded), not from a request of our own.
- `uui-select` keeps the empty option value for its placeholder: give an option like "all cultures" a value of its own.
- Backoffice links and redirects come from `src/paths.ts` (`cspEditPolicyPath`, `cspCreateNodePolicyPath`), built on Umbraco's `UmbPathPattern`; the workspace routes use the same patterns. Never hand-write `section/csp-manager/...` URLs. `tests/dashboard.spec.ts` clicks the dashboard links to catch a broken route.
- `src/api/` is auto-generated from OpenAPI spec - do not edit manually. The API enums are string enums
  (`DisabledNodePolicyBehavior.NO_HEADER` is `'NoHeader'`): compare with the generated enum, not a number.

## Umbraco v18 Patterns

### Context Tokens - always use `UmbContextToken` with two parameters:

```typescript
new UmbContextToken<MyContext>('ContextAlias', 'unique.api.alias')
```

- Workspace contexts use `'UmbWorkspaceContext'` as the context alias
- Import `UmbContextToken` from `@umbraco-cms/backoffice/context-api`
- Import `UmbContextBase` from `@umbraco-cms/backoffice/class-api`
- Import `UmbRepositoryBase` from `@umbraco-cms/backoffice/repository`

### HTTP Client - must include credentials for cookie auth:

```typescript
credentials: 'include'  // Required for v18 authentication
```

## Key Files

- `src/constants.ts` - Package aliases, policy type UUIDs
- `src/workspace/context/workspace.context.ts` - Main workspace state and logic
- `vite.config.ts` - Build config, output to `wwwroot/App_Plugins/UmbracoCommunityCSPManager/`
