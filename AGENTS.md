# Code Standards

## Package Manager

- Always use `pnpm`. Never `npm` or `yarn`.

## Dependencies

- **Pin full versions in `package.json`.** Every dependency specifier must name the
  full `[major].[minor].[patch]` version, even when it carries a range operator —
  e.g. `"prettier": "^3.8.4"`, never `"prettier": "^3"` or `"^3.8"`. A bare-major or
  major-only-minor range lets Dependabot satisfy a bump via the lockfile alone, with
  **no `package.json` diff**, so the update is invisible in review — exactly how a
  Prettier minor bump can reformat the codebase and surface only as an unexplained CI
  failure. Full pins force Dependabot to rewrite the specifier on every bump, keeping
  dependency updates explicit in the manifest. (`github:`, `workspace:`, `file:`, and
  `link:` specifiers are exempt — they carry no semver range.) Enforced by
  `@rmartz/repo-hygiene`'s `package-pins` check (`pnpm run hygiene` / the **Repo
  Hygiene** workflow).

- **Pin GitHub Actions to a commit SHA.** Every third-party action in
  `.github/workflows/*.yml` and `.github/actions/*/action.yml` must pin the full
  40-char commit SHA with the version in a trailing comment — e.g.
  `uses: actions/checkout@9c091bb… # v7.0.0`, never `@v7`. A mutable tag can be
  silently repointed at attacker-controlled code that CI would then run with the
  workflow token; a SHA is immutable. The `# <version>` comment is Dependabot's
  convention — it reads the version there and bumps the SHA and comment together.
  Local composite refs (`./.github/actions/*`) are in-repo and exempt. Enforced by
  `@rmartz/repo-hygiene`'s `action-pins` check (`pnpm run hygiene` / the **Repo
  Hygiene** workflow). See [the repo-hygiene subsystem](docs/subsystems/repo-hygiene.md).

## Common Commands

```bash
pnpm dev              # Start dev server
pnpm build            # Production build
pnpm lint             # Lint
pnpm format           # Format
pnpm test             # Run headless tests with Vitest (node / hooks / components)
pnpm test:storybook   # Run Storybook stories as browser tests (Chromium; needs `pnpm exec playwright install chromium`)
pnpm tsc              # Type check
pnpm storybook        # Start Storybook dev server (port 6006)
pnpm build-storybook  # Build static Storybook
pnpm run env:validate # Validate deployment config files against schema (also runs pre-commit)
pnpm run hygiene      # Run all @rmartz/repo-hygiene checks over tracked files
pnpm run hygiene:staged # Run the hygiene checks over staged content (pre-commit)
```

## Worktree Setup

After creating a git worktree (`git worktree add .git-worktrees/`), run `pnpm install --frozen-lockfile` inside it before invoking any build, test, or lint commands. pnpm's `node-modules` linker creates per-directory `node_modules` trees; a fresh worktree has none. The global store is already populated so this step only creates hardlinks — it takes a few seconds and requires no network access.

## Deployment Config

Public (non-secret) environment config lives in `deployment/{env}.yml` and is validated against `deployment/schema.yml`. Only `NEXT_PUBLIC_*` and explicitly allowlisted keys are permitted; patterns matching `*SECRET*`, `*_TOKEN*`, or `*PRIVATE_KEY*` are hard-denied.

- To update a public config value (YAML only): `scripts/update-config.sh --env=<env> KEY=value`
- Pushing config to Vercel, pulling local env vars, and rotating secrets are handled by the `envctl` CLI (in development).
- Deployment config is validated on every commit via `.husky/pre-commit`; also enforced in CI via `.github/workflows/config-validate.yml`

## Preventing Recurrence

Every piece of review feedback is two tasks: fix this instance, and stop the next one. The feedback may come from a person, the `/review` skill, a bot, or a CI failure. After the fix, climb this ladder and take the **highest rung that fits**. Settle on a lower rung only when every rung above it doesn't fit.

