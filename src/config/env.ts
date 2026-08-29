/**
 * Environment configuration.
 *
 * Backend V1.0.0 base URL — change via `EXPO_PUBLIC_API_BASE_URL` at build time.
 * See: api context/phase-4e/VERSIONING.md
 */

import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_DEV_API_URL = Platform.OS === "android"
  ? "http://169.254.0.21:3000"
  : "http://localhost:3000";
const DEFAULT_STAGING_API_URL = "https://staging.salamat.example.com";

/** Resolves the API base URL based on __DEV__ flag and EXPO_PUBLIC_API_BASE_URL. */
function resolveApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (fromEnv && fromEnv.length > 0) {
    return fromEnv.replace(/\/+$/, "");
  }

  if (__DEV__) {
    return DEFAULT_DEV_API_URL;
  }

  // In production builds, prefer the staging URL for safety; replace with
  // production URL when shipping the first release.
  return DEFAULT_STAGING_API_URL;
}

export const env = {
  apiBaseUrl: resolveApiBaseUrl(),
  appName: Constants.expoConfig?.name ?? "Salamat",
  appVersion: Constants.expoConfig?.version ?? "1.0.0",
  isDev: __DEV__,
} as const;
