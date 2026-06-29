import { ReminderDraft } from "../types/reminderDraft.types";

export type ReminderInstance = {
  timestamp: number;
};

export function generateReminderSchedule(
  draft: ReminderDraft,
): ReminderInstance[] {
  if (!draft.schedule) return [];

  const instances: ReminderInstance[] = [];

  const times = draft.schedule.times ?? [];

  const start = new Date(draft.startDate ?? Date.now());

  times.forEach((time) => {
    const date = new Date(start);

    date.setHours(time.hour);
    date.setMinutes(time.minute);

    instances.push({
      timestamp: date.getTime(),
    });
  });

  return instances;
}
