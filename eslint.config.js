import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactDom from "eslint-plugin-react-dom";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import reactX from "eslint-plugin-react-x";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/dist",
    "**/coverage",
    "**/test-results",
    "eval-output",
    ".claude",
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["*.js"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // destructuring to omit a property is deliberate
      "@typescript-eslint/no-unused-vars": [
        "error",
        { ignoreRestSiblings: true },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "__tests__/**/*.{ts,tsx}"],
    ignores: ["__tests__/unit/scripts/**"],
    rules: {
      "no-console": ["warn", { allow: ["error", "warn"] }],
    },
  },
  {
    // core also runs in Node, for scripts/; its DOM lib is only for globals Node shares
    files: ["src/core/**/*.ts", "__tests__/unit/core/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...[
          "window",
          "self",
          "document",
          "location",
          "navigator",
          "localStorage",
          "sessionStorage",
          "indexedDB",
          "alert",
        ].map((name) => ({
          name,
          message:
            "Browser-only: keep it out of core, which also runs in Node.",
        })),
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "__tests__/**/*.{ts,tsx}"],
    ignores: [
      "src/core/**",
      "__tests__/unit/core/**",
      "__tests__/unit/scripts/**",
    ],
    extends: [
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      reactX.configs["recommended-typescript"],
      reactDom.configs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ["*.js", "*.ts"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettier,
]);
