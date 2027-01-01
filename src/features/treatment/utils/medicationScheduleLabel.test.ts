import type { MedicationPlanResponse } from "@/src/lib/api/endpoints/medication";

import {
  dosageUnitWordFa,
  formatClockFa,
  formatMedicationPlanScheduleFa,
  formatPlanFrequencyFa,
  formatRemainingCountFa,
} from "./medicationScheduleLabel";

function plan(overrides: Partial<MedicationPlanResponse>): MedicationPlanResponse {
  return {
    plan_id: "plan-1",
    patient_medication_id: "pm-1",
    start_date: "2026-10-01",
    plan_type: "ONCE_DAILY",
    ...overrides,
  };
}

describe("formatClockFa", () => {
  it("prints a 24h value as a Persian clock with its day part", () => {
    expect(formatClockFa("08:00")).toBe("۰۸:۰۰ صبح");
    // dayPartLabelFa is the app's single day-part vocabulary:
    // 5–12 صبح، 12–17 بعدازظهر، 17–21 عصر، otherwise شب.
    expect(formatClockFa("20:30")).toBe("۲۰:۳۰ عصر");
    expect(formatClockFa("22:30")).toBe("۲۲:۳۰ شب");
    expect(formatClockFa("13:00")).toBe("۱۳:۰۰ بعدازظهر");
    expect(formatClockFa("04:00")).toBe("۰۴:۰۰ شب");
  });

  it("returns null rather than inventing a time for junk input", () => {
    expect(formatClockFa(undefined)).toBeNull();
    expect(formatClockFa("")).toBeNull();
    expect(formatClockFa("8 صبح")).toBeNull();
    expect(formatClockFa("24:00")).toBeNull();
    expect(formatClockFa("12:75")).toBeNull();
  });
});

describe("formatPlanFrequencyFa", () => {
  it("covers every plan type the backend accepts", () => {
    expect(formatPlanFrequencyFa(plan({ plan_type: "ONCE_DAILY" }))).toBe("روزانه");
    expect(formatPlanFrequencyFa(plan({ plan_type: "DAILY" }))).toBe("روزانه");
    expect(formatPlanFrequencyFa(plan({ plan_type: "TWICE_DAILY" }))).toBe(
      "روزی دو بار",
    );
    expect(
      formatPlanFrequencyFa(plan({ plan_type: "MULTIPLE_TIMES", frequency_count: 3 })),
    ).toBe("روزی ۳ بار");
    expect(
      formatPlanFrequencyFa(
        plan({ plan_type: "INTERVAL", frequency_count: 2, frequency_unit: "DAY" }),
      ),
    ).toBe("هر ۲ روز یک‌بار");
    expect(formatPlanFrequencyFa(plan({ plan_type: "SPECIFIC_DAYS" }))).toBe(
      "روزهای مشخص هفته",
    );
    expect(
      formatPlanFrequencyFa(
        plan({ plan_type: "CYCLIC", cycle_on_days: 5, cycle_off_days: 2 }),
      ),
    ).toBe("۵ روز مصرف / ۲ روز توقف");
    expect(formatPlanFrequencyFa(plan({ plan_type: "AS_NEEDED" }))).toBe(
      "در صورت نیاز",
    );
  });

  it("returns null for a plan type this client does not know", () => {
    expect(formatPlanFrequencyFa(plan({ plan_type: "SOMETHING_NEW" }))).toBeNull();
  });
});

describe("formatMedicationPlanScheduleFa", () => {
  it("joins frequency and times into one readable line", () => {
    expect(
      formatMedicationPlanScheduleFa(plan({ time_of_day: ["08:00"] })),
    ).toBe("روزانه، ۰۸:۰۰ صبح");
  });

  it("shows at most two times", () => {
    expect(
      formatMedicationPlanScheduleFa(
        plan({ plan_type: "MULTIPLE_TIMES", frequency_count: 3, time_of_day: ["08:00", "14:00", "20:00"] }),
      ),
    ).toBe("روزی ۳ بار، ۰۸:۰۰ صبح و ۱۴:۰۰ بعدازظهر");
  });

  it("falls back to the frequency alone when there are no times", () => {
    expect(formatMedicationPlanScheduleFa(plan({ time_of_day: [] }))).toBe("روزانه");
  });

  it("returns null when the plan carries no usable schedule", () => {
    expect(formatMedicationPlanScheduleFa(null)).toBeNull();
    expect(formatMedicationPlanScheduleFa(undefined)).toBeNull();
    expect(
      formatMedicationPlanScheduleFa(plan({ plan_type: "UNKNOWN", time_of_day: [] })),
    ).toBeNull();
  });
});

describe("dosage units and remaining counts", () => {
  it("reads the catalog dosage form, never guessing a form", () => {
    expect(dosageUnitWordFa("TABLET, FILM COATED")).toBe("قرص");
    expect(dosageUnitWordFa("CAPSULE, GELATIN COATED")).toBe("کپسول");
    expect(dosageUnitWordFa("INJECTION, SUSPENSION")).toBe("ویال");
    expect(dosageUnitWordFa("DROPS")).toBe("قطره");
    expect(dosageUnitWordFa(null)).toBeNull();
    expect(dosageUnitWordFa("SOMETHING ELSE")).toBeNull();
    expect(dosageUnitWordFa("CREAM")).toBe("کرم");
    expect(dosageUnitWordFa("OINTMENT")).toBe("پماد");
  });

  it("prints the remaining stock with Persian digits and the real unit", () => {
    expect(formatRemainingCountFa(29, "TABLET")).toBe("۲۹ قرص باقی‌مانده");
    expect(formatRemainingCountFa(0, "CAPSULE")).toBe("۰ کپسول باقی‌مانده");
    expect(formatRemainingCountFa(7, null)).toBe("۷ باقی‌مانده");
  });
});
