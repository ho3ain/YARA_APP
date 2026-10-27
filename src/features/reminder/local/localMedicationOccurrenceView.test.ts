/**
 * Local read-model: pre-sync records become real Today occurrences, while
 * synced/cancelled records never duplicate or resurrect doses.
 */
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import { buildLocalMedicationReminderRecord } from "./localMedicationReminderStore";
import {
  buildLocalMedicationOccurrences,
  buildLocalMedicationOccurrencesForDay,
} from "./localMedicationOccurrenceView";

function draft(): MedicationWizardDraft {
  return {
    ...createInitialWizardDraft(),
    medication: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    },
    recipient: { name: "من", isSelf: true },
    frequencyMode: "twiceDaily",
    startDate: "2026-09-01",
    times: ["09:00", "21:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
  };
}

function record() {
  return buildLocalMedicationReminderRecord({
    draft: draft(),
    ownerUserId: "user-1",
    subjectPatientId: "patient-1",
    timezone: "Asia/Tehran",
    ids: {
      localId: "11111111-1111-4111-8111-111111111111",
      patientMedicationClientId: "22222222-2222-4222-8222-222222222222",
      planClientId: "33333333-3333-4333-8333-333333333333",
    },
  });
}

describe("buildLocalMedicationOccurrences", () => {
  it("projects a pending record into deterministic Today occurrences", () => {
    const occurrences = buildLocalMedicationOccurrencesForDay(
      [record()],
      new Date("2026-09-01T12:00:00+03:30"),
      new Date("2026-09-01T12:00:00+03:30"),
    );
    expect(occurrences).toHaveLength(2);
    expect(occurrences[0].due_at).toBe("2026-09-01T05:30:00.000Z");
    expect(occurrences[0].occurrence_id).toBe(
      "local-11111111-1111-4111-8111-111111111111-1788240600000",
    );
    expect(occurrences[0].reminder.entity.medication.name).toBe("متفورمین");
    expect(occurrences[0].reminder.metadata.sync_state).toBe("pending");
  });

  it("reflects a locally completed dose", () => {
    const withAction = {
      ...record(),
      occurrenceActions: {
        "2026-09-01T05:30:00.000Z": {
          status: "completed" as const,
          actionedAt: "2026-09-01T05:35:00.000Z",
          syncState: "pending" as const,
        },
      },
    };
    const [first] = buildLocalMedicationOccurrences(
      [withAction],
      new Date("2026-09-01T00:00:00Z"),
      new Date("2026-09-02T00:00:00Z"),
      new Date("2026-09-01T06:00:00Z"),
    );
    expect(first.status).toBe("COMPLETED");
    expect(first.actioned_at).toBe("2026-09-01T05:35:00.000Z");
  });

  it("synced and cancelled records emit no local twins", () => {
    const synced = {
      ...record(),
      syncState: "synced" as const,
      server: { patientMedicationId: "pm-1", planId: "plan-1" },
    };
    const cancelled = { ...record(), activeState: "cancelled" as const };
    expect(
      buildLocalMedicationOccurrences(
        [synced, cancelled],
        new Date("2026-09-01T00:00:00Z"),
        new Date("2026-09-08T00:00:00Z"),
      ),
    ).toEqual([]);
  });
});
