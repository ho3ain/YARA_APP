/**
 * Patient Profile API endpoints.
 *
 * Phase 2 v3 — Patient Self-Profile.
 *
 * Endpoints:
 *   - GET    /patient/profile/me
 *   - GET    /patient/profile/me/with-completion
 *   - POST   /patient/profile/me
 *   - PATCH  /patient/profile/me
 *
 * See: api context/phase-4c/AUTHORIZATION.md
 */

import type {
  CreatePatientProfileRequest,
  PatientProfile,
  PatientProfileWithCompletion,
  UpdatePatientProfileRequest,
} from "@/src/features/account/types/account.types";
import { apiClient } from "../client";

const PATIENT_PREFIX = "/patient/profile";

export const patientApi = {
  /** GET /patient/profile/me */
  me: () =>
    apiClient.get<PatientProfile>(`${PATIENT_PREFIX}/me`).then((r) => r.data),

  /**
   * GET /patient/profile/me/with-completion
   *
   * The profile plus the backend's own completion score. The Profile hub uses
   * this instead of re-implementing the field weights, so "your profile is not
   * complete" always means what the server says it means.
   */
  meWithCompletion: () =>
    apiClient
      .get<PatientProfileWithCompletion>(`${PATIENT_PREFIX}/me/with-completion`)
      .then((r) => r.data),

  /** POST /patient/profile/me */
  create: (payload: CreatePatientProfileRequest) =>
    apiClient
      .post<PatientProfile>(`${PATIENT_PREFIX}/me`, payload)
      .then((r) => r.data),

  /** PATCH /patient/profile/me */
  update: (payload: UpdatePatientProfileRequest) =>
    apiClient
      .patch<PatientProfile>(`${PATIENT_PREFIX}/me`, payload)
      .then((r) => r.data),
};
