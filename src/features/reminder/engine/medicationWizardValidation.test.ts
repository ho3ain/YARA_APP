/**
 * medicationWizardValidation — the FE guard that mirrors the backend
 * contract (the backend is the final authority; these rules just give the
 * user instant feedback).
 */
import {
  CYCLIC_PHASE_MAX_DAYS,
  INTERVAL_LIMITS,
  MULTIPLE_TIMES_MAX,
  MULTIPLE_TIMES_MIN,
  PERSIAN_WEEK,
  isValidIsoDate,
  isValidTimeHHmm,
  requiredTimeCount,
  validateStep1,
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

describe("isValidIsoDate", () => {
  it("accepts real Gregorian dates and rejects impossible ones", () => {
    expect(isValidIsoDate("2026-09-01")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-31")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("01-09-2026")).toBe(false);
  });
});

describe("validateStep1", () => {
  it("a catalog medication must carry its catalog id", () => {
    const d = draft({});
    d.medication = { ...d.medication!, medicationId: undefined };
    expect(validateStep1(d).medication).toBeDefined();
    d.medication = { ...d.medication!, isCustom: true };
    expect(validateStep1(d)).toEqual({});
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
    expect(
      requiredTimeCount(
        draft({
          frequencyMode: "advanced",
          advancedKind: "specificDays",
          specificDays: { days: ["1"], timesCount: 3 },
        }),
      ),
    ).toBe(3);
    expect(
      requiredTimeCount(
        draft({
          frequencyMode: "advanced",
          advancedKind: "cyclic",
          cyclic: { onDays: 21, offDays: 7, timesCount: 2 },
        }),
      ),
    ).toBe(2);
  });
});

describe("validateStep3 (advanced schedule)", () => {
  it("cyclic phases are independent — no fixed 30-day total", () => {
    for (const cyclic of [
      { onDays: 21, offDays: 7 },
      { onDays: 20, offDays: 10 },
      { onDays: 20, offDays: 11 },
      { onDays: 5, offDays: 2 },
    ]) {
      expect(
        validateStep3(
          draft({
            frequencyMode: "advanced",
            advancedKind: "cyclic",
            cyclic,
          }),
        ),
      ).toEqual({});
    }

    const incomplete = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "cyclic",
        cyclic: { onDays: 21 },
      }),
    );
    expect(incomplete.cyclic).toBeDefined();

    const tooLarge = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "cyclic",
        cyclic: { onDays: CYCLIC_PHASE_MAX_DAYS + 1, offDays: 7 },
      }),
    );
    expect(tooLarge.cyclic).toBeDefined();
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

    const duplicate = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "specificDays",
        specificDays: { days: ["1", "1"] },
      }),
    );
    expect(duplicate.days).toBeDefined();

    const invalid = validateStep3(
      draft({
        frequencyMode: "advanced",
        advancedKind: "specificDays",
        specificDays: { days: ["8"] },
      }),
    );
    expect(invalid.days).toBeDefined();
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

  it("rejects duplicate and sparse dose times, and impossible start dates", () => {
    expect(
      validateStep4(
        draft({ frequencyMode: "twiceDaily", times: ["09:00", "09:00"] }),
      ).times,
    ).toBeDefined();

    const sparse: string[] = [];
    sparse[1] = "21:00";
    expect(
      validateStep4(draft({ frequencyMode: "twiceDaily", times: sparse }))
        .times,
    ).toBeDefined();

    expect(
      validateStep4(
        draft({
          frequencyMode: "onceDaily",
          startDate: "2026-02-31",
          times: ["09:00"],
        }),
      ).startDate,
    ).toBeDefined();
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

  it("does not allow a dose with no known unit", () => {
    const d = draft({ frequencyMode: "onceDaily", times: ["08:00"] });
    d.medication = { ...d.medication!, unitLabel: undefined };
    expect(validateStep4(d).dose).toBe("فرم دارو در دسترس نیست");
  });

  it("requires a confirmed whole-unit dose between 1 and 10", () => {
    const d = draft({ frequencyMode: "onceDaily", times: ["08:00"] });
    for (const quantity of [undefined, 0, 0.5, 1.5, 11, Infinity]) {
      d.medication = { ...d.medication!, doseQuantity: quantity };
      expect(validateStep4(d).dose).toBeDefined();
    }
    for (const quantity of [1, 10]) {
      d.medication = { ...d.medication!, doseQuantity: quantity };
      expect(validateStep4(d).dose).toBeUndefined();
    }
  });

  it("validates the optional end date against the start date", () => {
    expect(
      validateStep4(
        draft({
          frequencyMode: "onceDaily",
          times: ["09:00"],
          endDate: "2026-08-01",
        }),
      ).endDate,
    ).toBeDefined();
    expect(
      validateStep4(
        draft({
          frequencyMode: "onceDaily",
          times: ["09:00"],
          endDate: "2026-09-01",
        }),
      ),
    ).toEqual({});
    expect(
      validateStep4(
        draft({
          frequencyMode: "onceDaily",
          times: ["09:00"],
          endDate: null,
        }),
      ),
    ).toEqual({});
  });

  it("accepts a complete weekend override on a daily pattern", () => {
    expect(
      validateStep4(
        draft({
          frequencyMode: "onceDaily",
          times: ["09:00"],
          weekendOverride: { enabled: true, days: ["5", "6"], timesCount: 2 },
          weekendTimes: ["10:00", "22:00"],
        }),
      ),
    ).toEqual({});
  });

  it("rejects incomplete or duplicate weekend configurations", () => {
    const base = {
      frequencyMode: "onceDaily" as const,
      times: ["09:00"],
    };
    expect(
      validateStep4(
        draft({
          ...base,
          weekendOverride: { enabled: true, days: [], timesCount: 1 },
          weekendTimes: ["10:00"],
        }),
      ).weekend,
    ).toBeDefined();
    expect(
      validateStep4(
        draft({
          ...base,
          weekendOverride: { enabled: true, days: ["5"], timesCount: 2 },
          weekendTimes: ["10:00"],
        }),
      ).weekend,
    ).toBeDefined();
    expect(
      validateStep4(
        draft({
          ...base,
          weekendOverride: { enabled: true, days: ["5"], timesCount: 2 },
          weekendTimes: ["10:00", "10:00"],
        }),
      ).weekend,
    ).toBeDefined();
  });

  it("rejects weekend times on interval and PRN patterns with an explanation", () => {
    expect(
      validateStep4(
        draft({
          frequencyMode: "advanced",
          advancedKind: "interval",
          interval: { unit: "hour", value: 8 },
          times: ["09:00"],
          weekendOverride: { enabled: true, days: ["5"], timesCount: 1 },
          weekendTimes: ["10:00"],
        }),
      ).weekend,
    ).toBeDefined();
    expect(
      validateStep4(
        draft({
          frequencyMode: "asNeeded",
          times: [],
          weekendOverride: { enabled: true, days: ["5"], timesCount: 1 },
          weekendTimes: ["10:00"],
        }),
      ).weekend,
    ).toBeDefined();
  });

  it("requires weekend days to overlap specific-days selections", () => {
    expect(
      validateStep4(
        draft({
          frequencyMode: "advanced",
          advancedKind: "specificDays",
          specificDays: { days: ["1"], timesCount: 1 },
          times: ["09:00"],
          weekendOverride: { enabled: true, days: ["5"], timesCount: 1 },
          weekendTimes: ["10:00"],
        }),
      ).weekend,
    ).toBeDefined();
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


describe("PRN without schedule details", () => {
  it("does not require a start date, times or weekend schedule", () => {
    const value = draft({ frequencyMode: "asNeeded", startDate: null, times: [], weekendOverride: { enabled: true, days: [] }, weekendTimes: [] });
    expect(canSubmitWizard(value)).toEqual({});
  });
});
