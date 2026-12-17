import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Every element made in a loop needs a key, fragments included: <Fragment key>, never <> (owner rule).
    rules: {
      "react/jsx-key": [
        "error",
        { checkFragmentShorthand: true, checkKeyMustBeforeSpread: true, warnOnDuplicates: true },
      ],
    },
  },
  {
    // ReUI's cascader and filters, vendored as they ship: their effects sync state on purpose and
    // read refs during render; the React Compiler rules that flag that stay on everywhere else.
    files: ["components/reui/cascader/**", "components/reui/filters/**"],
    rules: { "react-hooks/set-state-in-effect": "off", "react-hooks/refs": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // third-party agent skills (skills-lock.json), not this app's code
    ".agents/**",
    // Playwright's generated report and failure traces (pnpm test:e2e)
    "playwright-report/**",
    "test-results/**",
    // Figma Make draft, a reference only (DESIGN.md §0)
    "design/**",
    // agent skills and their bundled scripts (Impeccable, antislop), not app code
    ".claude/**",
  ]),
]);

export default eslintConfig;