1. **Make it unrepresentable.** Change a type or API so the mistake doesn't compile. Examples: a union instead of a loose `string`, a required field, or one named module that owns the operation.
2. **Enable an existing lint rule.** Core ESLint, typescript-eslint or an installed plugin may already catch it. A `no-restricted-syntax` selector or a `no-restricted-imports` entry in `eslint.config.js` covers most "never do X (here)" feedback in a few lines.
3. **Write a custom ESLint rule** in `eslint-rules/` (see [its AGENTS.md](eslint-rules/AGENTS.md)). **Strongly favored** whenever the pattern shows in the syntax tree or the types but no existing rule fits. A rule is usually well under 100 lines plus a `RuleTester` spec. It runs in the editor, in pre-commit and in CI, and when the fix is mechanical it fixes the code too. Don't settle for prose because a rule looks like effort.
4. **Add another automated check**, for what ESLint can't see (file layout, config files, cross-file invariants): a test that pins the behavior, a `scripts/` check, or a `repo-hygiene` check.
5. **Write it down.** Add or sharpen a directive in this file only for what needs judgment, such as naming quality, when to split a component, or test design. Prose is the last resort, because it only works when someone notices, every time.

A one-off slip that no reasonable rule would catch needs only the fix. Say so; don't force a rule.

When you add a rule or check:

- **Give the rule its own PR** unless it is small and its fixes touch only files the reviewed PR already changes; don't let a review grow a feature PR. If it can't be done now, open a `Tech Debt` issue with the rule ready to enable. Don't fall back to prose.
- **Fix every existing violation in the PR that enables the rule**, using the rule's auto-fix where it has one, so `pnpm lint` stays at zero warnings.
- **Scope exceptions in config** (`files` / `ignores` in `eslint.config.js`), not with blanket disables. Give a single justified exception `// eslint-disable-next-line <rule> -- <reason>`.
- **Trim the prose the rule now enforces** in this file to a short pointer naming the rule: the rule is the source of truth.
- **Report the rung in your reply to the feedback**: the rule or check that now prevents it, or why none fits.

## TypeScript

- Strict mode throughout. No `any` types. No `@ts-ignore`.
- Do not use `null` unless required for API compatibility or when explicitly distinguishing `null` from `undefined`. Prefer `undefined` for absent/optional values throughout the codebase.
- Prefer explicit `interface` names scoped to their component (e.g., `interface UserProfileCardProps` not `interface Props`). For component props, `local/component-props-interface` blocks inline object types and a bare `Props`; scoping the name to the component is by convention.
- `String()` on a value that may be `null`/`undefined` is blocked (`local/no-nullish-string-conversion`): it would produce the text "null" or "undefined". Handle the missing case first.
- Use `async/await`, not `.then()` chains (enforced by eslint).

## File Organization

- **Source files**: Keep under ~200 lines (split at ~240). Large files should be split by logical concern. A **hard cap of 400 lines** is enforced by the eslint `max-lines` rule (`pnpm lint` / editor / the Lint CI job); the ~200/240 targets are what you aim for well under it, not the limit.
- **Test files**: Keep under ~300 lines (split at ~360), **hard cap 600** (also eslint `max-lines`). Use `.spec.ts` / `.spec.tsx` extension (not `.test.ts`; enforced by eslint). When splitting, organize into a `{module}-tests/` directory with domain-specific files.
- **Non-JS/TS files** (Markdown, scripts, config) are line-capped by `@rmartz/repo-hygiene`'s `file-caps` check (`pnpm run hygiene` / the **Repo Hygiene** workflow) — the eslint `max-lines` rule only covers `.ts`/`.tsx`. See [`.repo-hygiene.yml`](.repo-hygiene.yml) for the per-glob caps.
- **Components**: A component file contains its primary component and props interface. A sub-component may be co-located in the same file if it owns no hooks, state, effects, or context, and is used only by the parent component in that file — e.g., a context wrapper, structural template, or props alias. A sub-component must be in its own file when any of these are true: it owns hooks, state, effects, or context; it is referenced from multiple parents; or it is substantial enough to warrant its own stories or tests (e.g., list items, row components, panels, form sections). All component props must be defined as an explicitly named interface (e.g., `interface UserListProps`), never inline in the function signature (`local/component-props-interface`).
- **Type files**: Convert large type files into barrel-exported directories with one file per logical domain.
- Add a barrel `index.ts` when a component or module directory exposes a public API or already
  follows a barrel pattern; do not require one for every directory (e.g. ShadCN-generated
  `src/components/ui/` has no barrel by convention).
- Use named exports, not default exports (except for Next.js pages, Redux slices, and
  Storybook story files, where the only allowed default export is the required
  `export default meta`; stories and components must remain named exports). Enforced by
  eslint `no-restricted-exports`, scoped off for Next.js special files and `*-slice.ts`.

