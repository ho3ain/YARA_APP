/**
 * medicationPlanMapper — the FE→BE contract translator.
 *
 * These tests pin down EXACTLY what the backend receives for each wizard
 * selection (the backend re-validates and generates occurrences — the
 * mapper never computes a schedule itself).
 */
import {
  buildInventoryPayload,
  buildPatientMedicationPayload,
  buildSchedulePayload,
  doseString,
  newIdempotencyKey,
  scopedIdempotencyKey,
} from "./medicationPlanMapper";
import {
  createInitialWizardDraft,
  MedicationWizardDraft,
} from "../types/medicationWizard.types";

function draft(overrides: Partial<MedicationWizardDraft>): MedicationWizardDraft {
  return {
    ...createInitialWizardDraft(),
    medication: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    },
    startDate: "2026-09-01",
    ...overrides,
  };
}

describe("buildSchedulePayload", () => {
  it("maps onceDaily -> once_daily with its single time", () => {
    const p = buildSchedulePayload(
      draft({ frequencyMode: "onceDaily", times: ["08:30"] }),
    )!;
    expect(p).toEqual({
      plan_type: "once_daily",
      start_date: "2026-09-01",
      // Full-replacement payload: explicit nulls clear a previous bound /
      // weekend override on update instead of leaving stale fields behind.
      end_date: null,
      weekend_days: null,
      weekend_time_of_day: null,
      time_of_day: ["08:30"],
      quantity_per_dose: "1 قرص",
    });
  });

  it("maps twiceDaily -> twice_daily with BOTH explicit times", () => {
    const p = buildSchedulePayload(
      draft({ frequencyMode: "twiceDaily", times: ["09:00", "21:00"] }),
    )!;
    expect(p.plan_type).toBe("twice_daily");
    expect(p.time_of_day).toEqual(["09:00", "21:00"]);
  });

  it("maps asNeeded (PRN) -> as_needed WITHOUT any times or start date", () => {
    const p = buildSchedulePayload(
      draft({ frequencyMode: "asNeeded", times: [] }),
    )!;
    expect(p).toEqual({
      plan_type: "as_needed",
      end_date: null,
      quantity_per_dose: "1 قرص",
    });
    expect(p.start_date).toBeUndefined();
    expect(p.time_of_day).toBeUndefined();
  });

  it("maps advanced/interval with unit + count", () => {
    const p = buildSchedulePayload(
      draft({
        frequencyMode: "advanced",
        advancedKind: "interval",
        interval: { unit: "hour", value: 8 },
        times: ["08:00"],
      }),
    )!;
    expect(p.plan_type).toBe("interval");
    expect(p.frequency_count).toBe(8);
    expect(p.frequency_unit).toBe("hour");
    expect(p.time_of_day).toEqual(["08:00"]);
  });

  it("maps advanced/multipleTimes -> multiple_times_daily with N times", () => {
    const p = buildSchedulePayload(
      draft({
        frequencyMode: "advanced",
        advancedKind: "multipleTimes",
        multipleTimes: { timesCount: 5 },
        times: ["06:00", "10:00", "14:00", "18:00", "22:00"],
      }),
    )!;
    expect(p.plan_type).toBe("multiple_times_daily");
    expect(p.time_of_day).toHaveLength(5);
  });

  it("maps advanced/specificDays with sorted ISO weekdays and every explicit time", () => {
    const p = buildSchedulePayload(
      draft({
        frequencyMode: "advanced",
        advancedKind: "specificDays",
        specificDays: { days: ["5", "1", "3"], timesCount: 2 }, // Fri, Mon, Wed
        times: ["21:00", "09:30"],
      }),
    )!;
    expect(p.plan_type).toBe("specific_days");
    expect(p.specific_days).toEqual(["1", "3", "5"]);
    expect(p.time_of_day).toEqual(["09:30", "21:00"]);
  });

  it("never sends stale times beyond the selected pattern", () => {
    const p = buildSchedulePayload(
      draft({
        frequencyMode: "onceDaily",
        times: ["08:30", "20:00"],
      }),
    )!;
    expect(p.time_of_day).toEqual(["08:30"]);
  });

  it("maps advanced/cyclic 21/7 verbatim (a 28-day cycle)", () => {
    const p = buildSchedulePayload(
      draft({
        frequencyMode: "advanced",
        advancedKind: "cyclic",
        cyclic: { onDays: 21, offDays: 7 },
        times: ["09:00"],
      }),
    )!;
    expect(p.plan_type).toBe("cyclic");
    expect(p.cycle_on_days).toBe(21);
    expect(p.cycle_off_days).toBe(7);
  });

  it("returns null for a partially entered cyclic phase pair", () => {
    expect(
      buildSchedulePayload(
        draft({
          frequencyMode: "advanced",
          advancedKind: "cyclic",
          cyclic: { onDays: 21 },
          times: ["09:00"],
        }),
      ),
    ).toBeNull();
  });

  it("returns null when no mode is chosen", () => {
    expect(buildSchedulePayload(draft({}))).toBeNull();
  });

  it("returns null for an advanced mode with a missing config", () => {
    expect(
      buildSchedulePayload(
        draft({ frequencyMode: "advanced", advancedKind: "cyclic" }),
      ),
    ).toBeNull();
  });

  it("omits the dose when quantity is not set", () => {
    const d = draft({ frequencyMode: "onceDaily", times: ["09:00"] });
    d.medication = { ...d.medication!, doseQuantity: undefined };
    const p = buildSchedulePayload(d)!;
    expect(p.quantity_per_dose).toBeUndefined();
  });
});

