/**
 * Medication wizard — per-step validation (FE guard).
 *
 * These rules mirror the backend contract (medication-plan-schedule.contract)
 * so the user gets instant feedback, but the BACKEND remains the authority:
 * every value is re-validated server-side (400 on malformed input).
 */
import {
  MedicationWizardDraft,
  WizardIntervalUnit,
} from "../types/medicationWizard.types";

/**
 * Strict HH:mm (24h). Minutes 00-59, hours 00-23.
 */
export function isValidTimeHHmm(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [h, m] = value.split(":").map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

/** Strict Gregorian YYYY-MM-DD with a real calendar day (2026-02-31 fails). */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/** ISO weekday values the backend accepts: '1' (Mon) .. '7' (Sun). */
export const WEEKDAY_ISO_MIN = "1";
export const WEEKDAY_ISO_MAX = "7";

/**
 * Persian week display order: شنبه(6) یکشنبه(7) دوشنبه(1) سه‌شنبه(2)
 * چهارشنبه(3) پنجشنبه(4) جمعه(5).
 */
export const PERSIAN_WEEK: { iso: string; label: string }[] = [
  { iso: "6", label: "شنبه" },
  { iso: "7", label: "یکشنبه" },
  { iso: "1", label: "دوشنبه" },
  { iso: "2", label: "سه‌شنبه" },
  { iso: "3", label: "چهارشنبه" },
  { iso: "4", label: "پنجشنبه" },
  { iso: "5", label: "جمعه" },
];

/**
 * Cyclic ON/OFF phases are independent (21/7 is a 28-day cycle). This is a
 * finite technical safety bound per phase, mirroring the backend contract;
 * it is not a recommended or default cycle length.
 */
export const CYCLIC_PHASE_MAX_DAYS = 3650;

/** Same limits as the backend contract (MEDICATION_INTERVAL_LIMITS). */
export const INTERVAL_LIMITS: Record<
  WizardIntervalUnit,
  { min: number; max: number; unitLabel: string }
> = {
  hour: { min: 1, max: 168, unitLabel: "ساعت" },
  day: { min: 1, max: 365, unitLabel: "روز" },
  month: { min: 1, max: 12, unitLabel: "ماه" },
};

/** Backend MULTIPLE_TIMES_DAILY bounds: 3..10 administrations per day. */
export const MULTIPLE_TIMES_MIN = 3;
export const MULTIPLE_TIMES_MAX = 10;

/**
 * How many explicit times does a wizard selection require in step 4?
 * 0 for PRN (as-needed has no scheduled reminders).
 */
export function requiredTimeCount(draft: MedicationWizardDraft): number {
  switch (draft.frequencyMode) {
    case "onceDaily":
      return 1;
    case "twiceDaily":
      return 2;
    case "asNeeded":
      return 0;
    case "advanced":
      switch (draft.advancedKind) {
        case "interval":
          return 1; // anchor time; the interval chains from it
        case "multipleTimes":
          return draft.multipleTimes?.timesCount ?? 0;
        case "specificDays":
          // One or more explicit times on each selected weekday. Drafts
          // created before timesCount existed keep their established
          // one-time-per-selected-day meaning.
          return draft.specificDays?.timesCount ?? 1;
        case "cyclic":
          // One or more explicit times on each ON day.
          return draft.cyclic?.timesCount ?? 1;
        default:
          return 0;
      }
    default:
      return 0;
  }
}

/**
 * Weekend replacement times are wall-clock daily-pattern semantics. They
 * deliberately do not apply to INTERVAL (which would break the anchored
 * interval) or PRN (which creates no scheduled occurrences).
 */
export function weekendOverrideSupported(draft: MedicationWizardDraft): boolean {
  if (draft.frequencyMode === "onceDaily" || draft.frequencyMode === "twiceDaily") {
    return true;
  }
  return (
    draft.frequencyMode === "advanced" &&
    (draft.advancedKind === "multipleTimes" ||
      draft.advancedKind === "specificDays" ||
      draft.advancedKind === "cyclic")
  );
}

export function requiredWeekendTimeCount(
  draft: MedicationWizardDraft,
): number {
  if (!draft.weekendOverride?.enabled) return 0;
  return draft.weekendOverride.timesCount ?? 0;
}

export type WizardStepErrors = Record<string, string>;

export function validateStep1(draft: MedicationWizardDraft): WizardStepErrors {
  const errors: WizardStepErrors = {};
  if (!draft.medication?.medicationName.trim()) {
    errors.medication = "انتخاب دارو الزامی است";
  } else if (!draft.medication.isCustom && !draft.medication.medicationId) {
    // A catalog selection without its id cannot be submitted truthfully;
    // it would otherwise become a patient medication with neither an id nor
    // a custom name.
    errors.medication = "داروی انتخاب‌شده از فهرست معتبر نیست";
  }
  if (!draft.recipient) {
    errors.recipient = "انتخاب گیرنده الزامی است";
  }
  return errors;
}

export function validateStep2(draft: MedicationWizardDraft): WizardStepErrors {
  const errors: WizardStepErrors = {};
  if (!draft.frequencyMode) {
    errors.frequency = "یکی از گزینه‌ها را انتخاب کنید";
  }
  return errors;
}

export function validateStep3(draft: MedicationWizardDraft): WizardStepErrors {
  const errors: WizardStepErrors = {};
  if (draft.frequencyMode !== "advanced") return errors;

  if (!draft.advancedKind) {
    errors.kind = "یکی از کارت‌های برنامه را انتخاب کنید";
    return errors;
  }

  if (draft.advancedKind === "interval") {
    const cfg = draft.interval;
    if (!cfg) {
      errors.interval = "فاصله را مشخص کنید";
      return errors;
    }
    const limits = INTERVAL_LIMITS[cfg.unit];
    if (!limits) {
      errors.interval = "واحد فاصله معتبر نیست";
    } else if (!(cfg.unit === "hour" && cfg.value === 0.5) && (!Number.isInteger(cfg.value) || cfg.value < limits.min || cfg.value > limits.max)) {
      errors.interval = `فاصله باید عدد صحیح بین ${limits.min} تا ${limits.max} ${limits.unitLabel} باشد`;
    }
  } else if (draft.advancedKind === "multipleTimes") {
    const cfg = draft.multipleTimes;
    if (!cfg) {
      errors.multiple = "تعداد بارها را مشخص کنید";
      return errors;
    }
    if (
      !Number.isInteger(cfg.timesCount) ||
      cfg.timesCount < MULTIPLE_TIMES_MIN ||
      cfg.timesCount > MULTIPLE_TIMES_MAX
    ) {
      errors.multiple = `تعداد بارها باید بین ${MULTIPLE_TIMES_MIN} تا ${MULTIPLE_TIMES_MAX} باشد`;
    }
  } else if (draft.advancedKind === "specificDays") {
    const cfg = draft.specificDays;
    if (!cfg || cfg.days.length < 1) {
      errors.days = "حداقل یک روز را انتخاب کنید";
    } else if (cfg.days.length > 7) {
      errors.days = "حداکثر ۷ روز";
    } else if (
      new Set(cfg.days).size !== cfg.days.length ||
      cfg.days.some((day) => !/^[1-7]$/.test(day))
    ) {
      errors.days = "روزهای هفته باید معتبر و بدون تکرار باشند";
    } else if (
      cfg.timesCount !== undefined &&
      (!Number.isInteger(cfg.timesCount) ||
        cfg.timesCount < 1 ||
        cfg.timesCount > MULTIPLE_TIMES_MAX)
    ) {
      errors.days = `تعداد بارها در هر روز باید بین ۱ تا ${MULTIPLE_TIMES_MAX} باشد`;
    }
  } else if (draft.advancedKind === "cyclic") {
    const cfg = draft.cyclic;
    if (!cfg || cfg.onDays === undefined || cfg.offDays === undefined) {
      errors.cyclic = "هر دو بازهٔ روشن و خاموش را جداگانه مشخص کنید";
      return errors;
    }
    if (
      !Number.isInteger(cfg.onDays) ||
      !Number.isInteger(cfg.offDays) ||
      cfg.onDays < 1 ||
      cfg.offDays < 1 ||
      cfg.onDays > CYCLIC_PHASE_MAX_DAYS ||
      cfg.offDays > CYCLIC_PHASE_MAX_DAYS
    ) {
      errors.cyclic = `هر بازه باید عدد صحیح بین ۱ تا ${CYCLIC_PHASE_MAX_DAYS} روز باشد`;
    } else if (
      cfg.timesCount !== undefined &&
      (!Number.isInteger(cfg.timesCount) ||
        cfg.timesCount < 1 ||
        cfg.timesCount > MULTIPLE_TIMES_MAX)
    ) {
      errors.cyclic = `تعداد بارها در هر روز روشن باید بین ۱ تا ${MULTIPLE_TIMES_MAX} باشد`;
    }
  }

  return errors;
}

export function validateStep4(draft: MedicationWizardDraft): WizardStepErrors {
  const errors: WizardStepErrors = {};
  if (!draft.startDate) {
    errors.startDate = "تاریخ شروع را انتخاب کنید";
  } else if (!isValidIsoDate(draft.startDate)) {
    errors.startDate = "تاریخ شروع معتبر نیست";
  }
  const required = requiredTimeCount(draft);
  if (draft.times.length !== required) {
    errors.times = `باید ${required === 1 ? "یک ساعت" : `${required} ساعت`} مشخص کنید (اکنون ${draft.times.length})`;
  } else {
    // Dense index loop (not forEach): a sparse slot is a missing dose time,
    // never a value validation may skip.
    for (let i = 0; i < draft.times.length; i++) {
      if (!isValidTimeHHmm(draft.times[i] ?? "")) {
        errors.times = `ساعت ${i + 1} باید به صورت HH:mm باشد`;
        break;
      }
    }
    if (!errors.times && new Set(draft.times).size !== draft.times.length) {
      errors.times = "ساعت دوزها نباید تکراری باشند";
    }
  }

  if (draft.endDate) {
    if (!isValidIsoDate(draft.endDate)) {
      errors.endDate = "تاریخ پایان معتبر نیست";
    } else if (draft.startDate && draft.endDate < draft.startDate) {
      errors.endDate = "تاریخ پایان نباید پیش از تاریخ شروع باشد";
    }
  }

  if (draft.weekendOverride?.enabled) {
    const weekend = draft.weekendOverride;
    const weekendTimes = draft.weekendTimes ?? [];
    if (!weekendOverrideSupported(draft)) {
      errors.weekend =
        "ساعت متفاوت آخرهفته برای برنامهٔ فاصله‌ای یا «در صورت نیاز» قابل اعمال نیست؛ آن را خاموش کنید یا الگوی روزانه انتخاب کنید";
    } else if (
      weekend.days.length < 1 ||
      weekend.days.length > 7 ||
      new Set(weekend.days).size !== weekend.days.length ||
      weekend.days.some((day) => !/^[1-7]$/.test(day))
    ) {
      errors.weekend = "روزهای آخرهفته را مشخص کنید";
    } else if (
      weekend.timesCount === undefined ||
      !Number.isInteger(weekend.timesCount) ||
      weekend.timesCount < 1 ||
      weekend.timesCount > MULTIPLE_TIMES_MAX
    ) {
      errors.weekend = `تعداد دوز در هر روز آخرهفته باید بین ۱ تا ${MULTIPLE_TIMES_MAX} باشد`;
    } else if (weekendTimes.length !== weekend.timesCount) {
      errors.weekend = "ساعت هر دوز آخرهفته را مشخص کنید";
    } else {
      for (let i = 0; i < weekendTimes.length; i++) {
        if (!isValidTimeHHmm(weekendTimes[i] ?? "")) {
          errors.weekend = `ساعت ${i + 1} در آخرهفته باید به صورت HH:mm باشد`;
          break;
        }
      }
      if (
        !errors.weekend &&
        new Set(weekendTimes).size !== weekendTimes.length
      ) {
        errors.weekend = "ساعت دوزهای آخرهفته نباید تکراری باشند";
      }
      if (
        !errors.weekend &&
        draft.frequencyMode === "advanced" &&
        draft.advancedKind === "specificDays" &&
        !weekend.days.some((day) => draft.specificDays?.days.includes(day))
      ) {
        errors.weekend =
          "روزهای آخرهفته باید دست‌کم با یکی از روزهای انتخاب‌شدهٔ برنامه مشترک باشند";
      }
    }
  }

  // The current wizard accepts whole-unit doses, including its visible default.
  // Legacy fractional drafts remain intact but must be corrected before submission.
  const dose = draft.medication?.doseQuantity;
  if (!draft.medication?.unitLabel?.trim()) {
    errors.dose = "فرم دارو در دسترس نیست";
  } else if (dose == null) {
    errors.dose = "مقدار هر دوز را مشخص کنید";
  } else if (!Number.isInteger(dose) || dose < 1 || dose > 10) {
    errors.dose = "مقدار هر دوز باید یک عدد صحیح بین ۱ تا ۱۰ باشد";
  }
  return errors;
}

export function validateStep5(draft: MedicationWizardDraft): WizardStepErrors {
  const errors: WizardStepErrors = {};
  if (draft.inventory.enabled) {
    if (!Number.isInteger(draft.inventory.currentQuantity) || draft.inventory.currentQuantity < 0) {
      errors.quantity = "موجودی فعلی باید عدد صحیح و بزرگ‌تر یا مساوی صفر باشد";
    }
    if (!Number.isInteger(draft.inventory.lowStockThreshold) || draft.inventory.lowStockThreshold < 0) {
      errors.threshold = "آستانه هشدار باید عدد صحیح و بزرگ‌تر یا مساوی صفر باشد";
    }
  }
  return errors;
}

export function validateStep6(draft: MedicationWizardDraft): WizardStepErrors {
  const errors: WizardStepErrors = {};
  if (draft.condition.state === "CATALOG" && !draft.condition.conditionId) {
    errors.condition = "یک گزینه از فهرست را انتخاب کنید";
  }
  if (
    draft.condition.state === "OTHER" &&
    !draft.condition.conditionCustom?.trim()
  ) {
    errors.condition = "دلیل مصرف را بنویسید";
  }
  return errors;
}

/** Steps required before step 7 (review) — all previous steps must be clean. */
export function canSubmitWizard(draft: MedicationWizardDraft): WizardStepErrors {
  return {
    ...validateStep1(draft),
    ...validateStep2(draft),
    ...validateStep3(draft),
    ...(draft.frequencyMode === "asNeeded" ? {} : validateStep4(draft)),
    ...validateStep5(draft),
    ...validateStep6(draft),
  };
}
