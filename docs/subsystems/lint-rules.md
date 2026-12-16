---
type: Subsystem
title: Lint rules
description: How eslint.config.js and the local ESLint plugin in eslint-rules/ turn the AGENTS.md code conventions into lint errors, and how to add a rule.
resource: eslint.config.js
tags: [tooling, quality-gates, ci, lint]
---

# Lint rules

The code conventions in [`AGENTS.md`](../../AGENTS.md) are enforced by ESLint
wherever a rule can see them, so they fail in the editor, in pre-commit
(`lint-staged`) and in the **Lint** CI job (`pnpm lint`, zero warnings) rather
than relying on a reviewer to notice. Prose in `AGENTS.md` names the rule that
enforces each convention; the rule is the source of truth.

## Where the rules live

- **`eslint.config.js`** configures core ESLint, typescript-eslint and the
  installed plugins. Shared `no-restricted-syntax` selectors (no IIFEs, no
  `.then()`, no inline `import("…")` types, no `test()`, no
  `.toBeInTheDocument()`) are defined once and re-spread into the story,
  `eslint-rules/` and `*.test` blocks, because ESLint does not merge that rule's array across
  config objects. Default exports are blocked (`no-restricted-exports`) except
  in Next.js special files, `*-slice.ts` and the story `meta`; stories may not
  import Firebase, data services, hooks, stores or providers; `*.test.ts(x)`
  files are rejected in favor of `*.spec.ts(x)`.
- **`eslint-rules/`** is the `local` plugin: TypeScript rules that Node runs
  directly (type stripping, hence `allowImportingTsExtensions` in
  `tsconfig.json`), built with typescript-eslint's `RuleCreator`. Each rule has a
  `RuleTester` spec run by Vitest's `eslint-rules` project. See
  [its AGENTS.md](../../eslint-rules/AGENTS.md) for how to write and test one.

## Local rules

| Rule                                 | Enforces                                                         |
| ------------------------------------ | ---------------------------------------------------------------- |
| `local/alphabetical-members`         | String enums and `as const` object keys in alphabetical order    |
| `local/component-props-interface`    | Component props as a named interface, not inline or bare `Props` |
| `local/copy-file-exports`            | Copy files export `{SCOPE}_COPY` objects declared `as const`     |
| `local/no-capitalized-jsx-helper`    | A capitalized JSX function is a component, never called directly |
| `local/no-immediate-return`          | No variable assigned only to be returned on the next line        |
| `local/no-nullish-string-conversion` | No `String()` on a value that may be `null` / `undefined`        |
| `local/no-relative-imports`          | Imports inside `src/` go through the `@/` alias                  |
| `local/no-screaming-case-jsx`        | No SCREAMING_CASE names for components or JSX values             |
| `local/require-rtl-cleanup`          | Testing Library specs call `afterEach(cleanup)`                  |

## Adding a rule

Follow "Preventing Recurrence" in `AGENTS.md`: prefer a type change, then an
existing rule, then a local rule, and fall back to prose only for what needs
judgment. The PR that enables a rule fixes every existing violation.
