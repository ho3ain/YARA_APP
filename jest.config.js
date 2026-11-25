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
  resolver: require.resolve("react-native-worklets/jest/resolver.js"),
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
  moduleNameMapper: {
    ...(preset.moduleNameMapper || {}),
    "^uuid$": require.resolve("uuid"),
    "assets/fonts/.+\\.(ttf|otf)$": "<rootDir>/jest.fontStub.js",
    // P2 root-cause fix for the long-standing lucide baseline: jest-expo
    // resolves the package's "react-native" export condition to the ESM
    // .mjs build, which babel-jest cannot parse (44 broken suites since the
    // icon migration). The package ships an identical CJS build — map to it.
    "lucide-react-native$":
      "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
  },
  transformIgnorePatterns: [
    "node_modules/(?!lucide-react-native|((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)",
  ],
};
