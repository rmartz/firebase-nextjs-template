import path from "node:path";

import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import storybook from "eslint-plugin-storybook";
import boundaries from "eslint-plugin-boundaries";

import { localPlugin } from "./eslint-rules/index.ts";

// Typed TypeScript sources: the app, this repo's own ESLint rules, and root
// config files.
const TYPED_FILES = ["eslint-rules/**/*.ts", "src/**/*.{ts,tsx}", "*.{ts,tsx}"];

// `no-restricted-syntax` selectors that statically enforce prose conventions
// from AGENTS.md. ESLint does not merge this rule's array across config
// objects (the last matching config wins), so the story, `eslint-rules/` and
// `*.test` blocks below re-include these general selectors alongside their own
// additions.
const noRestrictedSyntax = [
  {
    // "No function-style imports": `import("…")` in type position. (Dynamic
    // `await import("…")` for a value is not a TSImportType node.)
    selector: "TSImportType",
    message:
      'No function-style imports: use a module-level `import type { … } from "…"`, not `import("…")` in type position.',
  },
  {
    selector:
      "CallExpression[callee.type='FunctionExpression'], CallExpression[callee.type='ArrowFunctionExpression']",
    message:
      "No IIFEs: extract the logic into a named helper or compute it with a plain expression.",
  },
  {
    selector: "CallExpression[callee.property.name='then']",
    message: "Use async/await, not `.then()` chains.",
  },
  // Vitest conventions. Kept in the shared list so they also cover stories
  // (play functions) and test setup, not only `*.spec` files.
  {
    selector:
      "CallExpression[callee.name='test'], CallExpression[callee.object.name='test']",
    message: "Use `describe`/`it` from Vitest, not `test()`.",
  },
  {
    selector: "MemberExpression[property.name='toBeInTheDocument']",
    message:
      "Do not use `.toBeInTheDocument()` — use `.toBeDefined()` or check `.textContent`.",
  },
];

// Story files: "the only allowed default export is `export default meta`".
const storyNoRestrictedSyntax = [
  ...noRestrictedSyntax,
  {
    selector: "ExportDefaultDeclaration > :not(Identifier[name='meta'])",
    message: "A story file's only default export is `export default meta`.",
  },
];

