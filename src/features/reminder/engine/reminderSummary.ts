import { ReminderDraft } from "../types/reminderDraft.types";

export function buildReminderSummary(draft: ReminderDraft): string {
  if (!draft.pattern) return "";

  switch (draft.pattern) {
    case "onceDaily":
      return "روزی یکبار";

    case "twiceDaily":
      return "روزی دوبار";

    case "interval":
      return `هر ${draft.schedule?.intervalHours} ساعت`;

    case "weekly":
      return "روزهای مشخص هفته";

    case "cyclic":
      return "الگوی چرخه‌ای";

    default:
      return "";
  }
}
