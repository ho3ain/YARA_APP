import { filterStaleTreatmentServerOccurrences, buildLocalTreatmentPlanOccurrences } from "@/src/features/treatment/utils/treatmentOccurrences";
import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import type { TreatmentPlanItem } from "@/src/features/treatment/state/treatmentPlanStore";

describe("todayTreatmentSync", () => {
  it("suppresses orphan measurement occurrences from server when no matching plan exists in treatment", () => {
    const serverOccurrences: ReminderOccurrence[] = [
      {
        occurrence_id: "occ-dummy-respiratory",
        reminder_id: "rem-dummy-1",
        patient_id: "patient-1",
        due_at: "2026-11-09T08:00:00.000Z",
        status: "DUE",
        reminder: {
          entity_type: "measurement_plan",
          entity_id: "server-plan-respiratory",
          metadata: {
            title: "تعداد تنفس در دقیقه",
            measurement_name: "تعداد تنفس در دقیقه",
          },
        },
      },
    ];

    const plans: TreatmentPlanItem[] = []; // No measurement plans registered
    const customMeasurements: any[] = [];
    const deletedPlanIds: string[] = [];
    const deletedPlanTitles: string[] = [];

    const result = filterStaleTreatmentServerOccurrences(
      serverOccurrences,
      plans,
      customMeasurements,
      deletedPlanIds,
      deletedPlanTitles,
    );

    // Should suppress the orphan respiratory measurement
    expect(result.length).toBe(0);
  });

  it("keeps measurement occurrence if matching plan exists in treatment", () => {
    const serverOccurrences: ReminderOccurrence[] = [
      {
        occurrence_id: "occ-glucose",
        reminder_id: "rem-glucose-1",
        patient_id: "patient-1",
        due_at: "2026-11-09T08:00:00.000Z",
        status: "DUE",
        reminder: {
          entity_type: "measurement_plan",
          entity_id: "plan-glucose-1",
          metadata: {
            title: "قند خون ناشتا",
            measurement_name: "قند خون ناشتا",
          },
        },
      },
    ];

    const plans: TreatmentPlanItem[] = [
      {
        id: "plan-glucose-1",
        sectionId: "measurement",
        title: "قند خون ناشتا",
        unitCode: "mg/dL",
        createdAt: "2026-11-09T00:00:00.000Z",
      },
    ];

    const result = filterStaleTreatmentServerOccurrences(
      serverOccurrences,
      plans,
      [],
      [],
      [],
    );

    expect(result.length).toBe(1);
    expect(result[0].occurrence_id).toBe("occ-glucose");
  });

  it("generates local occurrences for registered treatment plans across all sections", () => {
    const plans: TreatmentPlanItem[] = [
      {
        id: "plan-act-1",
        sectionId: "activities",
        title: "پیاده‌روی روزانه",
        unitCode: "دقیقه",
        times: ["08:00", "18:00"],
        createdAt: "2026-11-09T00:00:00.000Z",
      },
      {
        id: "plan-meas-1",
        sectionId: "measurement",
        title: "فشار خون",
        unitCode: "mmHg",
        times: ["09:00"],
        createdAt: "2026-11-09T00:00:00.000Z",
      },
    ];

    const day = new Date("2026-11-09T00:00:00.000Z");
    const now = new Date("2026-11-09T07:00:00.000Z");

    const occurrences = buildLocalTreatmentPlanOccurrences(plans, day, now);

    expect(occurrences.length).toBe(3); // 2 for activity + 1 for measurement
    expect(occurrences.some((o) => o.reminder?.title === "پیاده‌روی روزانه")).toBe(true);
    expect(occurrences.some((o) => o.reminder?.title === "فشار خون")).toBe(true);
  });
});
