import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'android', 'node_modules', 'playwright-report', 'test-results', '.cache'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Architecture rule (plan §2): UI never talks to Dexie directly.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/data/db', '**/data/db.ts', 'dexie'],
              message: 'UI code must go through repositories / hooks, not the database.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/data/**', 'tests/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Navigation rule (src/platform/navigation.ts): screens leave through useLeave(), so Back never
    // lands on a duplicate or on the screen just left.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/platform/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='navigate'][arguments.0.type='UnaryExpression']",
          message: 'Use useLeave() (platform/navigation.ts): back / up / afterDelete.',
        },
        {
          selector: "CallExpression[callee.name='navigate'][arguments.0.type='Literal'][arguments.0.raw=/^-?\\d+$/]",
          message: 'Use useLeave() (platform/navigation.ts): back / up / afterDelete.',
        },
        {
          selector: "MemberExpression[object.property.name='history'][property.name=/^(back|go|forward)$/]",
          message: 'History moves belong in src/platform (navigation.ts, backButton.ts).',
        },
      ],
    },
  },
);