## Code Conventions

- **Favor type inference.** Explicit generic type arguments (for example, `someFn<Foo>(...)`) are a code smell when TypeScript can infer them.
- **No spurious variables** (`local/no-immediate-return`, auto-fixes). Do not assign a value to a variable only to immediately return it on the next line — return the expression directly instead.
- **No IIFEs** (enforced by eslint `no-restricted-syntax`). Extract the logic into a named helper or compute it with a plain expression.
- **No function-style imports** (enforced by eslint: `@typescript-eslint/consistent-type-imports` + `no-restricted-syntax`). Use a module-level `import type { … } from "…"`, not inline `import("…").Type`. Dynamic `await import("…")` for conditional loading (e.g., Sentry) is still fine.
- **No unnecessary helpers.** Do not extract logic into a helper function unless it separates significant logic or belongs in a different module. Three similar lines is better than a premature abstraction.
- **Enums, constant objects, and `as const` value arrays** should be kept in alphabetical order to minimize merge conflicts. String enums and `as const` object keys are enforced by `local/alphabetical-members`, offered as an editor suggestion rather than an auto-fix. Exempt: enums with any implicit, numeric or computed member (their order sets their values) and objects with a spread. Where order is meaningful at runtime, disable the rule on that line with a reason.
- **Inside `src/`, import through the `@/` alias, never a relative path** (`local/no-relative-imports`, auto-fixes). Stylesheets such as `./globals.css` are the exception. Code outside `src/` (`eslint-rules/`, `scripts/`) has no alias and keeps relative imports.
- **Value sets: default to a structural string union or `as const` array over an `enum`.** For a fixed set of named values, use a union (`type Status = "active" | "inactive"`); when the values are also needed at runtime (validation, iteration) use an `as const` array and derive the type (`const STATUSES = ["active", "inactive"] as const; type Status = (typeof STATUSES)[number]`). Both stay **structural**, so values that cross a serialization boundary — Firebase documents, API payloads, query params — assign without a cast, and they emit ~no runtime. Reserve an `enum` for **internal-only** state you iterate as a unit and never serialize raw: a string `enum` is **nominal** (it rejects the underlying literal, forcing a cast at every serialization boundary) and a plain `enum` ships a runtime object (`const enum` is unavailable under `isolatedModules`). The deciding question is the serialization boundary — does the value cross a wire/persistence boundary? → structural union / `as const`; an internal-only set you iterate? → an `enum` is fine. Export new unions / `as const` arrays from the module barrel (the directory-level `index.ts` when one exists or is required by the barrel rule above).

## Naming Conventions

- **Firebase schema conversions**: `{domain}ToFirebase()` / `firebaseTo{Domain}()`.
- **Redux slices**: File suffix `-slice.ts`.
- **Presentational views**: Components extracted for testability use the `{Component}View` suffix.

## User-Facing Text

- For any new or modified UI component, store user-facing strings in a co-located copy file
  (e.g., `ComponentName.copy.ts` or `copy.ts`) for internationalization (i18n) readiness.
  Do not introduce new hardcoded display strings inline in components you are actively changing.

  Existing hardcoded strings elsewhere in the codebase are technical debt to be migrated over
  time; this rule does not require unrelated cleanup.

- Copy files export a single `as const` object named `{SCOPE}_COPY` (e.g., `HOME_PAGE_COPY`, `USER_PROFILE_COPY`; enforced by `local/copy-file-exports`).

## Documentation

- Keep documentation in sync with the code — outdated docs are worse than no docs.
- Reference pages for scripts and subsystems live under `docs/`, structured to Google's
  Open Knowledge Format (OKF) — one markdown file per script or subsystem, each with YAML
  frontmatter. See [`docs/okf-format.md`](docs/okf-format.md) for the frontmatter shape and
  the content-page `type` vocabulary (`Script`, `Subsystem`), and [`docs/index.md`](docs/index.md)
  for the bundle index.
- When you add or non-trivially change a script under `scripts/` or a subsystem, add or update
  its `docs/` page in the same PR, including the OKF frontmatter (`type` is required; `title`,
  `description`, `resource`, and `tags` are recommended). Cross-link related pages with plain
  markdown links.
- Every directory under `docs/` carries an `index.md` (no frontmatter; the bundle-root
  `docs/index.md` may carry only `okf_version`). List every new content page in its directory's
  `index.md`, and link every sub-directory's `index.md` from its parent, so all pages stay
  reachable from `docs/index.md`.
