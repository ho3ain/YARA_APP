// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

// Phase 2 UI-system guardrails: application code composes the canonical
// component/token layer instead of reaching for the fragmented primitives it
// replaced. Foundation, navigation shell and test/adapters stay exempt
// (see docs/ui-audit/PHASE-2-EXCEPTIONS.md).
const iconAndSheetRestrictions = {
  patterns: [
    {
      group: ['@expo/vector-icons', '@expo/vector-icons/*'],
      message:
        'Use AppIcon (lucide) from @/src/components/ui/AppIcon. Ionicons is allowed only in the navigation shell and app bootstrap (see PHASE-2-EXCEPTIONS).',
    },
    {
      group: ['@gorhom/bottom-sheet'],
      message:
        'The gorhom bottom-sheet was removed in Phase 2. Use the canonical Sheet (@/src/components/ui/Sheet).',
    },
  ],
};

const safeAreaRestriction = {
  patterns: [
    {
      group: ['react-native-safe-area-context'],
      message:
        'Use the canonical Screen shell (@/src/components/layout/Screen) for safe-area handling. The safe-area-context package is reserved for the app provider and navigation foundation (see PHASE-2-EXCEPTIONS).',
    },
  ],
};

module.exports = defineConfig([
  expoConfig,
  { files: ['scripts/**/*.js', '*.config.js', 'jest.setup.js'], languageOptions: { globals: globals.node } },
  { files: ['jest.setup.js'], languageOptions: { globals: globals.jest } },
  {
    ignores: ['dist/*'],
  },
  {
    files: [
      'src/features/**/*.{ts,tsx}',
      'src/app/**/*.{ts,tsx}',
      'src/lib/**/*.{ts,tsx}',
      'src/screens/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': ['error', iconAndSheetRestrictions],
    },
  },
  {
    // App foundation owns SafeAreaProvider; navigation owns insets plumbing.
    files: ['src/app/**/*.{ts,tsx}', 'src/navigation/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    // Feature/screen code must go through the Screen shell.
    files: [
      'src/features/**/*.{ts,tsx}',
      'src/screens/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': ['error', safeAreaRestriction],
    },
  },
]);
