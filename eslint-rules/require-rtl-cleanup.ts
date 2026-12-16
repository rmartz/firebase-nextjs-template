import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

const RENDERERS = new Set(["render", "renderHook"]);

function isCall(node: TSESTree.Node, name: string): boolean {
  return (
    node.type === AST_NODE_TYPES.CallExpression &&
    node.callee.type === AST_NODE_TYPES.Identifier &&
    node.callee.name === name
  );
}

/**
 * Vitest does not unmount Testing Library renders between tests on its own
 * (globals are off), so leftover DOM leaks into the next test. A test file
 * that imports `render`/`renderHook` must run `cleanup` in an `afterEach`.
 */
export const requireRtlCleanup = createRule({
  name: "require-rtl-cleanup",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `afterEach(cleanup)` in test files that render with Testing Library.",
    },
    messages: {
      missing:
        "This file renders with Testing Library but never runs `cleanup`. Add `afterEach(cleanup)`.",
    },
    schema: [],
  },
  create(context) {
    let renderImport: TSESTree.ImportDeclaration | undefined;
    // How this file refers to Testing Library's `cleanup`: its local import
    // name (renamed or not), or `<namespace>.cleanup`.
    let cleanupName: string | undefined;
    let namespaceName: string | undefined;
    let cleansUp = false;

    function isCleanup(node: TSESTree.Node | undefined): boolean {
      if (node?.type === AST_NODE_TYPES.Identifier)
        return cleanupName !== undefined && node.name === cleanupName;
      return (
        node?.type === AST_NODE_TYPES.MemberExpression &&
        namespaceName !== undefined &&
        node.object.type === AST_NODE_TYPES.Identifier &&
        node.object.name === namespaceName &&
        node.property.type === AST_NODE_TYPES.Identifier &&
        node.property.name === "cleanup"
      );
    }

    return {
      CallExpression(node) {
        if (isCall(node, "afterEach") && isCleanup(node.arguments[0]))
          cleansUp = true;
        if (
          isCleanup(node.callee) &&
          context.sourceCode
            .getAncestors(node)
            .some((ancestor) => isCall(ancestor, "afterEach"))
        )
          cleansUp = true;
      },
      ImportDeclaration(node) {
        if (node.source.value !== "@testing-library/react") return;
        for (const specifier of node.specifiers) {
          if (specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier) {
            namespaceName = specifier.local.name;
            renderImport = node;
          }
          if (
            specifier.type !== AST_NODE_TYPES.ImportSpecifier ||
            specifier.imported.type !== AST_NODE_TYPES.Identifier
          )
            continue;
          if (specifier.imported.name === "cleanup")
            cleanupName = specifier.local.name;
          if (RENDERERS.has(specifier.imported.name)) renderImport = node;
        }
      },
      "Program:exit"() {
        if (renderImport && !cleansUp)
          context.report({ node: renderImport, messageId: "missing" });
      },
    };
  },
});
