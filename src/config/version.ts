import Constants from "expo-constants";

/**
 * The product identity, from the sources the build is actually made of.
 *
 * `Constants.expoConfig` is what the native shell exposes at runtime; in a test
 * run (or any context without a parsed `app.json`) it is empty, so the fallback
 * is the package manifest rather than a literal — a copy of the version number
 * in code is exactly the thing that goes stale. Screens read `env.appVersion`
 * and never write their own.
 */
const pkg = require("../../package.json") as { name?: string; version?: string };

export const APP_NAME: string = Constants.expoConfig?.name ?? pkg.name ?? "YARA";

export const APP_VERSION: string =
  Constants.expoConfig?.version ?? pkg.version ?? "0.0.0";
