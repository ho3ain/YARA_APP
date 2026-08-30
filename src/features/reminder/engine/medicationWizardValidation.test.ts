/**
 * medicationWizardValidation — the FE guard that mirrors the backend
 * contract (the backend is the final authority; these rules just give the
 * user instant feedback).
 */
import {
  CYCLIC_TOTAL_DAYS,
  INTERVAL_LIMITS,
  MULTIPLE_TIMES_MAX,
  MULTIPLE_TIMES_MIN,
  PERSIAN_WEEK,
  isValidTimeHHmm,
  requiredTimeCount,
  validateStep3,
  validateStep4,
  validateStep5,
  validateStep6,
  canSubmitWizard,
} from "./medicationWizardValidation";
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
    recipient: { patientId: undefined, name: "من", isSelf: true },
    startDate: "2026-09-01",
    ...overrides,
  };
}

describe("isValidTimeHHmm", () => {
  it("accepts strict 24h HH:mm", () => {
    expect(isValidTimeHHmm("00:00")).toBe(true);
    expect(isValidTimeHHmm("09:05")).toBe(true);
    expect(isValidTimeHHmm("23:59")).toBe(true);
  });

  it("rejects malformed or out-of-range values", () => {
    expect(isValidTimeHHmm("9:00")).toBe(false);
    expect(isValidTimeHHmm("24:00")).toBe(false);
    expect(isValidTimeHHmm("09:60")).toBe(false);
    expect(isValidTimeHHmm("09:5")).toBe(false);
    expect(isValidTimeHHmm("0900")).toBe(false);
    expect(isValidTimeHHmm("")).toBe(false);
  });
});

describe("PERSIAN_WEEK", () => {
  it("is exactly the seven days شنبه → جمعه with ISO values 6,7,1..5", () => {
    expect(PERSIAN_WEEK.map((w) => w.iso)).toEqual([
      "6",
      "7",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    expect(PERSIAN_WEEK[0].label).toBe("شنبه");
    expect(PERSIAN_WEEK[6].label).toBe("جمعه");
  });
});

describe("requiredTimeCount", () => {
  it("matches the pattern's daily administrations (0 for PRN)", () => {
    expect(requiredTimeCount(draft({ frequencyMode: "onceDaily" }))).toBe(1);
    expect(requiredTimeCount(draft({ frequencyMode: "twiceDaily" }))).toBe(2);
    expect(requiredTimeCount(draft({ frequencyMode: "asNeeded" }))).toBe(0);
    expect(
      requiredTimeCount(
        draft({
          frequencyMode: "advanced",
          advancedKind: "multipleTimes",
          multipleTimes: { timesCount: 5 },
        }),
      ),
    ).toBe(5);
    expect(
      requiredTimeCount(
        draft({
          frequencyMode: "advanced",
          advancedKind: "interval",
          interval: { unit: "hour", value: 8 },
        }),
      ),
    ).toBe(1);
  });
});

describe("validateStep3 (advanced schedule)", () => {
  it("cyclic must total exactly 30 (20/10 ok, 20/11 rejected)", () => {
    const ok = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "cyclic",
        cyclic: { onDays: 20, offDays: 10 },
      }),
    );
    expect(ok).toEqual({});

    const bad = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "cyclic",
        cyclic: { onDays: 20, offDays: 11 },
      }),
    );
    expect(bad.cyclic).toBeDefined();
    expect(CYCLIC_TOTAL_DAYS).toBe(30);
  });

  it("cyclic rejects zero/negative days", () => {
    const bad = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "cyclic",
        cyclic: { onDays: 30, offDays: 0 },
      }),
    );
    expect(bad.cyclic).toBeDefined();
  });

  it("interval honors per-unit limits (positive ints)", () => {
    const tooSmall = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "interval",
        interval: { unit: "hour", value: 0 },
      }),
    );
    expect(tooSmall.interval).toBeDefined();

    const tooBig = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "interval",
        interval: { unit: "hour", value: INTERVAL_LIMITS.hour.max + 1 },
      }),
    );
    expect(tooBig.interval).toBeDefined();

    const ok = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "interval",
        interval: { unit: "day", value: 7 },
      }),
    );
    expect(ok).toEqual({});
  });

  it("multipleTimes must be 3..10", () => {
    const below = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "multipleTimes",
        multipleTimes: { timesCount: MULTIPLE_TIMES_MIN - 1 },
      }),
    );
    expect(below.multiple).toBeDefined();

    const above = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "multipleTimes",
        multipleTimes: { timesCount: MULTIPLE_TIMES_MAX + 1 },
      }),
    );
    expect(above.multiple).toBeDefined();

    const ok = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "multipleTimes",
        multipleTimes: { timesCount: 5 },
      }),
    );
    expect(ok).toEqual({});
  });

  it("specificDays requires 1..7 days", () => {
    const none = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "specificDays",
        specificDays: { days: [] },
      }),
    );
    expect(none.days).toBeDefined();

    const all = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "specificDays",
        specificDays: { days: ["1", "2", "3", "4", "5", "6", "7"] },
      }),
    );
    expect(all).toEqual({});
  });

  it("is a no-op when the mode is not advanced", () => {
    expect(validateStep3(draft({ frequencyMode: "twiceDaily" }))).toEqual({});
  });
});

