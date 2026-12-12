/**
 * Medication Reminder Wizard — step & draft model (FE v2).
 *
 * 7 steps (RTL, Persian):
 *   1  دارو + گیرنده           (medication + who — existing screens)
 *   2  الگوی تکرار (دقیقاً ۴)  (Reminder.Frequency)
 *   3  برنامه پیشرفته (اختیاری، فقط اگر گزینه ۴ در گام ۲) (Reminder.Advanced)
 *   4  جزئیات: تاریخ شروع + ساعت هر دوز + مقدار دوز (Reminder.MedicationDetails)
 *   5  یادآوری کم شدن موجودی (Reminder.Inventory)
 *   6  دلیل مصرف (شرط پزشکی — existing MedicationConditionScreen)
 *   7  مرور + ۵ دوز پیش‌آینده از بک‌اند + ثبت (Reminder.MedicationReview)
 *
 * IMPORTANT: the frontend NEVER computes schedule occurrences. It only
 * captures the user's selection and maps it to the backend DTO
 * (`medicationPlanMapper.ts`). The canonical schedule engine (backend)
 * generates occurrences and the review preview.
 */

/** Step 2 — exactly four options. */
export type WizardFrequencyMode =
  | "onceDaily"
  | "twiceDaily"
  | "asNeeded"
  | "advanced";

/** Step 3 — advanced schedule (active only when mode === "advanced"). */
export type WizardAdvancedKind =
  | "interval"
  | "multipleTimes"
  | "specificDays"
  | "cyclic";

/** Interval unit for the advanced "interval" card. */
export type WizardIntervalUnit = "hour" | "day" | "month";

export interface WizardIntervalConfig {
  unit: WizardIntervalUnit;
  /** How many units between administrations (modal input). */
  value: number;
}

export interface WizardMultipleTimesConfig {
  /** 3..10 administrations per day (modal input). */
  timesCount: number;
}

export interface WizardSpecificDaysConfig {
  /**
   * ISO-8601 weekday numbers as strings, '1' (Mon) .. '7' (Sun).
   * Display order is Persian week: شنبه(6) .. جمعه(5).
   */
  days: string[];
  /** Explicit daily administrations on each selected weekday (1..10). */
  timesCount?: number;
}

export interface WizardCyclicConfig {
  /**
   * ON days, entered independently. Optional only while the user has not
   * completed this field yet; validation requires it before continuing.
   */
  onDays?: number;
  /** OFF days, entered independently. There is NO fixed cycle total. */
  offDays?: number;
  /** Explicit daily administrations on each ON day (1..10). */
  timesCount?: number;
}

/**
 * Optional weekend replacement times.
 *
 * `days` are ISO weekdays explicitly chosen by the user as their weekend.
 * They are never inferred from a country, locale or device region.
 */
export interface WizardWeekendOverrideConfig {
  enabled: boolean;
  days: string[];
  /** Explicit administrations on each configured weekend day (1..10). */
  timesCount?: number;
}

/** Step 5 — inventory tracking (persisted via the existing inventory model). */
export interface WizardInventoryConfig {
  enabled: boolean;
  /** Current quantity (>= 0). */
  currentQuantity: number;
  /** Low-stock threshold (>= 0). */
  lowStockThreshold: number;
  /** True only while the new-draft threshold is still an automatic default. */
  lowStockThresholdIsDefault?: boolean;
  /** Transient intent for this wizard editing session, not the saved value. */
  lowStockThresholdWasEdited?: boolean;
  /** Threshold observed when the current edit session opened, for conflicts. */
  lowStockThresholdBaseline?: number;
}

/** Step 6 — condition (existing condition model). */
export type WizardConditionState =
  | "CATALOG"
  | "PREFER_NOT_TO_SAY"
  | "OTHER";

export interface WizardConditionConfig {
  state: WizardConditionState;
  conditionId?: string;
  /** Display name selected from catalog; older drafts may not have it. */
  conditionName?: string;
  conditionCustom?: string;
}

/** Step 1 — medication selection (carried from the existing screens). */
export interface WizardMedication {
  /** Undefined => custom medication (name from search text). */
  medicationId?: string;
  medicationName: string;
  genericName?: string | null;
  dosageForm?: string | null;
  isCustom: boolean;
  /** Dose quantity per administration (e.g. 1). */
  doseQuantity?: number;
  unitLabel?: string;
}

/** Step 1 — who it is for. */
export interface WizardRecipient {
  /** Self patient => undefined (actor defaults to self). */
  patientId?: string;
  name: string;
  isSelf: boolean;
}

export interface MedicationWizardDraft {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  medication: WizardMedication | null;
  recipient: WizardRecipient | null;
  /** Step 2 selection. */
  frequencyMode: WizardFrequencyMode | null;
  /** Step 3 selection (null unless frequencyMode === "advanced"). */
  advancedKind: WizardAdvancedKind | null;
  interval: WizardIntervalConfig | null;
  /** Per-unit inputs kept across back-navigation and draft persistence. */
  intervalValues?: Partial<Record<WizardIntervalUnit, number>>;
  multipleTimes: WizardMultipleTimesConfig | null;
  specificDays: WizardSpecificDaysConfig | null;
  cyclic: WizardCyclicConfig | null;
  /** Step 4 — calendar date YYYY-MM-DD (local, patient timezone). */
  startDate: string | null;
  /**
   * Optional inclusive end date YYYY-MM-DD. Optional in the type so durable
   * schema-v1 drafts created before bounded-plan editing remain readable.
   */
  endDate?: string | null;
  /**
   * Step 4 — explicit wall-clock times "HH:mm" for EVERY administration.
   * Never a single generic time: the list length matches the number of
   * daily administrations implied by the chosen pattern.
   */
  times: string[];
  /** Optional weekend replacement-time configuration from step 4. */
  weekendOverride?: WizardWeekendOverrideConfig | null;
  /** Explicit weekend wall-clock times, one per weekend administration. */
  weekendTimes?: string[];
  /** Step 5. */
  inventory: WizardInventoryConfig;
  /** Step 6. */
  condition: WizardConditionConfig;
  /** Step 7 review additions: instructions, custom note up to 200 chars, priority, confirmation */
  instructions?: string[];
  notes?: string;
  priority?: "normal" | "important" | "urgent";
  patientConfirmationRequired?: boolean;
}

export const WIZARD_TOTAL_STEPS = 7;

/** Default (neutral) draft for a new wizard run. */
export function createInitialWizardDraft(): MedicationWizardDraft {
  return {
    step: 1,
    medication: null,
    recipient: null,
    frequencyMode: null,
    advancedKind: null,
    interval: null,
    intervalValues: {},
    multipleTimes: null,
    specificDays: null,
    cyclic: null,
    startDate: null,
    endDate: null,
    times: [],
    weekendOverride: null,
    weekendTimes: [],
    inventory: {
      enabled: false,
      currentQuantity: 30,
      lowStockThreshold: 7,
      lowStockThresholdIsDefault: true,
    },
    condition: { state: "PREFER_NOT_TO_SAY" },
    instructions: [],
    notes: "",
    priority: "normal",
    patientConfirmationRequired: false,
  };
}