export default tseslint.config(
  {
    ignores: [
      // node_modules is ignored by ESLint's flat-config defaults. The rest are
      // not — ESLint does not read .gitignore — so they stay listed here.
      "**/dist/**",
      "**/.next/**",
      "**/next-env.d.ts",
      ".storybook/**",
      ".claude/**",
      ".git-worktrees/**",
      "storybook-static/**",
      "vitest.config.mts",
      "src/components/ui/**",
    ],
  },
  js.configs.recommended,
  {
    files: TYPED_FILES,
    extends: [
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        project: ["./tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
    },
    // The recommended preset adds the React Compiler rules (purity, refs,
    // immutability, …) on top of the classic hooks rules.
    rules: {
      ...reactHooks.configs["recommended-latest"].rules,
      "react-hooks/exhaustive-deps": "error",
    },
  },
  // Statically enforce the AGENTS.md "Code Conventions" that were previously
  // only caught in review. See "Preventing Recurrence" in AGENTS.md before
  // adding prose for a pattern a rule could catch instead.
  {
    files: TYPED_FILES,
    rules: {
      // "No function-style imports": prefer module-level `import type`.
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "separate-type-imports" },
      ],
      "@typescript-eslint/no-import-type-side-effects": "error",
      "no-restricted-syntax": ["error", ...noRestrictedSyntax],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      // "Use named exports, not default exports": Next.js special files,
      // Redux slices and the story `meta` (blocks below) are the exceptions.
      "no-restricted-exports": [
        "error",
        {
          restrictDefaultExports: {
            defaultFrom: true,
            direct: true,
            named: true,
            namedFrom: true,
            namespaceFrom: true,
          },
        },
      ],
    },
  },
  {
    // Next.js requires a default export from its special files (routes,
    // metadata routes and generated images); Redux slice files keep their
    // reducer as the default export.
    files: [
      "src/app/**/{default,error,forbidden,global-error,global-not-found,layout,loading,not-found,page,template,unauthorized}.{ts,tsx}",
      "src/app/**/{manifest,robots,sitemap}.ts",
      "src/app/**/{apple-icon,icon,opengraph-image,twitter-image}.{ts,tsx}",
      "src/**/*-slice.ts",
      // Ambient module typings (`declare module "*.svg"`) default-export.
      "src/**/*.d.ts",
    ],
    rules: {
      "no-restricted-exports": "off",
    },
  },
  {
    // Stories render from mock fixtures alone: no Firebase, hooks, stores or
    // runtime providers (type imports are fine).
    files: ["src/**/*.stories.{ts,tsx}"],
    rules: {
      "no-restricted-exports": "off",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex:
                "^(firebase|firebase-admin|@tanstack/react-query|react-redux|next/navigation)(/.*)?$|^@/(auth|hooks|lib/firebase|services|store)(/.*)?$",
              allowTypeImports: true,
              message:
                "Stories use mock fixtures only: no Firebase, data services, hooks, stores, providers or router.",
            },
          ],
        },
      ],
      "no-restricted-syntax": ["error", ...storyNoRestrictedSyntax],
    },
  },
  {
    // eslint.config.js imports eslint-rules/ through Node's type stripping,
    // which rejects TypeScript syntax that emits code: lint would crash at
    // config load instead of reporting it.
    files: ["eslint-rules/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...noRestrictedSyntax,
        {
          selector:
            "TSEnumDeclaration, TSModuleDeclaration[declare!=true], TSParameterProperty",
          message:
            "eslint-rules/ runs under Node type stripping: no `enum`, `namespace` or parameter properties.",
        },
      ],
    },
  },
  // This repository's own rules (eslint-rules/, registered as `local/*`). Each
  // one turns a piece of recurring review feedback into a lint error.
  {
    files: TYPED_FILES,
    plugins: { local: localPlugin },
    rules: {
      "local/alphabetical-members": "error",
      "local/component-props-interface": "error",
      "local/no-capitalized-jsx-helper": "error",
      "local/no-immediate-return": "error",
      "local/no-nullish-string-conversion": "error",
      "local/no-screaming-case-jsx": "error",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { local: localPlugin },
    rules: {
      "local/no-relative-imports": [
        "error",
        { aliasRoot: path.join(import.meta.dirname, "src") },
      ],
    },
  },
  {
    files: ["src/**/copy.ts", "src/**/*.copy.ts"],
    plugins: { local: localPlugin },
    rules: {
      "local/copy-file-exports": "error",
    },
  },
  {
    files: ["src/**/*.spec.{ts,tsx}"],
    plugins: { local: localPlugin },
    rules: {
      "local/require-rtl-cleanup": "error",
    },
  },
  {
    // "Use the `.spec.ts` / `.spec.tsx` extension (not `.test.ts`)."
    files: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...noRestrictedSyntax,
        {
          selector: "Program",
          message: "Name test files `*.spec.ts(x)`, not `*.test.ts(x)`.",
        },
      ],
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [...tseslint.configs.recommended],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  // Root-level framework config files (Sentry, Next.js) use SDK types that don't
  // resolve cleanly under strictTypeChecked — relax unsafe-call/member rules
  {
    files: ["sentry.*.config.ts", "instrumentation.ts", "next.config.ts"],
    rules: {
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
    },
  },
  // Test files use Response.json() which inherently returns `any`; relax unsafe rules
  {
    files: ["src/**/*.spec.ts", "src/**/*.spec.tsx"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  // Storybook stories use loose patterns; skip strict type checking
  {
    files: ["src/**/*.stories.tsx"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
    },
  },
  ...storybook.configs["flat/recommended"],
  // Vertical boundaries (eslint-plugin-boundaries) — POC for the agent-legibility
  // epic (#161 / #169). A domain vertical exposes a public interface via its
  // index barrel; outside code must import through it, not deep-import the
  // vertical's internals. This keeps a vertical's coupling visible and refactors
  // local. Currently guards `src/auth`; add each new domain vertical to the
  // `vertical` element list as it appears. `code` is everything else under src/
  // (routes, shared/infra) and is left unrestricted for now — layering rules
  // (shared must not import app/verticals) are a follow-up once more verticals
  // exist to calibrate against.
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "import/resolver": { typescript: { alwaysTryTypes: true } },
      "boundaries/elements": [
        { type: "vertical", pattern: "src/auth", partialMatch: true },
        { type: "code", pattern: "src/*", partialMatch: true },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            // Anything may import shared "code" (routes, lib, hooks, store, …).
            {
              from: { element: { type: "*" } },
              allow: { to: { element: { type: "code" } } },
            },
            // A vertical may import its own internals and other verticals.
            {
              from: { element: { type: "vertical" } },
              allow: { to: { element: { type: "vertical" } } },
            },
            // Outside code may import a vertical ONLY through its index barrel.
            {
              from: { element: { type: "code" } },
              allow: {
                to: {
                  element: { type: "vertical", fileInternalPath: "index.ts" },
                },
              },
            },
          ],
        },
      ],
    },
  },
  // File-length hard cap (replaces the file-length.yml CI job +
  // scripts/check-file-length.sh). Enforced in-editor and via `pnpm lint` (the
  // Lint CI job). Source 400, tests 600 — 2x the recommended ~200/~300 split-at
  // targets in AGENTS.md. Counts every line (blank + comment).
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "max-lines": [
        "error",
        { max: 400, skipBlankLines: false, skipComments: false },
      ],
    },
  },
  // Test files (and shared fixtures under a `*-tests/` dir) get the higher cap.
  // Listed after the base block so it wins for these files (last match wins).
  {
    files: ["**/*.spec.{ts,tsx}", "**/*-tests/**/*.{ts,tsx}"],
    rules: {
      "max-lines": [
        "error",
        { max: 600, skipBlankLines: false, skipComments: false },
      ],
    },
  },
);
