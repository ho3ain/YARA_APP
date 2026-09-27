/**
 * Auth API endpoints — Backend V1.0.0.
 *
 * All endpoints are typed against the canonical contract.
 * No Mock. No Fake. Real Backend only.
 *
 * See: api context/phase-4c/AUTHENTICATION.md
 */

import type {
  LoginResponse,
  LogoutResponse,
  MeResponse,
  RefreshRequest,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
} from "@/src/features/auth/types/auth.types";
import { apiClient } from "../client";

const AUTH_PREFIX = "/auth";

export const authApi = {
  /** POST /auth/dev-login */
  devLogin: () => {
    if (__DEV__) {
      console.log("[AUTH API] POST /auth/dev-login | URL =", apiClient.defaults.baseURL);
    }
    return apiClient
      .post<LoginResponse>(`${AUTH_PREFIX}/dev-login`)
      .then((r) => r.data);
  },

  /** POST /auth/phone/request-otp */
  requestOtp: (payload: { phone: string }) =>
    apiClient
      .post<{ message: string }>(`${AUTH_PREFIX}/phone/request-otp`, payload)
      .then((r) => r.data),

  /** POST /auth/phone/verify-otp */
  verifyOtp: (payload: { phone: string; code: string }) =>
    apiClient
      .post<LoginResponse>(`${AUTH_PREFIX}/phone/verify-otp`, payload)
      .then((r) => r.data),

  /** POST /auth/register/patient */
  registerPatient: (payload: RegisterRequest) =>
    apiClient
      .post<RegisterResponse>(`${AUTH_PREFIX}/register/patient`, payload)
      .then((r) => r.data),

  /** POST /auth/refresh */
  refresh: (payload: RefreshRequest) =>
    apiClient
      .post<RefreshResponse>(`${AUTH_PREFIX}/refresh`, payload)
      .then((r) => r.data),

  /** GET /auth/me */
  me: () => apiClient.get<MeResponse>(`${AUTH_PREFIX}/me`).then((r) => r.data),

  /**
   * POST /auth/logout (stateless).
   *
   * B-FIX: the backend's RefreshTokenDto carries `refresh_token` — the
   * revocation is BY refresh token, so an empty body can only ever 400
   * (observed live: every logout was a BAD_REQUEST). The stored token is
   * sent by the callers (both useLogout hooks); the backend treats
   * unknown/missing tokens idempotently («already logged out» → 200).
   */
  logout: (refresh_token?: string) =>
    apiClient
      .post<LogoutResponse>(`${AUTH_PREFIX}/logout`, { refresh_token })
      .then((r) => r.data),
};
