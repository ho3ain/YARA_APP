import { toPersianDigits } from "@/src/utils/digits";

import { ReminderDraft } from "../types/reminderDraft.types";
import { WEEKDAYS } from "../forms/utils/weekday.helpers";
import { timeOfDayToTimeString } from "../forms/utils/draftPatternMapping";

function formatTime(time?: { hour: number; minute: number }): string {
  const raw = timeOfDayToTimeString(time);
  return raw ? toPersianDigits(raw) : "";
}

/**
 * Human Persian summary of the ACTUAL schedule held in the draft. The review
 * screen is the trust boundary: this reflects only values the user entered
 * (or the visible seeded times) — nothing is inferred or invented.
 */
export function buildReminderSummary(draft: ReminderDraft): string {
  if (!draft.pattern) return "";

  const times = draft.schedule?.times ?? [];
  const timeSuffix =
    times.length > 0
      ? `، ساعت ${times.map(t => formatTime(t)).join(" و ")}`
      : "";

  switch (draft.pattern) {
    case "none":
      return "در صورت نیاز، بدون یادآور";

    case "daily":
      return `هر روز${timeSuffix}`;

    case "everyXDays":
      return `هر ${toPersianDigits(draft.schedule?.everyXDays ?? 0)} روز${timeSuffix}`;

    case "onceDaily":
      return `روزی یکبار${timeSuffix}`;

    case "twiceDaily":
      return `روزی دوبار${timeSuffix}`;

    case "interval":
      return `هر ${draft.schedule?.intervalHours} ساعت`;

    case "weekly": {
      const days = draft.schedule?.daysOfWeek ?? [];
      if (days.length === 0) return "روزهای مشخص هفته";
      const dayNames = WEEKDAYS.filter(w => days.includes(w.id)).map(
        w => w.label,
      );
      return `هفته‌ای در روزهای ${dayNames.join("، ")}${timeSuffix}`;
    }

    case "cyclic":
      return "الگوی چرخه‌ای";

    default:
      return "";
  }
}
