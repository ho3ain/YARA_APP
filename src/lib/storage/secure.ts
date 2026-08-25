import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { STORAGE_KEYS } from "./keys";

/**
 * Secure storage wrapper using expo-secure-store.
 *
 * Platform support:
 *   - iOS / Android native: uses Keychain (iOS) / Keystore (Android) via expo-secure-store.
 *   - Web: NOT SUPPORTED — SecureStore throws on web. We throw a clear error
 *     so the developer knows to use a real device or simulator.
 *
 * No fallback to AsyncStorage — refresh tokens MUST be in secure storage
 * (per auth context/phase-4c/AUTHENTICATION.md §4).
 */

function isSecureStoreSupported(): boolean {
  // SecureStore only works on iOS/Android native.
  if (Platform.OS === "ios" || Platform.OS === "android") {
    return true;
  }
  return false;
}

/**
 * Get a value from secure storage.
 * Throws on web.
 */
export async function getSecureItem(key: string): Promise<string | null> {
  if (!isSecureStoreSupported()) {
    throw new Error(
      `SecureStore is not supported on Platform.OS="${Platform.OS}". ` +
        `Refresh tokens must be persisted in secure storage. ` +
        `Run on iOS or Android (device or simulator).`,
    );
  }

  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

/**
 * Set a value in secure storage.
 * Throws on web.
 */
export async function setSecureItem(
  key: string,
  value: string,
): Promise<void> {
  if (!isSecureStoreSupported()) {
    throw new Error(
      `SecureStore is not supported on Platform.OS="${Platform.OS}".`,
    );
  }

  await SecureStore.setItemAsync(key, value);
}

/**
 * Delete a value from secure storage.
 * Throws on web.
 */
export async function deleteSecureItem(key: string): Promise<void> {
  if (!isSecureStoreSupported()) {
    throw new Error(
      `SecureStore is not supported on Platform.OS="${Platform.OS}".`,
    );
  }

  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore — already deleted
  }
}

/** Refresh-token-specific helpers. */
export const refreshTokenStorage = {
  get: () => getSecureItem(STORAGE_KEYS.REFRESH_TOKEN),
  set: (token: string) => setSecureItem(STORAGE_KEYS.REFRESH_TOKEN, token),
  clear: () => deleteSecureItem(STORAGE_KEYS.REFRESH_TOKEN),
};
