import type { ReminderDraft } from "../types/reminderDraft.types";
import { validateReminderDraft } from "./reminderValidation";

function draft(overrides: Partial<ReminderDraft> = {}): ReminderDraft {
  return {
    recipient: { id: "patient-1", name: "مادر" },
    targetType: "medication",
    medicationDetails: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      dose: 1,
      unitLabel: "قرص",
    },
    pattern: "onceDaily",
    schedule: { times: [{ hour: 9, minute: 0 }] },
    startDate: "2026-09-01",
    ...overrides,
  };
}

describe("validateReminderDraft (shared flow truthfulness)", () => {
  it("accepts a complete medication draft", () => {
    expect(validateReminderDraft(draft()).valid).toBe(true);
  });

  it("a medication draft with no medication details can never be valid", () => {
    expect(
      validateReminderDraft(draft({ medicationDetails: undefined })).errors,
    ).toContain("medication_required");
  });

  it("a catalog medication without an id is invalid", () => {
    expect(
      validateReminderDraft(
        draft({
          medicationDetails: {
            medicationName: "متفورمین",
            isCustom: false,
            dose: 1,
            unitLabel: "قرص",
          },
        }),
      ).errors,
    ).toContain("medication_required");
  });

  it("other targets require their target details", () => {
    expect(
      validateReminderDraft(
        draft({
          targetType: "measurement",
          medicationDetails: undefined,
          measurementDetails: undefined,
        }),
      ).errors,
    ).toContain("measurement_required");

    expect(
      validateReminderDraft(
        draft({
          targetType: "activity",
          medicationDetails: undefined,
          activityDetails: undefined,
        }),
      ).errors,
    ).toContain("activity_required");
  });

  it("accepts a named custom measurement but rejects an empty measurement", () => {
    expect(
      validateReminderDraft(
        draft({
          targetType: "measurement",
          medicationDetails: undefined,
          measurementDetails: {
            definitionId: "",
            displayName: "قند خون خانگی",
            unitCode: "mg/dl",
            valueType: "single",
            isCustom: true,
          },
        }),
      ).valid,
    ).toBe(true);

    expect(
      validateReminderDraft(
        draft({
          targetType: "measurement",
          medicationDetails: undefined,
          measurementDetails: {
            definitionId: "",
            displayName: "  ",
            unitCode: "mg/dl",
            valueType: "single",
            isCustom: true,
          },
        }),
      ).errors,
    ).toContain("measurement_required");
  });

  it("accepts a named custom activity but never an empty activity", () => {
    expect(validateReminderDraft(draft({ targetType: "activity", activityDetails: { customName: "پیاده‌روی شخصی", displayName: "پیاده‌روی شخصی", metricType: "completion", unitCode: null } })).valid).toBe(true);
    expect(validateReminderDraft(draft({ targetType: "activity", activityDetails: { customName: "  ", displayName: "", metricType: "completion", unitCode: null } })).errors).toContain("activity_required");
  });

  it("rejects malformed or duplicated times", () => {
    expect(
      validateReminderDraft(
        draft({
          pattern: "twiceDaily",
          schedule: {
            times: [
              { hour: 9, minute: 0 },
              { hour: 9, minute: 0 },
            ],
          },
        }),
      ).errors,
    ).toContain("times_invalid");

    expect(
      validateReminderDraft(
        draft({ schedule: { times: [{ hour: 25, minute: 0 }] } as never }),
      ).errors,
    ).toContain("times_invalid");
  });
});
