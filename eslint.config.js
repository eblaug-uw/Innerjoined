import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import stylistic from "@stylistic/eslint-plugin";

export default defineConfig([
  globalIgnores(["dist", ".venv"]),
  {
    files: ["**/*.{js,jsx}"],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "@stylistic": stylistic },
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "no-warning-comments": ["warn", { terms: ["todo", "fixme", "xxx"] }],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name='map'][callee.object.callee.property.name='filter']",
          message: "filter().map() loops twice. Use one loop or flatMap().",
        },
        {
          selector:
            "CallExpression[callee.property.name='filter'][callee.object.callee.property.name='map']",
          message: "map().filter() loops twice. Use one loop or flatMap().",
        },
        {
          selector:
            "CallExpression[callee.object.name='Reflect'][callee.property.name=/^(apply|get)$/]",
          message: "Call the function or read the property directly.",
        },
        {
          selector:
            "BinaryExpression[left.type='UnaryExpression'][left.operator='typeof']:not([right.value='undefined'])",
          message:
            'Avoid ad hoc typeof checks. Only typeof x === "undefined" is allowed.',
        },
        {
          selector:
            "VariableDeclarator[id.name=/shape/i], FunctionDeclaration[id.name=/shape/i]",
          message: 'Name it for what it holds, not its "shape".',
        },
        {
          selector:
            "SpreadElement > ConditionalExpression > ObjectExpression[properties.length=0]",
          message: "Don't spread cond ? {...} : {}. Set the field explicitly.",
        },
        {
          selector:
            "CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name=/^(mock|doMock|unstable_mockModule)$/]",
          message: "Avoid module mocking. Pass the dependency in instead.",
        },
      ],
      "@stylistic/padding-line-between-statements": [
        "error",
        {
          blankLine: "always",
          prev: "*",
          next: ["function", "class", "export"],
        },
        {
          blankLine: "always",
          prev: ["function", "class", "export"],
          next: "*",
        },
        {
          blankLine: "always",
          prev: "*",
          next: ["multiline-const", "multiline-let"],
        },
        {
          blankLine: "always",
          prev: ["multiline-const", "multiline-let"],
          next: "*",
        },
        {
          blankLine: "always",
          prev: "*",
          next: ["if", "for", "while", "do", "switch", "try"],
        },
        {
          blankLine: "always",
          prev: ["if", "for", "while", "do", "switch", "try"],
          next: "*",
        },
      ],
    },
  },
]);