describe("validateStep4 (details)", () => {
  it("requires the exact number of explicit times", () => {
    const missing = validateStep4(
      draft({ frequencyMode: "twiceDaily", times: ["09:00"] }),
    );
    expect(missing.times).toBeDefined();

    const ok = validateStep4(
      draft({ frequencyMode: "twiceDaily", times: ["09:00", "21:00"] }),
    );
    expect(ok).toEqual({});
  });

  it("rejects malformed times", () => {
    const bad = validateStep4(
      draft({ frequencyMode: "onceDaily", times: ["9:00"] }),
    );
    expect(bad.times).toBeDefined();
  });

  it("PRN needs no times or start-date time errors", () => {
    expect(
      validateStep4(draft({ frequencyMode: "asNeeded", times: [] })),
    ).toEqual({});
  });

  it("requires a positive dose quantity", () => {
    const d = draft({ frequencyMode: "onceDaily", times: ["09:00"] });
    d.medication = { ...d.medication!, doseQuantity: 0 };
    expect(validateStep4(d).dose).toBeDefined();
  });
});

describe("validateStep5 (inventory)", () => {
  it("allows zero (>= 0) and rejects negatives", () => {
    const zero = validateStep5(
      draft({
        inventory: {
          enabled: true,
          currentQuantity: 0,
          lowStockThreshold: 0,
        },
      }),
    );
    expect(zero).toEqual({});

    const negative = validateStep5(
      draft({
        inventory: {
          enabled: true,
          currentQuantity: 5,
          lowStockThreshold: -1,
        },
      }),
    );
    expect(negative.threshold).toBeDefined();
  });

  it("skips checks when disabled", () => {
    expect(
      validateStep5(
        draft({
          inventory: {
            enabled: false,
            currentQuantity: -50,
            lowStockThreshold: -50,
          },
        }),
      ),
    ).toEqual({});
  });
});

describe("validateStep6 (condition)", () => {
  it("CATALOG requires an id; OTHER requires text", () => {
    expect(validateStep6(draft({ condition: { state: "CATALOG" } }))).toHaveProperty(
      "condition",
    );
    expect(
      validateStep6(
        draft({ condition: { state: "CATALOG", conditionId: "c1" } }),
      ),
    ).toEqual({});
    expect(
      validateStep6(draft({ condition: { state: "OTHER" } })),
    ).toHaveProperty("condition");
    expect(
      validateStep6(draft({ condition: { state: "PREFER_NOT_TO_SAY" } })),
    ).toEqual({});
  });
});

describe("canSubmitWizard", () => {
  it("aggregates every step", () => {
    const incomplete = draft({ frequencyMode: "twiceDaily", times: [] });
    const errors = canSubmitWizard(incomplete);
    expect(Object.keys(errors).length).toBeGreaterThan(0);

    const complete = draft({
      frequencyMode: "twiceDaily",
      times: ["09:00", "21:00"],
      condition: { state: "PREFER_NOT_TO_SAY" },
    });
    expect(canSubmitWizard(complete)).toEqual({});
  });
});
