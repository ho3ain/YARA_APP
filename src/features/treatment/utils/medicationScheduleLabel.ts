import type { MedicationPlanResponse } from "@/src/lib/api/endpoints/medication";
import { dayPartLabelFa } from "@/src/features/treatment/utils/timePicker";
import { padPersian, toPersianDigits } from "@/src/utils/digits";

/**
 * Persian labels for the treatment hub.
 *
 * Every string produced here is derived from a value the server actually
 * returned — a medication plan's frequency/time-of-day, or an inventory count.
 * When a value is unknown the caller is told so (`null`), and the UI prints an
 * honest "not recorded" line instead of inventing a schedule or a stock count.
 */

const FREQUENCY_UNIT_LABELS: Record<string, string> = {
  MINUTE: "دقیقه",
  HOUR: "ساعت",
  DAY: "روز",
  WEEK: "هفته",
  MONTH: "ماه",
};

/** "08:00" → «۸ صبح». Returns null for anything that is not a clock value. */
export function formatClockFa(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;

  const clock = `${padPersian(hour % 24)}:${padPersian(minute)}`;
  return `${clock} ${dayPartLabelFa(hour)}`;
}

/**
 * Frequency phrase for a medication plan, without the times.
 *
 * Mirrors the plan vocabulary the backend accepts (`plan_type`), and returns
 * null for a plan type this client does not know rather than guessing.
 */
export function formatPlanFrequencyFa(
  plan: Pick<
    MedicationPlanResponse,
    "plan_type" | "frequency_count" | "frequency_unit" | "cycle_on_days" | "cycle_off_days"
  >,
): string | null {
  const planType = (plan.plan_type ?? "").toUpperCase();
  switch (planType) {
    case "ONCE_DAILY":
    case "DAILY":
      return "روزانه";
    case "TWICE_DAILY":
      return "روزی دو بار";
    case "MULTIPLE_TIMES":
      return plan.frequency_count
        ? `روزی ${toPersianDigits(plan.frequency_count)} بار`
        : "چند بار در روز";
    case "INTERVAL": {
      const unit =
        FREQUENCY_UNIT_LABELS[(plan.frequency_unit ?? "").toUpperCase()] ?? null;
      if (!plan.frequency_count || !unit) return "فاصله‌ای";
      return `هر ${toPersianDigits(plan.frequency_count)} ${unit} یک‌بار`;
    }
    case "SPECIFIC_DAYS":
      return "روزهای مشخص هفته";
    case "CYCLIC":
      return plan.cycle_on_days && plan.cycle_off_days
        ? `${toPersianDigits(plan.cycle_on_days)} روز مصرف / ${toPersianDigits(
            plan.cycle_off_days,
          )} روز توقف`
        : "چرخه‌ای";
    case "AS_NEEDED":
      return "در صورت نیاز";
    default:
      return null;
  }
}

/**
 * The single line shown under a medication name: «روزانه، ۸ صبح».
 *
 * The times come from the plan's own `time_of_day`; at most two are shown so
 * the row stays one line on a phone.
 */
export function formatMedicationPlanScheduleFa(
  plan: MedicationPlanResponse | null | undefined,
): string | null {
  if (!plan) return null;

  const frequency = formatPlanFrequencyFa(plan);
  const times = (plan.time_of_day ?? [])
    .map((value) => formatClockFa(value))
    .filter((value): value is string => value !== null)
    .slice(0, 2);

  if (!frequency && times.length === 0) return null;
  return [frequency, times.join(" و ")].filter(Boolean).join("، ");
}

/**
 * Persian counting word for a dosage form, taken from the catalog string.
 * Returns null when the form is missing or unknown — callers then show NO
 * unit word instead of inventing one («واحد» is never fabricated).
 */
export function dosageUnitWordFa(dosageForm?: string | null): string | null {
  const form = (dosageForm ?? "").toUpperCase();
  if (!form) return null;
  if (form.includes("CAPSULE")) return "کپسول";
  if (form.includes("TABLET")) return "قرص";
  if (form.includes("INJECTION") || form.includes("VIAL")) return "ویال";
  if (form.includes("DROP")) return "قطره";
  if (form.includes("SYRUP") || form.includes("SUSPENSION")) return "میلی‌لیتر";
  if (form.includes("SPRAY")) return "اسپری";
  if (form.includes("CREAM")) return "کرم";
  if (form.includes("OINTMENT")) return "پماد";
  if (form.includes("SUPPOSITORY")) return "شیاف";
  return null;
}

/** «۲۹ قرص باقی‌مانده» — the inventory line on the medication card. */
export function formatRemainingCountFa(
  remainingCount: number,
  dosageForm?: string | null,
): string {
  const unit = dosageUnitWordFa(dosageForm);
  return unit
    ? `${toPersianDigits(remainingCount)} ${unit} باقی‌مانده`
    : `${toPersianDigits(remainingCount)} باقی‌مانده`;
}
