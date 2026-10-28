/**
 * Local read-model: pre-sync records become real Today occurrences, while
 * synced/cancelled records never duplicate or resurrect doses.
 */
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import {
  getLocalMedicationManagement,
  managementAfterScheduleEdit,
} from "./localMedicationManagement";
import { buildLocalMedicationReminderRecord } from "./localMedicationReminderStore";
import {
  buildLocalMedicationOccurrences,
  buildLocalMedicationOccurrencesForDay,
  nextLocalOccurrence,
  suppressStaleServerOccurrences,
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

  it("uses explicit weekend times only on configured weekend days", () => {
    const base = record();
    const weekend: typeof base = {
      ...base,
      submission: {
        ...base.submission,
        schedule: {
          ...base.submission.schedule,
          weekend_days: ["5", "6"],
          weekend_time_of_day: ["11:00", "23:00"],
        },
      },
    };
    const occurrences = buildLocalMedicationOccurrences(
      [weekend],
      new Date("2026-09-01T00:00:00Z"),
      new Date("2026-09-08T00:00:00Z"),
      new Date("2026-09-01T00:00:00Z"),
    );
    expect(occurrences).toHaveLength(14);
    // 2026-09-04 (Fri, ISO 5) and 2026-09-05 (Sat, ISO 6) use weekend times.
    expect(occurrences[6].due_at).toBe("2026-09-04T07:30:00.000Z");
    expect(occurrences[8].due_at).toBe("2026-09-05T07:30:00.000Z");
    // 2026-09-06 (Sun) is back to regular times.
    expect(occurrences[10].due_at).toBe("2026-09-06T05:30:00.000Z");
  });

  it("segments occurrences by schedule history: old version before, new after", () => {
    const base = record();
    const editedAt = new Date("2026-09-03T00:00:00Z");
    const nextSchedule = {
      ...base.submission.schedule,
      time_of_day: ["10:00"],
      plan_type: "once_daily" as const,
      quantity_per_dose: "1 قرص",
    };
    const edited: typeof base = {
      ...base,
      submission: { ...base.submission, schedule: nextSchedule },
      management: managementAfterScheduleEdit(base, nextSchedule, editedAt),
    };
    const occurrences = buildLocalMedicationOccurrences(
      [edited],
      new Date("2026-09-01T00:00:00Z"),
      new Date("2026-09-05T00:00:00Z"),
      new Date("2026-09-01T00:00:00Z"),
    );
    expect(occurrences.map((o) => o.due_at)).toEqual([
      "2026-09-01T05:30:00.000Z",
      "2026-09-01T17:30:00.000Z",
      "2026-09-02T05:30:00.000Z",
      "2026-09-02T17:30:00.000Z",
      "2026-09-03T06:30:00.000Z",
      "2026-09-04T06:30:00.000Z",
    ]);
  });

  it("marks only post-boundary occurrences as critical", () => {
    const base = record();
    const boundary = "2026-09-02T00:00:00.000Z";
    const toggled: typeof base = {
      ...base,
      management: {
        ...getLocalMedicationManagement(base),
        criticalReminderEnabled: true,
        previousCriticalReminderEnabled: false,
        notificationEffectiveFrom: boundary,
      },
    };
    const occurrences = buildLocalMedicationOccurrences(
      [toggled],
      new Date("2026-09-01T00:00:00Z"),
      new Date("2026-09-03T00:00:00Z"),
      new Date("2026-09-01T00:00:00Z"),
    );
    expect(
      occurrences.map(
        (o) => o.reminder.metadata.critical_reminder_enabled,
      ),
    ).toEqual([false, false, true, true]);
  });
});

describe("suppressStaleServerOccurrences", () => {
  const serverRow = {
    occurrence_id: "srv-1",
    reminder_id: "rem-1",
    patient_id: "patient-1",
    due_at: "2026-09-04T05:30:00.000Z",
    status: "DUE" as const,
    reminder: {
      reminder_id: "rem-1",
      entity_id: "plan-1",
      metadata: { plan_id: "plan-1" },
    },
  };

  it("hides unactioned stale future rows once a local edit superseded them", () => {
    const base = record();
    const editedAt = new Date("2026-09-03T00:00:00Z");
    const nextSchedule = {
      ...base.submission.schedule,
      time_of_day: ["10:00"],
      plan_type: "once_daily" as const,
    };
    const syncedEdited: typeof base = {
      ...base,
      syncState: "synced",
      server: { patientMedicationId: "pm-1", planId: "plan-1" },
      submission: { ...base.submission, schedule: nextSchedule },
      management: managementAfterScheduleEdit(base, nextSchedule, editedAt),
    };
    expect(suppressStaleServerOccurrences([serverRow], [syncedEdited])).toEqual(
      [],
    );
  });

  it("never hides actioned rows or rows before the boundary", () => {
    const base = record();
    const editedAt = new Date("2026-09-03T00:00:00Z");
    const nextSchedule = {
      ...base.submission.schedule,
      time_of_day: ["10:00"],
      plan_type: "once_daily" as const,
    };
    const syncedEdited: typeof base = {
      ...base,
      syncState: "synced",
      server: { patientMedicationId: "pm-1", planId: "plan-1" },
      submission: { ...base.submission, schedule: nextSchedule },
      management: managementAfterScheduleEdit(base, nextSchedule, editedAt),
    };
    const actioned = { ...serverRow, status: "COMPLETED" as const };
    const beforeBoundary = {
      ...serverRow,
      occurrence_id: "srv-2",
      due_at: "2026-09-02T05:30:00.000Z",
    };
    expect(
      suppressStaleServerOccurrences(
        [actioned, beforeBoundary],
        [syncedEdited],
      ),
    ).toHaveLength(2);
  });
});

