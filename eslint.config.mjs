// Konfigurasi ESLint bersama untuk paket JavaScript (apps/backend & packages/*).
// apps/frontend dan apps/ai sengaja dikecualikan: frontend belum memakai ESLint,
// dan AI service (Python) memakai Ruff.
import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/drizzle/**',
      'apps/frontend/**',
      'apps/ai/**',
    ],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'prefer-const': 'error',
      eqeqeq: ['error', 'smart'],
    },
  },
];
