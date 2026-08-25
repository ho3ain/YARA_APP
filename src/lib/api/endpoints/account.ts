/**
 * Account API endpoints — Onboarding + Account State.
 *
 * Phase 2 v3 — Generic Connection System.
 *
 * Endpoints:
 *   - GET    /auth/me
 *   - PATCH  /auth/onboarding-status
 *
 * See: api context/phase-4c/AUTHENTICATION.md
 */

import type {
  OnboardingStatusRequest,
  OnboardingStatusResponse,
} from "@/src/features/account/types/account.types";
import type { MeResponse } from "@/src/features/auth/types/auth.types";
import { apiClient } from "../client";

const AUTH_PREFIX = "/auth";

export const accountApi = {
  /** GET /auth/me */
  me: () => apiClient.get<MeResponse>(`${AUTH_PREFIX}/me`).then((r) => r.data),

  /** PATCH /auth/onboarding-status */
  updateOnboardingStatus: (payload: OnboardingStatusRequest) =>
    apiClient
      .patch<OnboardingStatusResponse>(
        `${AUTH_PREFIX}/onboarding-status`,
        payload,
      )
      .then((r) => r.data),
};
