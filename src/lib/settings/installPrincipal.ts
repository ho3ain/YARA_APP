import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { apiClient } from "@/src/lib/api/client";

/**
 * The install principal: an identity for *this installation*, so a signed-out
 * user can still have a data export and a device-scoped setting, and so the
 * server can attribute those to an installation without inventing an account.
 *
 * The client generates a random secret, keeps it in SecureStore, and the server
 * stores only its SHA-256. That pairing is what makes the header pair
 * (`X-Install-Principal`, `X-Install-Secret`) a capability rather than a guess:
 * stealing the id alone gets nothing, and there is no session token to leak.
 *
 * `linkToAccount()` is what happens at sign-up: the principal's existing export
 * jobs move under the account, so the quota a guest used stays counted instead
 * of being reset into an infinite supply of exports.
 */
const PRINCIPAL_KEY = "salamat.install_principal";
const SECRET_KEY = "salamat.install_secret";

function randomSecret(): string {
  const bytes = new Uint8Array(32);
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (b: Uint8Array) => void } }).crypto;
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes);
  } else {
    // `react-native-get-random-values` polyfills the above on device. Refusing to
    // continue is the correct fallback: a predictable "random" secret would make
    // the whole capability a formality, and silently degrading to one is worse
    // than a guest export that says it could not be prepared.
    throw new Error("INSECURE_RANDOM_UNAVAILABLE");
  }
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function readOrCreateSecret(): Promise<string> {
  const existing = await SecureStore.getItemAsync(SECRET_KEY);
  if (existing) return existing;
  const created = randomSecret();
  await SecureStore.setItemAsync(SECRET_KEY, created);
  return created;
}

export type InstallHeaders = { "X-Install-Principal": string; "X-Install-Secret": string };

export async function getInstallPrincipalHeaders(): Promise<InstallHeaders | null> {
  if (Platform.OS === "web") return null;

  try {
    const secret = await readOrCreateSecret();
    const storedId = await SecureStore.getItemAsync(PRINCIPAL_KEY);

    if (storedId) {
      return { "X-Install-Principal": storedId, "X-Install-Secret": secret };
    }

    const response = await apiClient.post<{ principal_id: string }>("/auth/device/register", {
      secret,
      install_secret: secret,
      platform: Platform.OS,
    });

    const principalId = response.data.principal_id;
    await SecureStore.setItemAsync(PRINCIPAL_KEY, principalId);
    return { "X-Install-Principal": principalId, "X-Install-Secret": secret };
  } catch {
    return null;
  }
}

/** Called after a successful login/registration for a previously-guest install. */
export async function linkInstallPrincipalToAccount(): Promise<boolean> {
  const headers = await getInstallPrincipalHeaders();
  if (!headers) return false;
  try {
    await apiClient.post("/auth/device/link", {}, { headers });
    return true;
  } catch {
    return false;
  }
}

/** Clears the local handle (used by the erase flow, where the install is abandoned). */
export async function forgetInstallPrincipal(): Promise<void> {
  await SecureStore.deleteItemAsync(PRINCIPAL_KEY).catch(() => undefined);
  await SecureStore.deleteItemAsync(SECRET_KEY).catch(() => undefined);
}
