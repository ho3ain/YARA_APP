/**
 * Environment configuration.
 *
 * Backend base URL — change via `EXPO_PUBLIC_API_BASE_URL` at build time.
 * See: api context/phase-4e/VERSIONING.md
 *
 * Resolution rules (in order):
 *   1. `EXPO_PUBLIC_API_BASE_URL` (absolute http(s) URL) — the ONLY intended
 *      source. In Expo it is inlined by Metro when `npx expo start` runs, so
 *      the value that exists when Metro STARTS is the value the phone gets:
 *      after editing `.env` you MUST restart Metro with `npx expo start --go -c`.
 *   2. Dev fallback: `http://localhost:3000` — deliberately NOT a LAN IP.
 *      A phone cannot be a LAN backend's peer at "localhost", and the old
 *      hardcoded LAN fallback made misconfigured builds talk to a dead IP
 *      for 30-second timeouts with no way to tell which URL was actually
 *      used. localhost fails FAST (connection refused) and the console error
 *      below says exactly what to do.
 *   3. Production builds without the variable keep the staging default so a
 *      shipped binary never points at a developer machine.
 *
 * `apiBaseUrlSource` records WHICH rule applied — the API client logs it, so
 * "which URL did the app actually use" is always answerable from the device.
 */

import { APP_NAME, APP_VERSION } from "./version";

const DEV_FALLBACK_API_URL = "http://localhost:3000";
const DEFAULT_STAGING_API_URL = "https://staging.salamat.example.com";

export type ApiBaseUrlSource = "env" | "dev-fallback" | "staging-default";

function resolveApiBaseUrl(): { url: string; source: ApiBaseUrlSource } {
  const fromEnv = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").trim();

  if (fromEnv) {
    if (/^https?:\/\/\S+$/.test(fromEnv)) {
      return { url: fromEnv.replace(/\/+$/, ""), source: "env" };
    }
    // Set, but not an absolute http(s) URL (typo, "localhost:3000", a bare
    // path…). Never let a half-formed value reach axios as a "valid" base.
    console.error(
      `[env] EXPO_PUBLIC_API_BASE_URL is set to "${fromEnv}", which is not an ` +
        "absolute http(s) URL. Fix .env (e.g. EXPO_PUBLIC_API_BASE_URL=http://10.66.46.94:3000) " +
        "and restart Metro with: npx expo start --go -c",
    );
    if (__DEV__) {
      return { url: DEV_FALLBACK_API_URL, source: "dev-fallback" };
    }
    return { url: DEFAULT_STAGING_API_URL, source: "staging-default" };
  }

  if (__DEV__) {
    console.error(
      "[env] EXPO_PUBLIC_API_BASE_URL is NOT set — the API base URL is unknown. " +
        "Set it in .env (e.g. EXPO_PUBLIC_API_BASE_URL=http://10.66.46.94:3000) and " +
        "restart Metro with: npx expo start --go -c. " +
        `Falling back to ${DEV_FALLBACK_API_URL}, so API requests will fail fast.`,
    );
    return { url: DEV_FALLBACK_API_URL, source: "dev-fallback" };
  }

  return { url: DEFAULT_STAGING_API_URL, source: "staging-default" };
}

const resolved = resolveApiBaseUrl();

export const env = {
  apiBaseUrl: resolved.url,
  apiBaseUrlSource: resolved.source,
  appName: APP_NAME,
  appVersion: APP_VERSION,
  isDev: __DEV__,
} as const;
