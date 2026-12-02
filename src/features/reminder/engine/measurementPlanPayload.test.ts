import { buildMeasurementPlanPayload } from "./measurementPlanPayload";
import { validateReminderDraft } from "./reminderValidation";
import type { ReminderDraft } from "../types/reminderDraft.types";
const base: ReminderDraft = { targetType: "measurement", recipient: { id: "me", name: "خودم" }, measurementDetails: { definitionId: "def", displayName: "وزن", valueType: "single", unitCode: "kg" }, startDate: "2026-11-01", pattern: "daily", schedule: { times: [{ hour: 8, minute: 30 }, { hour: 20, minute: 0 }] } };
it("translates a daily times list without losing a time", () => {
  expect(buildMeasurementPlanPayload(base, "2026-11-01")).toMatchObject({ frequency_type: "daily", times_of_day: ["08:30:00", "20:00:00"], selected_unit_code: "kg", reminder_enabled: true });
  expect(validateReminderDraft(base).valid).toBe(true);
});
it("preserves the measurement API's Sunday=0 convention", () => {
  expect(buildMeasurementPlanPayload({ ...base, pattern: "weekly", schedule: { times: [{ hour: 8, minute: 0 }], daysOfWeek: [0, 6] } }, "2026-11-01")).toMatchObject({ frequency_type: "specific_weekdays", week_days: [0, 6] });
});
it("sends the actual day interval and one explicit anchor time", () => {
  const draft: ReminderDraft = { ...base, pattern: "everyXDays", schedule: { everyXDays: 7, times: [{ hour: 8, minute: 0 }] } };
  expect(validateReminderDraft(draft).valid).toBe(true);
  expect(buildMeasurementPlanPayload(draft, "2026-11-01")).toMatchObject({ frequency_type: "every_x_days", every_x_days: 7, times_of_day: ["08:00:00"] });
  expect(validateReminderDraft({ ...draft, schedule: { ...draft.schedule, times: [{ hour: 8, minute: 0 }, { hour: 9, minute: 0 }] } }).valid).toBe(true);
});
it("writes an as-needed plan without a reminder", () => {
  const draft: ReminderDraft = { ...base, pattern: "none", schedule: {} };
  expect(validateReminderDraft(draft).valid).toBe(true);
  expect(buildMeasurementPlanPayload(draft, "2026-11-01")).toMatchObject({ frequency_type: "as_needed", reminder_enabled: false });
  expect(buildMeasurementPlanPayload(draft, "2026-11-01").times_of_day).toBeUndefined();
});
it("writes a custom measurement plan payload with custom_name", () => {
  const customDraft: ReminderDraft = {
    targetType: "measurement",
    recipient: { id: "me", name: "خودم" },
    measurementDetails: {
      definitionId: "",
      displayName: "فشار چشم",
      valueType: "single",
      unitCode: "mmHg",
      isCustom: true,
    },
    startDate: "2026-11-01",
    pattern: "daily",
    schedule: { times: [{ hour: 10, minute: 0 }] },
  };
  expect(validateReminderDraft(customDraft).valid).toBe(true);
  expect(buildMeasurementPlanPayload(customDraft, "2026-11-01")).toMatchObject({
    custom_name: "فشار چشم",
    selected_unit_code: "mmHg",
    frequency_type: "daily",
    times_of_day: ["10:00:00"],
    reminder_enabled: true,
  });
});

it("refuses unsupported patterns instead of silently making them daily", () => {
  expect(() => buildMeasurementPlanPayload({ ...base, pattern: "interval" }, "2026-11-01")).toThrow();
});