- The OKF frontmatter of `docs/` content pages (`@rmartz/repo-hygiene`'s `okf`
  check) and the index-tree navigability convention above (its `okf-index` check)
  are both enforced in CI by the **Repo Hygiene** workflow (`pnpm run hygiene`
  locally) — see [the repo-hygiene subsystem](docs/subsystems/repo-hygiene.md).

## Agent Directive Files

- **All directives live in `AGENTS.md`.** `AGENTS.md` is the single source of truth for a
  directory's agent instructions; author and edit directives there, never in `CLAUDE.md`.
- **Every `AGENTS.md` has a companion `CLAUDE.md`** in the same directory, and every `CLAUDE.md`
  has a companion `AGENTS.md`. The two files are always paired.
- **Every `CLAUDE.md` is a bare wrapper** whose only content is the Claude Code import line
  `@AGENTS.md` — no directives, no other text, no symlinks. This feeds the `AGENTS.md` directives
  to Claude Code while keeping them authored once.
- The `AGENTS.md` / `CLAUDE.md` pairing and the bare-`@AGENTS.md` wrapper content are both
  enforced in CI by `@rmartz/repo-hygiene`'s `md-pairing` check (`pnpm run hygiene` / the
  **Repo Hygiene** workflow) — see [the repo-hygiene subsystem](docs/subsystems/repo-hygiene.md).

## Data Access & MCP Parity

These rules keep the MCP surface (once it exists) and the UI from drifting into separate
capability sets. They apply to all functionality that reads or writes user data, not just
MCP-specific work.

- **MCP ⊆ UI — no capability gaps.** Every action or read exposed through MCP must also be
  reachable through a UI-mediated path, even if that path is secondary to the primary
  workflow. MCP is never a _superset_ of the UI — an agent must not be able to do or see
  things a user cannot inspect, reproduce, or undo. When adding an MCP tool, the test is
  "what UI path exercises this same capability?"; if there is no answer, the tool does not
  ship until there is one.

- **Live delivery layers on a canonical static read — never the source of truth.** A live
  subscription — RTDB or Firestore `onSnapshot` — is a delivery optimization (push deltas);
  the authoritative read is a request/response static load path returning the same shape.
  That static path (a) backstops the subscription when it fails to establish or drops,
  (b) is what MCP reuses — MCP is pull/RPC, a tool call returns a result and holds no
  subscription — and (c) is the single canonical read model shared by UI fallback, MCP, and
  any future consumer. Every live hook (RTDB or Firestore) sits on top of a static loader
  and uses it for initial/fallback state; an MCP `get_*` tool is then that loader plus the
  auth wrapper, with no new read logic.

- **Anti-pattern: a live subscription as the _only_ way to read a piece of data.** If
  reading requires a live subscription (RTDB or Firestore `onSnapshot`), MCP cannot cleanly
  reach it and the UI has no fallback — exactly the split these rules prevent. Live
  subscriptions for real-time refresh are encouraged _as long as_ a static load path exists
  alongside them.

- **Exemption for derived/aggregate live values.** Parity is required at the level of the
  underlying data, not for every projection of it. A live value (RTDB or Firestore) that is
  a pure derivation or aggregate of data already reachable through an MCP-usable static path
  does **not** need its own dedicated static endpoint — e.g. a live unread-notifications
  count badge needs no standalone "get count" endpoint, because a "get notifications"
  endpoint already satisfies MCP's likely need and the count is derivable from it. Whether
  to add a static endpoint for such a derived value anyway (e.g. as a subscription-failure
  backstop for the badge) is judged on its own resilience/UX merits, not required on
  principle.

## React / Next.js Standards

### Framework

- Next.js with App Router (not Pages Router).
- UI components: ShadCN UI. Do not install other component libraries.
- Styling: Tailwind CSS (comes with ShadCN). No CSS modules or styled-components.

### Client Components

- `"use client"` directive required on all React client components (Next.js App Router).
- React hooks must be called unconditionally — hooks before any early returns.

### JSX

