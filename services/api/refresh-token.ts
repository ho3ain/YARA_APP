import { apiClient } from "./client";
import { tokenStorage } from "./token-storage";
import { AuthTokens } from "./types";

let refreshPromise: Promise<AuthTokens> | null = null;

export async function refreshToken(): Promise<AuthTokens> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refresh_token = await tokenStorage.getRefreshToken();

    if (!refresh_token) {
      throw new Error("No refresh token");
    }

    const res = await apiClient.post<AuthTokens>("/auth/refresh", {
      refresh_token,
    });

    await tokenStorage.setTokens(res.data);

    refreshPromise = null;

    return res.data;
  })();

  return refreshPromise;
}
