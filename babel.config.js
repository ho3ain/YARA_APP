/**
 * Babel configuration (P2-11).
 *
 * Reanimated 4 performs its UI-thread worklet compilation through the
 * `react-native-worklets` babel plugin — without this file the plugin never
 * runs and any worklet-based motion crashes at runtime. `babel-preset-expo`
 * is the same preset Expo applies by default, so app behavior is unchanged
 * apart from enabling the worklet transform.
 *
 * The plugin must stay LAST (worklet transform order requirement).
 */
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: ["react-native-worklets/plugin"],
  };
};