- A capitalized function that returns JSX is a component: render it as `<Name />`, never call it as `Name()` (that runs its hooks in the caller), and give it one props object (`local/no-capitalized-jsx-helper`). A render helper is camelCase (`renderRow`).
- Never name a component, helper or JSX value in SCREAMING_CASE (`local/no-screaming-case-jsx`).
- **No imperative logic inside JSX.** Imperative logic means anything that requires a statement rather than an expression: `const`/`let` declarations, `if`/`switch` blocks, loops, or any sequence of statements that produces a result through side effects. All such logic must live in the component body before the `return` statement, or be extracted into a child component. Expressions of any complexity are permitted directly in JSX — ternaries, logical operators (`&&`, `||`, `??`), method chains (`.map()`, `.filter()`, `.find()`), nested function calls, and template literals are all fine as long as they form a single expression with no intermediate bindings. Multi-statement callback functions passed as JSX props (e.g. `onChange={(e) => { setValue(e.target.value); setError(undefined); }}`) are permitted — the prohibition targets imperative logic in JSX structure, not callback bodies.

### Component Structure

- Components should have a single JSX return statement. Invalid states should be prevented by the type system or guarded against by the calling component. An early `return null` can be acceptable if the invalid state is infeasible for the parent component to detect, but the component itself should be returned as a single JSX block.

## Storybook

- Story files are co-located with their component: `ComponentName.stories.tsx`.
- When adding or modifying a UI component, add or update its Storybook story to cover key visual states.
- Stories should use mock data fixtures — never import from Firebase or depend on runtime providers (QueryClient, Redux store, Next.js router). Enforced by eslint `no-restricted-imports` in `*.stories.tsx` (type imports are allowed).
- Components that are too hook-dependent to render in isolation should use a presentational split: extract rendering into a `ComponentNameView` that accepts callbacks, and keep the original as a thin wrapper that wires up hooks.

## Component Tests

- Test files are co-located with their component: `ComponentName.spec.tsx`.
- When adding or modifying a UI component, add or update its test to verify rendering behavior and key prop-driven states.
- Use `@testing-library/react` with `vitest`. Always call `afterEach(cleanup)` (`local/require-rtl-cleanup`).
- Do not use `.toBeInTheDocument()` (enforced by eslint) — use `.toBeDefined()` or check `.textContent`.
- Assert against copy constants (e.g., `HOME_PAGE_COPY`) rather than hardcoded strings.
- Test presentational view components directly; avoid mocking hooks in tests where possible.

## Testing Conventions

- Use `describe`/`it` from Vitest, not `test` (enforced by eslint).
- Test fixture generators use `make{DomainName}()` (e.g., `makeUser()`, `makeSession()`).
- When splitting large test files, organize into `{module}-tests/` directories.

### Test Design

- **Control inputs and outputs.** Do not rely on a function's default return values as the assertion of a test unless the purpose of the test is specifically to verify those defaults. Use explicit, non-default values so a passing test proves the value was produced by logic, not inherited from an initializer.
- **One reason to fail per test.** Each test should assert a single logical outcome. Helper functions are fine, but if a test invokes two functions from the codebase it should be explicitly testing how those two interact. Incidental coverage of a second function is not a reason to combine assertions.
- **Keep tests simple.** A failing test should make it immediately obvious whether the failure is a bug or an intentional change in behavior. If understanding a failure requires reading more than one layer of test setup or multiple assertions, split the test.
- **Granularity scales with level of abstraction.** Low-level functions (pure utilities, serializers) warrant thorough edge-case coverage. High-level functions (service orchestration) should have smoke tests that verify they correctly apply the lower-level logic — not re-test every edge case that belongs in the lower-level tests.

## GitHub Issues

- When picking the next task from a milestone, use `gh issue list --milestone "<milestone title>" --state open`.

## Git Conventions

- Branch names: lowercase with hyphens, prefixed by type: `feature/`, `chore/`, `refactor/`, `docs/`, with issue number suffix (e.g., `feature/user-profile-42`).
- Commit messages: imperative verbs (Add, Implement, Fix, Update, Extract, Remove). No `feat:`/`fix:` prefixes.
- PR titles must follow Conventional Commits format: `<type>: description` or `<type>(<scope>): description`. Valid types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `style`, `perf`, `ci`, `build`, `revert`. A `!` suffix is allowed before the colon to denote breaking changes (e.g., `feat!: remove legacy auth`). This is enforced by CI.
- PR descriptions must use `Closes #123`, `Fixes #123`, or `Resolves #123` to trigger GitHub's automatic issue close on merge. Phrases like "Addresses #123" or "Related to #123" do NOT trigger auto-close.
