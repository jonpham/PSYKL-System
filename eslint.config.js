import js from '@eslint/js';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const experimentBoundary = {
  group: ['**/experiment/*', '**/experiment/*/**'],
  message:
    'Import experiments through the src/experiment barrel only; production code must not depend on experiment internals.',
};

// Offline Mode's store stays behind the Sync Client (online-offline-modes
// Decisions 9, 14 and 19): RxDB and RxJS only under services/sync/, and
// services/sync/ only from the sync seam.
const rxdbBoundary = {
  group: ['rxdb', 'rxdb/*', 'rxjs', 'rxjs/*'],
  message: 'RxDB and RxJS stay inside src/services/sync/.',
};
const syncServiceBoundary = {
  group: ['**/services/sync/*', '**/services/sync'],
  message: 'Only the sync seam (*.sync.ts, services/, useSyncState, tests) may import services/sync/.',
};
const syncStoreFiles = ['components/web_client/src/services/sync/**/*.{ts,tsx}'];
const syncSeamFiles = [
  'components/web_client/src/**/*.sync.ts',
  'components/web_client/src/services/*.ts',
  'components/web_client/src/hooks/useSyncState.ts',
  'components/web_client/src/**/__tests__/**/*.{ts,tsx}',
  'components/web_client/src/test/**/*.{ts,tsx}',
];

export default [
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      '**/drizzle/migrations/**',
      '**/openapi.json',
      '**/tsconfig.tsbuildinfo',
      '**/storybook-static/**',
      '**/public/mockServiceWorker.js',
      '**/src/api/types.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.js', '**/*.jsx', '**/*.mjs', '**/*.ts', '**/*.tsx'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'max-lines': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
      'one-var': ['error', 'never'],
      'simple-import-sort/exports': 'error',
      'simple-import-sort/imports': 'error',
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    // Experiment sandbox: prototypes are throwaway and are allowed to be
    // scrappier than production modules. Every other rule still applies.
    files: ['components/*/src/experiment/**/*.{ts,tsx}'],
    rules: {
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // One-way boundary: experiments may reuse production code, production code
    // may not depend on experiment internals. The `src/experiment` barrel is
    // the only sanctioned seam, so deleting an experiment can never break the
    // production app.
    files: ['components/*/src/**/*.{ts,tsx}'],
    ignores: ['components/*/src/experiment/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [experimentBoundary] }],
    },
  },
  {
    // web_client only: service-task uses RxJS through NestJS.
    files: ['components/web_client/src/**/*.{ts,tsx}'],
    ignores: ['components/web_client/src/experiment/**', ...syncSeamFiles, ...syncStoreFiles],
    rules: {
      'no-restricted-imports': ['error', { patterns: [experimentBoundary, rxdbBoundary, syncServiceBoundary] }],
    },
  },
  {
    // The sync seam may reach the Sync Client, but never RxDB itself
    // (online-offline-modes Decisions 9 and 14).
    files: syncSeamFiles,
    rules: {
      'no-restricted-imports': ['error', { patterns: [experimentBoundary, rxdbBoundary] }],
    },
  },
  {
    files: syncStoreFiles,
    rules: {
      'no-restricted-imports': ['error', { patterns: [experimentBoundary] }],
    },
  },
];
