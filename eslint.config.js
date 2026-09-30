// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

/**
 * Layer boundaries (see docs/PLAN.md §3):
 *   app/          -> anything
 *   components/   -> design-system, hooks, interfaces, utils, constants (no services/stores)
 *   hooks/        -> services, stores, ...
 *   services/     -> no React / UI
 *   design-system -> nothing app-specific
 */
const restrict = (patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['dist/*', 'ios/*', 'android/*', '.expo/*', 'src/services/db/migrations/*'],
  },
  {
    files: ['src/components/**'],
    rules: restrict([
      {
        group: ['@/services', '@/services/*'],
        message: 'Components must use hooks, not services.',
      },
      { group: ['@/stores', '@/stores/*'], message: 'Components must use hooks, not stores.' },
      { group: ['@/app', '@/app/*'], message: 'Components must not import routes.' },
    ]),
  },
  {
    files: ['src/services/**'],
    rules: restrict([
      { group: ['react', 'react-native', 'expo-router'], message: 'Services must stay UI-free.' },
      {
        group: ['@/components/*', '@/design-system/*', '@/hooks/*', '@/app/*'],
        message: 'Services must not depend on UI layers.',
      },
    ]),
  },
  {
    files: ['src/design-system/**'],
    rules: restrict([
      {
        group: [
          '@/components/*',
          '@/services/*',
          '@/hooks/*',
          '@/stores/*',
          '@/app/*',
          '@/features/*',
        ],
        message: 'Design system must stay app-agnostic.',
      },
    ]),
  },
  {
    files: ['src/interfaces/**', 'src/utils/**', 'src/validation/**', 'src/constants/**'],
    rules: restrict([
      {
        group: ['@/components/*', '@/hooks/*', '@/services/*', '@/stores/*', '@/app/*'],
        message: 'Leaf modules must not import higher layers.',
      },
    ]),
  },
]);
