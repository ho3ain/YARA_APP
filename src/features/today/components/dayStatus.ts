/**
 * Day status for the Today day-status popup (FEAT-002 T-11 / D-5).
 *
 * The status values are the backend's lowercase day-status vocabulary; the
 * copy is the owner-approved Persian wording for each variant (D-5). The
 * resolution is a pure function of the day's real occurrence counts — the
 * same server data the cards render — never invented state.
 */
export type DayStatus =
  | "all_done"
  | "partial"
  | "none_scheduled"
  | "missed"
  | "pending";

export interface DayStatusCounts {
  total: number;
  completed: number;
  missed: number;
}

/**
 * Priority: nothing scheduled → missed items present → everything done →
 * partly done → still pending. A missed item outranks "partly done" so the
 * popup never celebrates a day that already lost a dose.
 */
export function resolveDayStatus({
  total,
  completed,
  missed,
}: DayStatusCounts): DayStatus {
  if (total <= 0) return "none_scheduled";
  if (missed > 0) return "missed";
  if (completed >= total) return "all_done";
  if (completed > 0) return "partial";
  return "pending";
}

/** Owner-approved status copy (FEAT-002 D-5). */
export const DAY_STATUS_COPY_FA: Record<DayStatus, string> = {
  all_done: "همه داروهای امروز مصرف شد.",
  partial: "بخشی از داروهای امروز باقی مانده است.",
  none_scheduled: "امروز داروی برنامه‌ریزی‌شده‌ای ندارید.",
  missed: "برخی موارد از دست رفته‌اند. در صورت نیاز با پزشک خود مشورت کنید.",
  pending: "داروهای باقی‌مانده امروز را در زمان خود مصرف کنید.",
};
