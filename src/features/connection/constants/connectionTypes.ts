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

export type ConnectionStatus = "active" | "revoked" | "expired" | "pending" | "suspended";

export const CONNECTION_STATUS_LABELS: Record<ConnectionStatus, string> = {
  active: "دسترسی فعال است",
  revoked: "دسترسی لغو شده است",
  expired: "مدت دسترسی به پایان رسیده است",
  pending: "در انتظار تأیید",
  suspended: "دسترسی موقتاً غیرفعال است",
};

export type ConnectionRequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "expired"
  | "revoked";

export const CONNECTION_REQUEST_STATUS_LABELS: Record<ConnectionRequestStatus, string> = {
  pending: "در انتظار تأیید",
  accepted: "پذیرفته شده",
  rejected: "رد شده",
  expired: "مدت دسترسی به پایان رسیده است",
  revoked: "دسترسی لغو شده است",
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
  | "VIEW_PRESCRIPTIONS"
  // Care Circle completion (spec §6): the rest of the backend's canonical
  // 30-permission vocabulary, so the patient can actually grant the access
  // the companion flows check for. The server normalizes these legacy
  // uppercase ids to its canonical lowercase enum; nothing here invents a
  // permission the backend does not know.
  | "VIEW_PROFILE"
  | "EDIT_PROFILE"
  | "LOG_MEDICATIONS"
  | "MANAGE_MEDICATION_PLAN"
  | "LOG_MEASUREMENTS"
  | "MANAGE_MEASUREMENT_PLAN"
  | "LOG_ACTIVITIES"
  | "MANAGE_ACTIVITY_PLAN"
  | "LOG_SYMPTOMS"
  | "LOG_MOOD"
  | "VIEW_MOOD"
  | "MANAGE_ROUTINES"
  | "MANAGE_REMINDERS"
  | "MANAGE_CARE_TASKS"
  | "BOOK_APPOINTMENTS"
  | "MANAGE_CAREGIVERS"
  | "VIEW_ADHERENCE"
  | "VIEW_REPORTS"
  | "RECEIVE_REMINDERS"
  | "RECEIVE_ALERTS"
  | "RECEIVE_FOLLOWUPS";

export const CONNECTION_PERMISSIONS: {
  id: ConnectionPermission;
  label: string;
  category: "medication" | "reminder" | "measurement" | "activity" | "symptom" | "routine" | "prescription" | "profile" | "tasks" | "insights" | "notifications";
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
  { id: "VIEW_PROFILE", label: "مشاهدهٔ پروفایل", category: "profile" },
  { id: "EDIT_PROFILE", label: "ویرایش پروفایل", category: "profile" },
  { id: "LOG_MEDICATIONS", label: "ثبت مصرف دارو", category: "medication" },
  { id: "MANAGE_MEDICATION_PLAN", label: "مدیریت برنامهٔ دارویی", category: "medication" },
  { id: "LOG_MEASUREMENTS", label: "ثبت اندازه‌گیری", category: "measurement" },
  { id: "MANAGE_MEASUREMENT_PLAN", label: "مدیریت برنامهٔ اندازه‌گیری", category: "measurement" },
  { id: "LOG_ACTIVITIES", label: "ثبت فعالیت", category: "activity" },
  { id: "MANAGE_ACTIVITY_PLAN", label: "مدیریت برنامهٔ فعالیت", category: "activity" },
  { id: "LOG_SYMPTOMS", label: "ثبت علائم", category: "symptom" },
  { id: "LOG_MOOD", label: "ثبت حال‌وهوا", category: "symptom" },
  { id: "VIEW_MOOD", label: "مشاهدهٔ حال‌وهوا", category: "symptom" },
  { id: "MANAGE_ROUTINES", label: "مدیریت روتین‌ها", category: "routine" },
  { id: "MANAGE_REMINDERS", label: "مدیریت یادآورها", category: "reminder" },
  { id: "MANAGE_CARE_TASKS", label: "مدیریت وظایف مراقبتی", category: "tasks" },
  { id: "BOOK_APPOINTMENTS", label: "رزرو نوبت", category: "tasks" },
  { id: "MANAGE_CAREGIVERS", label: "مدیریت همراهان", category: "profile" },
  { id: "VIEW_ADHERENCE", label: "مشاهدهٔ نظم درمان", category: "insights" },
  { id: "VIEW_REPORTS", label: "مشاهدهٔ گزارش‌ها", category: "insights" },
  { id: "RECEIVE_REMINDERS", label: "دریافت یادآورها", category: "notifications" },
  { id: "RECEIVE_ALERTS", label: "دریافت هشدارها", category: "notifications" },
  { id: "RECEIVE_FOLLOWUPS", label: "دریافت پیگیری‌ها", category: "notifications" },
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
  "VIEW_MEASUREMENTS",
];

export const CONNECTION_CODE_TTL_SECONDS = 10 * 60; // 10 minutes

/**
 * Human label for a permission id in ANY wire form. The API contract speaks
 * snake_case (`view_medications`) while the catalog keys are UPPER_SNAKE —
 * users must only ever see the Persian label, never a technical slug.
 */
export function permissionLabel(id: string): string {
  const normalized = id.trim().toUpperCase();
  return CONNECTION_PERMISSIONS.find((cp) => cp.id === normalized)?.label ?? id;
}

/** True when the set contains a permission, whatever case the wire used. */
export function hasPermission(permissions: readonly string[], id: string): boolean {
  const normalized = id.trim().toUpperCase();
  return permissions.some((p) => p.trim().toUpperCase() === normalized);
}

/** User-facing category labels for the permission catalog. */
export const PERMISSION_CATEGORY_LABELS: Record<string, string> = {
  medication: "داروها",
  measurement: "اندازه‌گیری‌ها",
  activity: "فعالیت‌ها",
  symptom: "خلق‌وخو و علائم",
  routine: "روتین‌ها",
  reminder: "یادآورها",
  prescription: "نسخه‌ها",
  tasks: "وظایف مراقبتی",
  insights: "گزارش‌ها",
  profile: "پروفایل و همراهان",
  notifications: "اعلان‌ها",
};

/** Display order for permission categories on patient-facing surfaces. */
export const PERMISSION_CATEGORY_ORDER = [
  "medication",
  "measurement",
  "activity",
  "symptom",
  "routine",
  "reminder",
  "prescription",
  "tasks",
  "insights",
  "profile",
  "notifications",
] as const;

export type PermissionCapability = "view" | "log" | "edit" | "manage" | "receive";

/**
 * What a permission lets the companion DO, in patient language. VIEW never
 * implies LOG, LOG never implies MANAGE — the prefixes stay distinct here
 * exactly as the backend enforces them.
 */
export function permissionCapability(id: string): PermissionCapability {
  const normalized = id.trim().toUpperCase();
  if (normalized.startsWith("VIEW_")) return "view";
  if (normalized.startsWith("LOG_")) return "log";
  if (normalized.startsWith("MANAGE_")) return "manage";
  if (normalized.startsWith("RECEIVE_")) return "receive";
  return "edit";
}

export const PERMISSION_CAPABILITY_LABELS: Record<PermissionCapability, string> = {
  view: "مشاهدهٔ اطلاعات",
  log: "ثبت اطلاعات",
  edit: "ثبت و ویرایش اطلاعات",
  manage: "مدیریت برنامه",
  receive: "دریافت اعلان",
};

export const PERMISSION_CAPABILITY_DESCRIPTIONS: Record<PermissionCapability, string> = {
  view: "همراه می‌تواند اطلاعات این بخش را ببیند.",
  log: "همراه می‌تواند اطلاعات جدیدی از طرف شما ثبت کند.",
  edit: "همراه می‌تواند اطلاعات این بخش را ثبت و ویرایش کند.",
  manage: "همراه می‌تواند برنامهٔ مربوط به این بخش را مدیریت کند.",
  receive: "همراه اعلان‌های مربوط به این بخش را دریافت می‌کند.",
};

export type AccessTier = "full" | "limited" | "view_only" | "none";

/**
 * 3-tier access classification:
 *   - full: all core management/log/view capabilities active (or >= 10 permissions)
 *   - limited: has write/log/manage capabilities, but not 100% full
 *   - view_only: only viewing permissions (no log or manage capabilities)
 *   - none: empty permissions
 */
export function getAccessTier(permissions: readonly string[]): AccessTier {
  if (!permissions || permissions.length === 0) return "none";

  const upper = permissions.map((p) => p.trim().toUpperCase());
  const hasLog = upper.some((p) => p.startsWith("LOG_") || p.startsWith("EDIT_"));
  const hasManage = upper.some((p) => p.startsWith("MANAGE_"));
  const hasView = upper.some((p) => p.startsWith("VIEW_"));

  const hasCoreManage = upper.includes("MANAGE_MEDICATION_PLAN") || upper.includes("MANAGE_CARE_TASKS") || upper.includes("MANAGE_MEDICATIONS");
  const hasCoreLog = upper.includes("LOG_MEDICATIONS") || upper.includes("LOG_MEDICATION_TAKEN");
  const hasCoreView = upper.includes("VIEW_MEDICATIONS");

  if (permissions.length >= 10 || (hasCoreManage && hasCoreLog && hasCoreView)) {
    return "full";
  }
  if (hasLog || hasManage) {
    return "limited";
  }
  if (hasView) {
    return "view_only";
  }
  return "limited";
}