describe("doseString", () => {
  it("builds 'N unit'", () => {
    expect(doseString(draft({}))).toBe("1 قرص");
  });

  it("preserves fractional doses exactly", () => {
    const half = draft({});
    half.medication = { ...half.medication!, doseQuantity: 0.5 };
    expect(doseString(half)).toBe("0.5 قرص");

    const liquid = draft({});
    liquid.medication = {
      ...liquid.medication!,
      doseQuantity: 2.5,
      unitLabel: "ml",
    };
    expect(doseString(liquid)).toBe("2.5 ml");
  });

  it("handles missing unit and missing quantity", () => {
    const noUnit = draft({});
    noUnit.medication = { ...noUnit.medication!, unitLabel: undefined };
    expect(doseString(noUnit)).toBe("1");

    const noQty = draft({});
    noQty.medication = { ...noQty.medication!, doseQuantity: undefined };
    expect(doseString(noQty)).toBeNull();
  });
});

describe("buildPatientMedicationPayload", () => {
  it("maps a catalog medication with CATALOG condition", () => {
    const p = buildPatientMedicationPayload(
      draft({
        condition: { state: "CATALOG", conditionId: "cond-9" },
      }),
    )!;
    expect(p).toEqual({
      medication_id: "med-1",
      custom_name: undefined,
      is_active: true,
      condition_state: "CATALOG",
      condition_id: "cond-9",
      condition_custom: undefined,
    });
  });

  it("maps a custom medication (name only, no id)", () => {
    const d = draft({});
    d.medication = {
      medicationId: undefined,
      medicationName: "داروی دستی",
      isCustom: true,
    };
    d.condition = { state: "OTHER", conditionCustom: "درد مفاصل" };
    const p = buildPatientMedicationPayload(d)!;
    expect(p.medication_id).toBeUndefined();
    expect(p.custom_name).toBe("داروی دستی");
    expect(p.condition_state).toBe("OTHER");
    expect(p.condition_custom).toBe("درد مفاصل");
  });

  it("PREFER_NOT_TO_SAY carries no id/custom", () => {
    const p = buildPatientMedicationPayload(
      draft({ condition: { state: "PREFER_NOT_TO_SAY" } }),
    )!;
    expect(p.condition_state).toBe("PREFER_NOT_TO_SAY");
    expect(p.condition_id).toBeUndefined();
    expect(p.condition_custom).toBeUndefined();
  });
});

describe("buildInventoryPayload", () => {
  it("is null when tracking is disabled", () => {
    expect(
      buildInventoryPayload(draft({}), "pm-1"),
    ).toBeNull();
  });

  it("maps current quantity + threshold when enabled", () => {
    const p = buildInventoryPayload(
      draft({
        inventory: {
          enabled: true,
          currentQuantity: 30,
          lowStockThreshold: 5,
        },
      }),
      "pm-1",
    )!;
    expect(p).toEqual({
      patient_medication_id: "pm-1",
      initial_count: 30,
      remaining_count: 30,
      refill_threshold: 5,
      refill_reminder_enabled: true,
    });
  });
});

describe("newIdempotencyKey", () => {
  it("is stable-shaped and unique", () => {
    const a = newIdempotencyKey();
    const b = newIdempotencyKey();
    expect(a).toMatch(/^med-wizard-/);
    expect(a).not.toEqual(b);
  });

  it("scopes one attempt key per endpoint (backend PK is the key alone)", () => {
    const attempt = newIdempotencyKey();
    const scoped = [
      scopedIdempotencyKey(attempt, "patient-medication"),
      scopedIdempotencyKey(attempt, "plan"),
      scopedIdempotencyKey(attempt, "inventory"),
    ];
    expect(new Set(scoped).size).toBe(3);
    for (const key of scoped) expect(key.startsWith(`${attempt}-`)).toBe(true);
  });
});
