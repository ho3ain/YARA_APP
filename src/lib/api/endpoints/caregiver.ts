/**
 * Caregiver Profile API endpoints.
 *
 * Phase 2 v3 — Caregiver Self-Profile.
 *
 * Endpoints:
 *   - GET    /caregiver/profile/me
 *   - PATCH  /caregiver/profile/me
 *
 * See: api context/phase-4c/AUTHORIZATION.md
 */

import type {
  CaregiverProfile,
  UpdateCaregiverProfileRequest,
} from "@/src/features/account/types/account.types";
import { apiClient } from "../client";

const CAREGIVER_PREFIX = "/caregiver/profile";

export const caregiverApi = {
  /** GET /caregiver/profile/me */
  me: () =>
    apiClient
      .get<CaregiverProfile>(`${CAREGIVER_PREFIX}/me`)
      .then((r) => r.data),

  /** PATCH /caregiver/profile/me */
  update: (payload: UpdateCaregiverProfileRequest) =>
    apiClient
      .patch<CaregiverProfile>(`${CAREGIVER_PREFIX}/me`, payload)
      .then((r) => r.data),
};
