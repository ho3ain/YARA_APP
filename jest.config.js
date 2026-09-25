/**
 * Jest config (Expo).
 *
 * The jest-expo preset handles React Native + tsconfig path aliases
 * (the app uses the `@/*` alias defined in tsconfig.json).
 *
 * P0-3 note: the project's bundled font binaries (assets/fonts/*.ttf|.otf)
 * are required LAZILY from `constants/fonts.ts#getFontAssets()` — a function
 * only the bootstrap loader (mocked in tests) invokes. In tests those
 * requires map to a stub, keyed on the literal `assets/fonts/` path segment
 * so package fonts (Ionicons.ttf…) are untouched.
 */
const preset = require("jest-expo/jest-preset");

module.exports = {
  ...preset,
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
  moduleNameMapper: {
    ...(preset.moduleNameMapper || {}),
    "assets/fonts/.+\\.(ttf|otf)$": "<rootDir>/jest.fontStub.js",
  },
  transformIgnorePatterns: [
    "node_modules/(?!lucide-react-native|((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)",
  ],
};
