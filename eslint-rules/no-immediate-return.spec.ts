import { noImmediateReturn } from "./no-immediate-return.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("no-immediate-return", noImmediateReturn, {
  valid: [
    "function f() { return 1 + 2; }",
    "function f() { const x = 1; console.log(x); return x; }",
    "function f() { const x: number = 1; return x; }",
    "function f() { const x = 1; return x + 1; }",
    "function f() { const x = 1, y = 2; return x; }",
    "function f() { const x = () => x; return x; }",
    "function f() { const { a } = { a: 1 }; return a; }",
  ],
  invalid: [
    {
      code: "function f() { const total = 1 + 2; return total; }",
      errors: [{ messageId: "immediate", data: { name: "total" } }],
      output: "function f() { return 1 + 2; }",
    },
    {
      code: "function f(n: number) { switch (n) { case 1: { const x = n * 2; return x; } } return 0; }",
      errors: [{ messageId: "immediate" }],
      output:
        "function f(n: number) { switch (n) { case 1: { return n * 2; } } return 0; }",
    },
    {
      // A `let` widens literal types: reported, not fixed.
      code: 'function f() { let mode = "a"; return mode; }',
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      // The variable names the function: reported, not fixed.
      code: "function f() { const Wrapped = () => 1; return Wrapped; }",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      // An object literal nested in an array is not fixed either.
      code: "interface Item { a: number } function f(): Item[] { const list = [{ a: 1, extra: 2 }]; return list; }",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      code: "interface Item { a: number } function f(c: boolean): Item { const x = c ? { a: 1, extra: 2 } : { a: 2 }; return x; }",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      // An object literal inside a nested function does not block the fix.
      code: "function f() { const g = [1].map((n) => ({ n })); return g; }",
      errors: [{ messageId: "immediate" }],
      output: "function f() { return [1].map((n) => ({ n })); }",
    },
    {
      // Returned directly, an object literal would face excess-property
      // checks against the return type: reported, not fixed.
      code: "interface Foo { a: number } function f(): Foo {\n  const x = { a: 1, extra: 2 };\n  return x;\n}",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      // A comment outside the expression would be lost: reported, not fixed.
      code: "function f() {\n  // the sum\n  const x = 1 + 2;\n  // done\n  return x;\n}",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
  ],
});
