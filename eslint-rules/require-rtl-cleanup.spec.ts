import { requireRtlCleanup } from "./require-rtl-cleanup.ts";
import { ruleTester } from "./rule-tester.ts";

const imports =
  'import { cleanup, render } from "@testing-library/react"; import { afterEach } from "vitest";';

ruleTester.run("require-rtl-cleanup", requireRtlCleanup, {
  valid: [
    `${imports} afterEach(cleanup);`,
    `${imports} afterEach(() => { cleanup(); });`,
    `${imports} afterEach(() => cleanup());`,
    `${imports} describe("x", () => { afterEach(() => { cleanup(); }); });`,
    'import { cleanup as rtlCleanup, render } from "@testing-library/react"; import { afterEach } from "vitest"; afterEach(rtlCleanup);',
    'import { screen } from "@testing-library/react";',
    'import * as RTL from "@testing-library/react"; import { afterEach } from "vitest"; afterEach(RTL.cleanup);',
    'import * as RTL from "@testing-library/react"; import { afterEach } from "vitest"; afterEach(() => { RTL.cleanup(); });',
    'import { render } from "./render";',
  ],
  invalid: [
    {
      // A local `cleanup` that is not Testing Library's does not count.
      code: 'import { render } from "@testing-library/react"; import { afterEach } from "vitest"; function cleanup() {} afterEach(cleanup);',
      errors: [{ messageId: "missing" }],
    },
    {
      code: 'import * as RTL from "@testing-library/react"; RTL.render(null);',
      errors: [{ messageId: "missing" }],
    },
    {
      code: imports,
      errors: [{ messageId: "missing" }],
    },
    {
      code: `${imports} cleanup();`,
      errors: [{ messageId: "missing" }],
    },
    {
      code: 'import { renderHook } from "@testing-library/react";',
      errors: [{ messageId: "missing" }],
    },
  ],
});
