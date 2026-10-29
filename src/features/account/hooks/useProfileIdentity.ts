import { useMemo } from "react";
import { buildProfileCompletion } from "../utils/profileCompletion";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";

import {
  useCaregiverProfile,
  usePatientProfileWithCompletion,
} from "./useAccount";

/**
 * Who the Profile hub is showing.
 *
 * Every field comes from a source the app already has: `authStore` (the signed-in
 * account), `accountStore.selfPatient` (the patient record, hydrated at login) and
 * the existing caregiver-profile query. Account completion is derived separately from the actual required identity names;
 * the legacy server score is a different, broader measure.
 */
export type ProfileIdentity = {
  displayName: string;
  accountCompletion?: import("../utils/profileCompletion").ProfileCompletionState;
  /** Only a nickname that differs from the given name (see `distinctNickname`). */
  nickname: string | null;
  email: string;
  roleLabel: string;
  /** The raw auth role — care of the routes that only some roles can reach. */
  role: string | null;
  /** A profile record exists, so it can be edited. */
  editTarget: "patient" | "caregiver" | null;
  /** No record yet → the hub offers «تکمیل پروفایل» into the existing flow. */
  createTarget: "patient" | "caregiver" | null;
  /**
   * The backend's own completion payload (`ProfileCompletionService`), or
   * `null` while unknown (no record, or the read failed) — the hub shows no
   * warning in that case rather than inventing one. `missingFields` are the
   * server's English labels; `utils/profileCompletion` is the only place that
   * turns them into Persian, and the only place that decides what "left" means.
   */
  completion: {
    percentage: number;
    isComplete: boolean;
    missingFields?: string[];
  } | null;
  avatar: {
    display_name: string;
    profile_picture_url: string | null;
    avatar_color: string | null;
    avatar_icon: string | null;
    is_self: boolean;
  };
  /** «۱۲ خرداد ۱۴۰۴» from the record's `created_at`, or null. */
  memberSince: string | null;
};

const ROLE_LABELS: Record<string, string> = {
  patient: "بیمار",
  caregiver: "مراقب",
  pharmacist: "داروساز",
  doctor: "پزشک",
  admin: "مدیر",
  support: "پشتیبانی",
};

export function roleLabelFor(role: string | null | undefined): string {
  if (!role) return "کاربر";
  return ROLE_LABELS[role] ?? role;
}

function joinName(first?: string | null, last?: string | null): string {
  return `${first ?? ""} ${last ?? ""}`.trim();
}

/**
 * A nickname is only worth a line of its own when it says something the name
 * does not. Caregivers habitually store the given name again in `nickname`, and
 * rendering «سارا» under «سارا محمدی» is a duplicate, not information.
 */
function distinctNickname(
  nickname: string | null | undefined,
  first: string | null | undefined,
): string | null {
  const value = nickname?.trim() ?? "";
  if (!value) return null;
  const given = (first ?? "").trim();
  if (!given || value.localeCompare(given, "fa") === 0) return null;
  return value;
}

export function useProfileIdentity(): {
  identity: ProfileIdentity;
  /** A caregiver name has not arrived yet — the hub keeps its layout steady. */
  isResolvingName: boolean;
  /** The caregiver name query failed — the hub must surface recovery, not a fallback. */
  identityLoadFailed: boolean;
  retryIdentityLoad: () => void;
} {
  const accountInfo = useAccountStore((state) => state.accountInfo);
  const selfPatient = useAccountStore((state) => state.selfPatient);
  const selfPatientStatus = useAccountStore((state) => state.selfPatientStatus);
  const user = useAuthStore((state) => state.user);

  const role = accountInfo?.role ?? user?.role ?? null;
  const isPatient = role === "patient";
  const isCaregiver = role === "caregiver";
  const email = accountInfo?.email ?? user?.email ?? "";

  const caregiver = useCaregiverProfile(isCaregiver);
  const completion = usePatientProfileWithCompletion(
    isPatient && Boolean(selfPatient),
  );

  const patientName = joinName(selfPatient?.first_name, selfPatient?.last_name);
  const caregiverName = joinName(
    caregiver.data?.first_name,
    caregiver.data?.last_name,
  );
  const displayName =
    (isPatient ? patientName : isCaregiver ? caregiverName : "") || email || "کاربر";

  const identity = useMemo<ProfileIdentity>(
    () => ({
      displayName,
      accountCompletion: buildProfileCompletion(isPatient ? (selfPatient ?? (selfPatientStatus === "absent" ? {} : null)) : isCaregiver ? (caregiver.data ?? ((caregiver.error as { status?: number } | null)?.status === 404 ? {} : null)) : null),
      nickname: isPatient
        ? distinctNickname(selfPatient?.nickname, selfPatient?.first_name)
        : null,
      email,
      role,
      roleLabel: roleLabelFor(role),
      editTarget: isPatient
        ? selfPatient
          ? "patient"
          : null
        : isCaregiver && caregiver.data
          ? "caregiver"
          : null,
      createTarget:
        (isPatient || isCaregiver) && !(isPatient ? selfPatient : caregiver.data)
          ? isPatient
            ? "patient"
            : "caregiver"
          : null,
      completion:
        completion.data && !completion.isError
          ? {
              percentage: completion.data.profile_completion.percentage,
              isComplete: completion.data.profile_completion.isComplete,
              missingFields: completion.data.profile_completion.missingFields,
            }
          : null,
      avatar: {
        display_name: displayName,
        profile_picture_url:
          selfPatient?.profile_picture_url ??
          caregiver.data?.profile_picture_url ??
          null,
        // B8 — each role reads ITS OWN avatar: the patient's from the patient
        // profile, the caregiver's from the (now avatar-carrying) caregiver
        // profile. Before B8 a caregiver silently saw the patient's avatar.
        avatar_color: isCaregiver
          ? caregiver.data?.avatar_color ?? null
          : selfPatient?.avatar_color ?? null,
        avatar_icon: isCaregiver
          ? caregiver.data?.avatar_icon ?? null
          : selfPatient?.avatar_icon ?? null,
        is_self: true,
      },
      // The profile record's own timestamp, or the account's if a role has no
      // patient profile to read (the auth record carries `created_at` too).
      memberSince: formatJalaliDayFa(selfPatient?.created_at ?? user?.created_at),
    }),
    [
      caregiver.data,
      completion.data,
      completion.isError,
      displayName,
      email,
      isCaregiver,
      isPatient,
      role,
      selfPatient,
      selfPatientStatus,
      caregiver.error,
      user?.created_at,
    ],
  );

  return {
    identity,
    isResolvingName: isCaregiver && caregiver.isPending && !caregiver.data,
    /**
     * TS-ACCOUNT-STATE-001: when the caregiver name query fails, the hub must
     * say so and offer recovery instead of silently rendering the email in the
     * name's place. (Patient identity comes from the store hydrated at
     * login/bootstrap — it has no failing fetch, and a missing patient record
     * already has its own honest surface: «تکمیل پروفایل».)
     */
    identityLoadFailed:
      isCaregiver &&
      caregiver.isError &&
      !caregiver.data &&
      // A 404 is not a load failure: it means no caregiver record exists yet,
      // and that state's honest surface is «تکمیل پروفایل», not an error.
      (caregiver.error as { status?: number } | null)?.status !== 404,
    retryIdentityLoad: () => {
      void caregiver.refetch();
    },
  };
}
