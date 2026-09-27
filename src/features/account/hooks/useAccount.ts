/**
 * useAccount — React Query hooks for Account + Profile endpoints.
 *
 * Includes:
 *   - useMe: GET /auth/me
 *   - usePatientProfileWithCompletion: GET /patient/profile/me/with-completion
 *   - useOnboardingStatus: PATCH /auth/onboarding-status
 *   - usePatientProfile: GET /patient/profile/me
 *   - useCreatePatientProfile: POST /patient/profile/me
 *   - useUpdatePatientProfile: PATCH /patient/profile/me
 *   - useCaregiverProfile: GET /caregiver/profile/me
 *   - useUpdateCaregiverProfile: PATCH /caregiver/profile/me
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountApi, caregiverApi, patientApi } from "@/src/lib/api/endpoints";
import { progressKeys } from "@/src/features/progress/hooks/useProgress";
import type {
  CreatePatientProfileRequest,
  OnboardingStatusRequest,
  UpdateCaregiverProfileRequest,
  UpdatePatientProfileRequest,
} from "../types/account.types";

/**
 * One prefix, every profile read: `/me` (the store, the treatment flows) and
 * `/me/with-completion` (the Profile hub) both live under it, so a profile save
 * invalidates both in one line.
 */
export const patientProfileKeys = {
  all: ["account", "patient-profile"] as const,
  me: ["account", "patient-profile", "me"] as const,
  withCompletion: ["account", "patient-profile", "me", "completion"] as const,
};

// ============== useMe ==============
export function useMe(enabled = true) {
  return useQuery({
    queryKey: ["account", "me"],
    queryFn: () => accountApi.me(),
    enabled,
    staleTime: 5 * 60 * 1000, // 5 min
  });
}

// ============== Onboarding ==============
export function useOnboardingStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: OnboardingStatusRequest) =>
      accountApi.updateOnboardingStatus(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["account", "me"] });
    },
  });
}

// ============== Patient Profile ==============
function skipNotFound(failureCount: number, error: unknown) {
  // 404 = this account has no profile record yet: a real answer, not a blip.
  if ((error as { status?: number } | null)?.status === 404) return false;
  return failureCount < 2;
}

export function usePatientProfile(enabled = true) {
  return useQuery({
    queryKey: patientProfileKeys.me,
    queryFn: () => patientApi.me(),
    enabled,
    retry: skipNotFound,
  });
}

/**
 * The hub's "is the profile complete?" answer, straight from the backend's own
 * `ProfileCompletionService` (the FE never re-implements its field weights).
 */
export function usePatientProfileWithCompletion(enabled = true) {
  return useQuery({
    queryKey: patientProfileKeys.withCompletion,
    queryFn: () => patientApi.meWithCompletion(),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: skipNotFound,
  });
}

export function useCreatePatientProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePatientProfileRequest) =>
      patientApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: patientProfileKeys.all });
    },
  });
}

export function useUpdatePatientProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdatePatientProfileRequest) =>
      patientApi.update(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: patientProfileKeys.all });
    },
  });
}

/**
 * useUpdatePatientAvatar — the ONE avatar-save mutation (P6 §20/§22).
 *
 * Server-first by the project convention (no optimistic write): the sheet
 * keeps its local draft until the server returns the updated profile. On
 * success it invalidates BOTH profile caches (`/me` + `/with-completion`)
 * AND the progress `persons` cache — the same person appears in progress
 * pickers/headers, and a saved avatar must never go stale there.
 * The caller mirrors the EditProfile convention: set the returned profile
 * into the account store (`setSelfPatient`) and celebrate.
 */
export function useUpdatePatientAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (avatar: { avatar_color: string | null; avatar_icon: string | null }) =>
      patientApi.update({
        avatar_color: avatar.avatar_color ?? undefined,
        avatar_icon: avatar.avatar_icon ?? undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: patientProfileKeys.all });
      qc.invalidateQueries({ queryKey: progressKeys.persons() });
    },
  });
}

// ============== Caregiver Profile ==============
export function useCaregiverProfile(enabled = true) {
  return useQuery({
    queryKey: ["account", "caregiver-profile", "me"],
    queryFn: () => caregiverApi.me(),
    enabled,
    retry: (failureCount, error: any) => {
      if (error?.status === 404) return false;
      return failureCount < 2;
    },
  });
}

export function useUpdateCaregiverProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCaregiverProfileRequest) =>
      caregiverApi.update(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["account", "caregiver-profile", "me"] });
    },
  });
}

/**
 * useUpdateCaregiverAvatar — B8's caregiver-side avatar mutation. The SAME
 * server-first contract as the patient's (useUpdatePatientAvatar): the sheet
 * keeps its local draft until the server returns the updated profile; on
 * success the caregiver profile cache is invalidated so EVERY consumer (hub
 * identity card, avatar pickers, future surfaces) re-reads the truth.
 */
export function useUpdateCaregiverAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (avatar: { avatar_color: string | null; avatar_icon: string | null }) =>
      caregiverApi.update({
        avatar_color: avatar.avatar_color ?? null,
        avatar_icon: avatar.avatar_icon ?? null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["account", "caregiver-profile", "me"] });
    },
  });
}

// ============== Account bootstrap orchestrator ==============
/**
 * useAccountBootstrap — Run on app start to load:
 *   - /auth/me
 *   - if role=patient and onboarding_completed=true → /patient/profile/me
 *   - if role=caregiver and no caregiver profile exists → flag for onboarding
 */
export function useAccountBootstrap() {
  const me = useMe();
  const onboardingCompleted = me.data?.onboarding_completed ?? false;
  const role = me.data?.role;

  const shouldFetchPatient = role === "patient" && onboardingCompleted;
  const shouldFetchCaregiver = role === "caregiver" && onboardingCompleted;

  const patient = usePatientProfile(shouldFetchPatient);
  const caregiver = useCaregiverProfile(shouldFetchCaregiver);

  return {
    me,
    patient,
    caregiver,
    isLoading: me.isLoading,
    isError: me.isError,
    role,
    onboardingCompleted,
  };
}
