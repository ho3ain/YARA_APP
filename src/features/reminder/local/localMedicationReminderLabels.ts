/**
 * Honest Persian lifecycle labels for local-first medication reminders.
 * Sync state and active state are labelled separately on purpose: a
 * reminder can be fully active on this device while still waiting for the
 * server, and the UI must say exactly that.
 */
import { PERSIAN_WEEK } from "../engine/medicationWizardValidation";
import type { LocalMedicationReminderRecord } from "./localMedicationReminder.types";

export function localSyncStateLabel(
  record: LocalMedicationReminderRecord,
): string {
  switch (record.syncState) {
    case "synced":
      return "همگام‌سازی شده";
    case "syncing":
      return "در حال همگام‌سازی";
    case "pending":
      return "ذخیره‌شده روی دستگاه؛ در انتظار همگام‌سازی";
    case "retryable_failure":
      return "همگام‌سازی ناموفق بود؛ خودکار دوباره تلاش می‌شود";
    case "permanent_failure":
      return "ثبت در سرور ناموفق بود؛ نیازمند بررسی";
    case "conflict":
      return "تداخل با نسخهٔ سرور؛ برای ایمنی متوقف شده است";
    case "local_only_cancelled":
      return "فقط روی این دستگاه لغو شده است";
  }
}

export function localNotificationStateLabel(
  record: LocalMedicationReminderRecord,
): string {
  switch (record.notificationState) {
    case "scheduled":
      return "اعلان روی دستگاه زمان‌بندی شده است";
    case "permission_denied":
      return "مجوز اعلان داده نشده است؛ یادآور بدون اعلان فعال است";
    case "unavailable":
      return "اعلان در این نسخه از برنامه در دسترس نیست";
    case "failed":
      return "زمان‌بندی اعلان ناموفق بود؛ دوباره تلاش می‌شود";
    case "not_attempted":
      return "اعلان هنوز زمان‌بندی نشده است";
  }
}

export function localActiveStateLabel(
  record: LocalMedicationReminderRecord,
): string {
  return record.activeState === "active" ? "فعال" : "لغوشده";
}

/** One-line schedule summary from the retained wizard draft. */
export function localScheduleSummary(
  record: LocalMedicationReminderRecord,
): string {
  const draft = record.draft;
  switch (draft.frequencyMode) {
    case "onceDaily":
      return "روزی یک بار";
    case "twiceDaily":
      return "روزی دو بار";
    case "asNeeded":
      return "در صورت نیاز (بدون زمان‌بندی)";
    case "advanced":
      switch (draft.advancedKind) {
        case "interval": {
          const unit =
            draft.interval?.unit === "hour"
              ? "ساعت"
              : draft.interval?.unit === "day"
                ? "روز"
                : "ماه";
          return draft.interval
            ? `هر ${draft.interval.value} ${unit} یک بار`
            : "فاصلهٔ زمانی";
        }
        case "multipleTimes":
          return draft.multipleTimes
            ? `${draft.multipleTimes.timesCount} بار در روز`
            : "چندین بار در روز";
        case "specificDays": {
          const days = draft.specificDays?.days ?? [];
          const labels = PERSIAN_WEEK.filter((day) =>
            days.includes(day.iso),
          ).map((day) => day.label);
          return labels.length ? `روزهای ${labels.join("، ")}` : "روزهای مشخص هفته";
        }
        case "cyclic":
          return draft.cyclic?.onDays !== undefined &&
            draft.cyclic?.offDays !== undefined
            ? `چرخهٔ ${draft.cyclic.onDays} روز مصرف / ${draft.cyclic.offDays} روز توقف`
            : "چرخه‌ای";
        default:
          return "برنامهٔ پیشرفته";
      }
    default:
      return "—";
  }
}
