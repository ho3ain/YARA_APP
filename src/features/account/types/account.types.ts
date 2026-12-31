/**
 * Account/Profile types — Phase 2 v3.
 *
 * Mirrors Backend V1.0.0-frozen contract for /patient/profile/me
 * and /caregiver/profile/me.
 *
 * See:
 *   - api context/phase-4c/AUTHENTICATION.md
 *   - api context/phase-4c/AUTHORIZATION.md
 */

import type { AuthUser, UserRole } from "@/src/features/auth/types/auth.types";

// ============== AuthUser re-export ==============
export type { AuthUser, UserRole };

// ============== Onboarding ==============
export type OnboardingStatusRequest = {
  step: number;
  completed: boolean;
};

export type OnboardingStatusResponse = {
  onboarding_status?: Record<string, unknown>;
};

// ============== Patient Profile ==============
export type PatientProfile = {
  patient_id: string;
  user_id?: string;
  /** Server timestamp of the record; rendered as a Jalali day, never computed. */
  created_at?: string;
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  gender?: string;
  profile_picture_url?: string;
  preferred_language?: string;
  timezone?: string;
  nickname?: string;
  /** Present only when the server profile exposes the identifier. */
  national_id?: string;
  avatar_color?: string;
  avatar_icon?: string;
};

/** Weighted completion score, computed by `ProfileCompletionService`. */
export type ProfileCompletion = {
  percentage: number;
  /** Persian labels are the backend's; the app never keeps its own copy. */
  missingFields: string[];
  isComplete: boolean;
};

/** `GET /patient/profile/me/with-completion`. */
export type PatientProfileWithCompletion = {
  patient: PatientProfile;
  profile_completion: ProfileCompletion;
};

export type CreatePatientProfileRequest = {
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  gender?: string;
  profile_picture_url?: string;
  preferred_language?: string;
  timezone?: string;
  nickname?: string;
  avatar_color?: string;
  avatar_icon?: string;
};

export type UpdatePatientProfileRequest = Partial<CreatePatientProfileRequest>;

// ============== Caregiver Profile ==============
export type CaregiverProfile = {
  caregiver_id: string;
  user_id?: string;
  first_name: string;
  last_name: string;
  relationship_to_patient?: string;
  profile_picture_url?: string;
  /** B8 — same persisted avatar model as the patient (null = no avatar). */
  avatar_color?: string | null;
  avatar_icon?: string | null;
};

export type UpdateCaregiverProfileRequest = {
  first_name?: string;
  last_name?: string;
  relationship_to_patient?: string;
  profile_picture_url?: string;
  /**
   * B8 — caregiver avatar, the SAME persisted color+icon contract as the
   * patient profile (P6 §9). `undefined` = leave unchanged; `null` = clear.
   */
  avatar_color?: string | null;
  avatar_icon?: string | null;
};

// ============== Active Person (Generalized) ==============
/**
 * ActivePerson — Generalized state for the currently-active health subject.
 *
 * V1: only `type: 'self'` exists.
 * V1.1+: Caregiver can switch between multiple patients.
 * Future: Doctor, Pharmacy, etc. can also have multi-Person switching.
 *
 * Architecture is generic; UI may show only Self in V1.
 */
export type ActivePersonType =
  | "self"
  | "caregiver-managed"
  | "doctor"
  | "pharmacy";

export type ActivePersonInfo = {
  /** ID of the person (patient_id for patient, etc.) */
  id: string;
  type: ActivePersonType;
  displayName: string;
  avatarUrl?: string;
  /** Relationship of the current user to this person (e.g. "self", "son", "doctor") */
  relationship?: string;
  /** Current user's effective permissions on this person */
  permissions: string[];
};

export type AccountInfo = {
  userId: string;
  email: string;
  role: UserRole;
};
