/**
 * Axios client with interceptors for token + auto-refresh.
 *
 * Responsibilities:
 * 1. Set base URL from config
 * 2. Set default headers
 * 3. Attach Authorization header from in-memory access token
 * 4. On 401: try refresh, then retry original request
 * 5. On refresh failure: clear session, redirect to Login
 * 6. Convert axios errors to SalamatError / NetworkError
 *
 * See: api context/phase-4c/AUTHENTICATION.md §4 (Token Lifecycle)
 */

import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { env } from "@/src/config/env";
import { refreshTokenStorage } from "@/src/lib/storage/secure";

import {
  ApiErrorCode,
  ErrorResponseBody,
  NetworkError,
  SalamatError,
  TimeoutError,
} from "./errors";

/** Holds the in-memory access token. NEVER persisted. */
let inMemoryAccessToken: string | null = null;

export const accessTokenStore = {
  get: () => inMemoryAccessToken,
  set: (token: string | null) => {
    inMemoryAccessToken = token;
  },
  clear: () => {
    inMemoryAccessToken = null;
  },
};

/** Hook called on auth lifecycle events (e.g. force-logout). */
type AuthEventHandler = (event: "logout" | "refresh-failed" | "account-suspended") => void;
let authEventHandler: AuthEventHandler | null = null;

export function setAuthEventHandler(handler: AuthEventHandler | null) {
  authEventHandler = handler;
}

