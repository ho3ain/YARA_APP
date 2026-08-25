/**
 * Connection System constants — Phase 2 v3.
 *
 * V1: only CAREGIVER is exposed in the UI.
 * V1.1+: DOCTOR, PHARMACY, FAMILY_MEMBER, CLINIC, TREATMENT_TEAM.
 *
 * These enums are SHARED with Backend (OpenAPI v1.1.0).
 */

export type ConnectionType =
  | "caregiver"
  | "doctor"
  | "pharmacy"
  | "family_member"
  | "clinic"
  | "treatment_team";

export const V1_ENABLED_CONNECTION_TYPES: ConnectionType[] = ["caregiver"];

export const CONNECTION_TYPE_LABELS: Record<ConnectionType, string> = {
  caregiver: "مراقب",
  doctor: "پزشک",
  pharmacy: "داروخانه",
  family_member: "عضو خانواده",
  clinic: "کلینیک",
  treatment_team: "تیم درمان",
};

export type ConnectionStatus = "active" | "revoked";

export const CONNECTION_STATUS_LABELS: Record<ConnectionStatus, string> = {
  active: "فعال",
  revoked: "لغو شده",
};

export type ConnectionRequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "expired"
  | "revoked";

export const CONNECTION_REQUEST_STATUS_LABELS: Record<ConnectionRequestStatus, string> = {
  pending: "در انتظار",
  accepted: "پذیرفته شده",
  rejected: "رد شده",
  expired: "منقضی شده",
  revoked: "لغو شده",
};

// ============== Permissions ==============
/**
 * Canonical permission enum — matches Backend OpenAPI v1.0.0.
 * Frontend MUST NOT invent new permissions.
 */
export type ConnectionPermission =
  | "VIEW_ROUTINES"
  | "EDIT_ROUTINES"
  | "VIEW_MEDICATIONS"
  | "EDIT_MEDICATIONS"
  | "VIEW_SYMPTOMS"
  | "EDIT_SYMPTOMS"
  | "VIEW_ACTIVITIES"
  | "EDIT_ACTIVITIES"
  | "VIEW_MEASUREMENTS"
  | "EDIT_MEASUREMENTS"
  | "VIEW_REMINDERS"
  | "EDIT_REMINDERS"
  | "VIEW_PRESCRIPTIONS";

export const CONNECTION_PERMISSIONS: {
  id: ConnectionPermission;
  label: string;
  category: "medication" | "reminder" | "measurement" | "activity" | "symptom" | "routine" | "prescription";
}[] = [
  { id: "VIEW_MEDICATIONS", label: "مشاهده داروها", category: "medication" },
  { id: "EDIT_MEDICATIONS", label: "ویرایش داروها", category: "medication" },
  { id: "VIEW_REMINDERS", label: "مشاهده یادآورها", category: "reminder" },
  { id: "EDIT_REMINDERS", label: "ویرایش یادآورها", category: "reminder" },
  { id: "VIEW_MEASUREMENTS", label: "مشاهده اندازه‌گیری‌ها", category: "measurement" },
  { id: "EDIT_MEASUREMENTS", label: "ویرایش اندازه‌گیری‌ها", category: "measurement" },
  { id: "VIEW_ACTIVITIES", label: "مشاهده فعالیت‌ها", category: "activity" },
  { id: "EDIT_ACTIVITIES", label: "ویرایش فعالیت‌ها", category: "activity" },
  { id: "VIEW_SYMPTOMS", label: "مشاهده علائم", category: "symptom" },
  { id: "EDIT_SYMPTOMS", label: "ویرایش علائم", category: "symptom" },
  { id: "VIEW_ROUTINES", label: "مشاهده روتین‌ها", category: "routine" },
  { id: "EDIT_ROUTINES", label: "ویرایش روتین‌ها", category: "routine" },
  { id: "VIEW_PRESCRIPTIONS", label: "مشاهده نسخه‌ها", category: "prescription" },
];

// ============== Requester Identity (Lookup response) ==============
export type RequesterIdentity = {
  display_name: string;
  avatar_url?: string;
  account_type: "patient" | "caregiver" | "doctor" | "pharmacy";
};

// ============== Defaults ==============
export const DEFAULT_CONNECTION_PERMISSIONS: ConnectionPermission[] = [
  "VIEW_MEDICATIONS",
  "VIEW_REMINDERS",
];

export const CONNECTION_CODE_TTL_SECONDS = 10 * 60; // 10 minutes
