/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    ignores: ['node_modules/', 'frontend/**/*.js', 'prototype/**', 'firmware/**', 'backend/scripts/**', 'backend/tests/**', '*.config.js'],
  },
  {
    files: ['backend/src/**/*.js', 'backend/server.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        console: 'readonly',
        process: 'readonly',
        module: 'readonly',
        require: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        Promise: 'readonly',
        JSON: 'readonly',
        Error: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': 'off',
      'prefer-const': 'error',
      'no-var': 'error',
      'eqeqeq': ['error', 'always'],
      'curly': ['error', 'all'],
      'no-duplicate-imports': 'error',
      'object-shorthand': 'error',
      'prefer-template': 'error',
    },
  },
];