/** Single-flight refresh — prevents concurrent refresh calls. */
let refreshPromise: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const stored = await refreshTokenStorage.get();
  if (!stored) {
    return null;
  }
  try {
    const response = await axios.post(
      `${env.apiBaseUrl}/auth/refresh`,
      { refresh_token: stored },
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${stored}`,
        },
        timeout: 10000,
      }
    );
    const result = response.data;
    accessTokenStore.set(result.access_token);
    if (result.refresh_token) {
      await refreshTokenStorage.set(result.refresh_token);
    }
    return result.access_token;
  } catch {
    return null;
  }
}

async function tryRefreshToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }
  refreshPromise = performRefresh().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

const DEFAULT_TIMEOUT_MS = 30_000;

// eslint-disable-next-line import/no-named-as-default-member
if (__DEV__) {
  // "which URL did the app actually use" must always be answerable from the
  // device (Expo Go dev menu → logs, or `adb logcat`). The source tag says
  // whether that URL came from EXPO_PUBLIC_API_BASE_URL or from a fallback —
  // a fallback means .env was missing/stale when Metro started (restart with
  // `npx expo start --go -c`).
  console.log(
    `[API] baseURL = ${env.apiBaseUrl} (source: ${env.apiBaseUrlSource})`,
  );
}
export const apiClient: AxiosInstance = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: DEFAULT_TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function redactPathSegment(segment: string): string {
  if (!segment) return segment;
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Keep the encoded form for classification; malformed escapes are not a
    // reason to print the original value unchanged.
  }

  if (
    UUID_SEGMENT.test(decoded) ||
    /^\d+$/.test(decoded) ||
    /^local[-:]/i.test(decoded) ||
    (decoded.length >= 32 && /^[A-Za-z0-9_-]+$/.test(decoded))
  ) {
    return ":id";
  }
  return segment;
}

/**
 * A route template suitable for device logs: host + path shape + query keys,
 * never resource ids, share/activation codes, dates, credentials embedded in
 * a URL, or arbitrary query values.
 */
export function redactApiUrlForLog(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.username = "";
    parsed.password = "";
    parsed.pathname = parsed.pathname.split("/").map(redactPathSegment).join("/");

    const queryKeys = [...new Set([...parsed.searchParams.keys()])];
    parsed.search = queryKeys.length
      ? `?${queryKeys.map((key) => `${encodeURIComponent(key)}=:value`).join("&")}`
      : "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    // A relative/malformed URL still gets its query/fragment stripped and
    // obvious dynamic path segments templated before it reaches a log.
    const withoutQuery = rawUrl.split(/[?#]/)[0] ?? "";
    return withoutQuery.split("/").map(redactPathSegment).join("/");
  }
}

/**
 * Dev-only: the FINAL request target computed with the client's own `getUri`
 * (the same baseURL merge + params code path as the real request), then
 * reduced to a safe route template. This preserves "which host/path was
 * actually used" diagnostics without turning logs into a copy of health or
 * sharing identifiers. Headers/tokens are never included.
 */
function describeRequest(config: AxiosRequestConfig): string {
  const method = (config.method ?? "get").toUpperCase();
  try {
    return `${method} ${redactApiUrlForLog(
      apiClient.getUri({
        url: config.url,
        method: config.method,
        params: config.params,
        paramsSerializer: config.paramsSerializer,
        baseURL: config.baseURL ?? apiClient.defaults.baseURL,
      }),
    )}`;
  } catch {
    return `${method} ${redactApiUrlForLog(String(config.url ?? ""))}`;
  }
}

// Request interceptor: attach Authorization header
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = accessTokenStore.get();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  // Log immediately before the real HTTP call so "did the request even start,
  // and at which URL" is visible on the device. Dev-only, no secrets.
  if (__DEV__) {
    console.log(`[API] → ${describeRequest(config)}`);
  }
  return config;
});

// Response interceptor: auto-refresh on 401, error normalization
apiClient.interceptors.response.use(
  (response) => {
    if (__DEV__) {
      console.log(
        `[API] ← ${response.status} ${describeRequest(response.config)}`,
      );
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & {
      _retry?: boolean;
    };

    if (__DEV__) {
      console.log(
        `[API] ← ${
          error.response ? `HTTP ${error.response.status}` : "NETWORK_ERROR"
        } ${originalRequest ? describeRequest(originalRequest) : "?"} — ${
          error.code ?? error.message
        }`,
      );
    }

    // 1. Network / Timeout errors
    if (!error.response) {
      if (error.code === "ECONNABORTED") {
        return Promise.reject(new TimeoutError(DEFAULT_TIMEOUT_MS));
      }
      return Promise.reject(
        new NetworkError(
          error.message || "Network error — please check your connection",
          error,
        ),
      );
    }

    // 2. Explicit account suspension: never enter the refresh loop.
    const responseBody = error.response.data as Partial<ErrorResponseBody> | undefined;
    const responseCode = String(responseBody?.code ?? "");
    const suspensionCode =
      responseCode === "AUTH.ACCOUNT_SUSPENDED" ||
      responseCode === "ACCOUNT_SUSPENDED" ||
      (responseBody?.message ?? "").includes("ACCOUNT_SUSPENDED");
    if (error.response.status === 401 && suspensionCode) {
      accessTokenStore.clear();
      await refreshTokenStorage.clear();
      authEventHandler?.("account-suspended");
      return Promise.reject(
        new SalamatError(
          "ACCOUNT_SUSPENDED",
          "Account suspended. Contact support.",
          401,
        ),
      );
    }

    // 3. 401 → try refresh + retry
    if (error.response.status === 401 && !originalRequest._retry) {
      const newToken = await tryRefreshToken();
      if (newToken) {
        originalRequest._retry = true;
        if (originalRequest.headers) {
          (originalRequest.headers as Record<string, string>).Authorization = `Bearer ${newToken}`;
        }
        return apiClient.request(originalRequest);
      }
      // Refresh failed → force logout
      accessTokenStore.clear();
      await refreshTokenStorage.clear();
      authEventHandler?.("refresh-failed");
      return Promise.reject(
        new SalamatError(
          "UNAUTHORIZED",
          "Session expired. Please log in again.",
          401,
        ),
      );
    }

    // 4. Other errors → normalize to SalamatError
    const body = error.response.data as Partial<ErrorResponseBody> | undefined;
    const code = (body?.code ?? "UNKNOWN_ERROR") as ApiErrorCode;
    const status = error.response.status;

    return Promise.reject(
      new SalamatError(
        code,
        body?.message ?? error.message ?? "Unknown error",
        status,
        body?.correlation_id,
        body?.path,
        body?.details,
      ),
    );
  },
);