describe("nextLocalOccurrence", () => {
  it("returns the next dose of the current version after an edit boundary", () => {
    const base = record();
    const editedAt = new Date("2026-09-03T00:00:00Z");
    const nextSchedule = {
      ...base.submission.schedule,
      time_of_day: ["10:00"],
      plan_type: "once_daily" as const,
    };
    const edited: typeof base = {
      ...base,
      submission: { ...base.submission, schedule: nextSchedule },
      management: managementAfterScheduleEdit(base, nextSchedule, editedAt),
    };
    const next = nextLocalOccurrence(edited, new Date("2026-09-03T12:00:00Z"));
    expect(next?.toISOString()).toBe("2026-09-04T06:30:00.000Z");
  });

  it("returns the next hourly-interval dose without a future end date", () => {
    const base = record();
    const hourly: typeof base = {
      ...base,
      submission: {
        ...base.submission,
        schedule: {
          ...base.submission.schedule,
          plan_type: "interval" as const,
          frequency_count: 8,
          frequency_unit: "hour" as const,
          time_of_day: ["09:00"],
          end_date: null,
        },
      },
    };
    const next = nextLocalOccurrence(hourly, new Date("2026-09-01T06:00:00Z"));
    expect(next?.toISOString()).toBe("2026-09-01T13:30:00.000Z");
  });

  it("returns null for a cancelled record", () => {
    const cancelled = { ...record(), activeState: "cancelled" as const };
    expect(nextLocalOccurrence(cancelled, new Date("2026-09-01T00:00:00Z"))).toBeNull();
  });
});

describe("schedule hardening", () => {
  it("segments occurrences across two edits made before any sync", () => {
    const base = record();
    const edit1At = new Date("2026-09-03T00:00:00Z");
    const schedule1 = {
      ...base.submission.schedule,
      time_of_day: ["10:00"],
      plan_type: "once_daily" as const,
    };
    const afterEdit1: typeof base = {
      ...base,
      submission: { ...base.submission, schedule: schedule1 },
      management: managementAfterScheduleEdit(base, schedule1, edit1At),
    };
    const edit2At = new Date("2026-09-05T00:00:00Z");
    const schedule2 = {
      ...schedule1,
      time_of_day: ["12:00"],
      quantity_per_dose: "2 قرص",
    };
    const afterEdit2: typeof base = {
      ...afterEdit1,
      submission: { ...afterEdit1.submission, schedule: schedule2 },
      management: managementAfterScheduleEdit(afterEdit1, schedule2, edit2At),
    };

    const occurrences = buildLocalMedicationOccurrences(
      [afterEdit2],
      new Date("2026-09-01T00:00:00Z"),
      new Date("2026-09-07T00:00:00Z"),
      new Date("2026-09-01T00:00:00Z"),
    );
    expect(occurrences.map((o) => o.due_at)).toEqual([
      "2026-09-01T05:30:00.000Z",
      "2026-09-01T17:30:00.000Z",
      "2026-09-02T05:30:00.000Z",
      "2026-09-02T17:30:00.000Z",
      "2026-09-03T06:30:00.000Z",
      "2026-09-04T06:30:00.000Z",
      "2026-09-05T08:30:00.000Z",
      "2026-09-06T08:30:00.000Z",
    ]);
    // Each segment carries its own version's dose.
    expect(
      occurrences.map((o) => o.reminder.schedule_config?.quantity_per_dose),
    ).toEqual([
      "1 قرص",
      "1 قرص",
      "1 قرص",
      "1 قرص",
      "1 قرص",
      "1 قرص",
      "2 قرص",
      "2 قرص",
    ]);
  });

  it("keeps daily wall-clock times across a DST spring-forward; hourly intervals stay elapsed-time", () => {
    const base = record();
    const daily: typeof base = {
      ...base,
      timezone: "America/New_York",
      submission: {
        ...base.submission,
        schedule: {
          ...base.submission.schedule,
          start_date: "2026-03-06",
          end_date: null,
          plan_type: "once_daily" as const,
          time_of_day: ["09:00"],
        },
      },
    };
    const dailyOccurrences = buildLocalMedicationOccurrences(
      [daily],
      new Date("2026-03-06T00:00:00Z"),
      new Date("2026-03-10T00:00:00Z"),
      new Date("2026-03-06T00:00:00Z"),
    );
    // 09:00 local every day: EST (UTC-5) before 2026-03-08, EDT (UTC-4) after.
    expect(dailyOccurrences.map((o) => o.due_at)).toEqual([
      "2026-03-06T14:00:00.000Z",
      "2026-03-07T14:00:00.000Z",
      "2026-03-08T13:00:00.000Z",
      "2026-03-09T13:00:00.000Z",
    ]);

    const hourly: typeof base = {
      ...daily,
      submission: {
        ...daily.submission,
        schedule: {
          ...daily.submission.schedule,
          plan_type: "interval" as const,
          frequency_count: 8,
          frequency_unit: "hour" as const,
        },
      },
    };
    const hourlyOccurrences = buildLocalMedicationOccurrences(
      [hourly],
      new Date("2026-03-07T00:00:00Z"),
      new Date("2026-03-09T00:00:00Z"),
      new Date("2026-03-07T00:00:00Z"),
    );
    // Every 8 elapsed hours from Mar 6 09:00 EST: the local clock reading
    // shifts after the gap, the elapsed spacing does not.
    expect(hourlyOccurrences.map((o) => o.due_at)).toEqual([
      "2026-03-07T06:00:00.000Z",
      "2026-03-07T14:00:00.000Z",
      "2026-03-07T22:00:00.000Z",
      "2026-03-08T06:00:00.000Z",
      "2026-03-08T14:00:00.000Z",
      "2026-03-08T22:00:00.000Z",
    ]);
  });
});
