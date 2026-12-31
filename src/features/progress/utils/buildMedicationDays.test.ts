import {
  adherenceToDotStatus,
  buildMedicationDays,
  matchesMedicationEvent,
  medicationDayKeys,
  occurrenceToDotStatus,
  weekdayShortLabelFa,
} from "./buildMedicationDays";
import type { ProgressDayGroup } from "@/src/lib/api/endpoints/progress";

describe("buildMedicationDays", () => {
  it("uses subject-local backend day keys and Jalali weekdays, never UTC midnight", () => {
    // 2026-05-10 20:30 UTC is 2026-05-11 00:00 in Asia/Tehran (+03:30).
    const keys = medicationDayKeys("2026-05-11", 7);
    expect(keys).toHaveLength(7);
    expect(keys[keys.length - 1]).toBe("2026-05-11");
    expect(keys[0]).toBe("2026-05-05");
    expect(weekdayShortLabelFa("2026-05-11")).toBe("د"); // دوشنبه
    expect(weekdayShortLabelFa("2026-05-09")).toBe("ش"); // شنبه
  });

  it("clamps the window to the backend range when shorter than 7 days", () => {
    expect(medicationDayKeys("2026-05-11", 7, "2026-05-09")).toEqual([
      "2026-05-09",
      "2026-05-10",
      "2026-05-11",
    ]);
  });

  it("maps lower-case backend statuses including late and skipped", () => {
    expect(adherenceToDotStatus({ code: "taken", tone: "positive" })).toBe("taken");
    expect(adherenceToDotStatus({ code: "late", tone: "warning" })).toBe("taken");
    expect(adherenceToDotStatus({ code: "missed", tone: "danger" })).toBe("missed");
    expect(adherenceToDotStatus({ code: "skipped", tone: "neutral" })).toBe("missed");
    expect(adherenceToDotStatus({ code: "pending", tone: "info" })).toBeNull();
    expect(adherenceToDotStatus(undefined)).toBeNull();
    expect(occurrenceToDotStatus("COMPLETED")).toBe("taken");
    expect(occurrenceToDotStatus("SKIPPED")).toBe("missed");
    expect(occurrenceToDotStatus("DUE")).toBeNull();
  });

  it("matches renamed medications by authoritative patient_medication_id", () => {
    const event = {
      id: "adherence-uuid-1",
      title: "متفورمین",
      fields: [],
      patient_medication_id: "pm-1",
    };
    expect(matchesMedicationEvent(event, "pm-1", "قرص قند صبح")).toBe(true);
    expect(matchesMedicationEvent(event, "pm-2", "قرص قند صبح")).toBe(false);
    // Word-boundary matching avoids «متفورمین» wrongly matching «متفورمین ۵۰۰».
    expect(
      matchesMedicationEvent(
        { id: "x", title: "متفورمین ۵۰۰", fields: [] },
        "pm-2",
        "متفورمین",
      ),
    ).toBe(false);
  });

  it("resolves today from live occurrences and past days from adherence events", () => {
    const days: ProgressDayGroup[] = [
      {
        day_key: "2026-05-10",
        event_count: 2,
        events: [
          {
            id: "a1",
            tab: "medications",
            kind: "medication_dose",
            title: "متفورمین",
            at: "2026-05-10T05:00:00.000Z",
            day_key: "2026-05-10",
            time: "08:30",
            patient_medication_id: "pm-1",
            status: { code: "late", label: "با تأخیر مصرف شد", tone: "warning" },
            fields: [],
          },
        ],
      },
    ];

    const points = buildMedicationDays({
      dayKeys: ["2026-05-09", "2026-05-10", "2026-05-11"],
      todayDayKey: "2026-05-11",
      pmId: "pm-1",
      pmName: "متفورمین",
      adherenceDays: days,
      todayOccurrences: [
        {
          reminder_id: "rem-1",
          reminder: { entity_id: "pm-1", title: "متفورمین" },
          status: "COMPLETED",
        },
      ],
    });

    expect(points.map((p) => p.status)).toEqual(["empty", "taken", "taken"]);
    expect(points[2].isToday).toBe(true);
  });

  it("aggregates multiple doses for the same day: one taken wins over one missed", () => {
    const points = buildMedicationDays({
      dayKeys: ["2026-05-11"],
      todayDayKey: "2026-05-11",
      pmId: "pm-1",
      pmName: "متفورمین",
      adherenceDays: [],
      todayOccurrences: [
        { reminder: { entity_id: "pm-1" }, status: "COMPLETED" },
        { reminder: { entity_id: "pm-1" }, status: "MISSED" },
      ],
    });
    expect(points[0].status).toBe("taken");
  });

  it("keeps today pending when no dose is completed or skipped", () => {
    const points = buildMedicationDays({
      dayKeys: ["2026-05-11"],
      todayDayKey: "2026-05-11",
      pmId: "pm-1",
      pmName: "متفورمین",
      adherenceDays: [],
      todayOccurrences: [{ reminder: { entity_id: "pm-1" }, status: "DUE" }],
    });
    expect(points[0].status).toBe("pending");
    expect(points[0].dayLabel).toBe("د");
  });
});
