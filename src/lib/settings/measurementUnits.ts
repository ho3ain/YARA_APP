/**
 * The single contract between the stored measurement and what the app prints.
 *
 * The backend keeps measurements in canonical units (`kg`, `cm`) and the
 * account carries a display preference (`weight_unit`, `height_unit`, SET-007).
 * Every place that shows a weight or a height — a chart card, a treatment row,
 * an entry hint — goes through this module, so a unit change cannot be applied
 * in one screen and forgotten in the next, and no screen carries its own copy of
 * a unit word.
 */

export type MeasurementKind = "weight" | "height";

export type MeasurementUnits = {
  weight_unit: "kg" | "lb";
  height_unit: "cm" | "ft_in";
};

/** Persian is the product language, so unit words live here once. */
export const WEIGHT_UNIT_LABELS: Record<MeasurementUnits["weight_unit"], string> = {
  kg: "کیلوگرم",
  lb: "پوند",
};

export const HEIGHT_UNIT_LABELS: Record<MeasurementUnits["height_unit"], string> = {
  cm: "سانتی‌متر",
  ft_in: "فوت و اینچ",
};

const KG_TO_LB = 2.2046226218;
const CM_TO_IN = 0.3937007874;

const WEIGHT_ALIASES = new Set(["kg", "kgs", "kilogram", "kilograms", "کیلوگرم", "کیلو"]);
const HEIGHT_ALIASES = new Set(["cm", "centimeter", "centimeters", "سانتی‌متر", "سانتیimeter", "سانتیمتر"]);

/**
 * Which kind of measurement a unit word describes. Unknown units return `null`
 * on purpose: a value in `mmHg` or `°C` must be printed exactly as stored —
 * guessing would relabel real clinical data.
 */
export function measurementKindForUnit(unit?: string | null): MeasurementKind | null {
  const token = (unit ?? "").trim().toLowerCase();
  if (!token) return null;
  if (WEIGHT_ALIASES.has(token) || token.startsWith("kg")) return "weight";
  if (HEIGHT_ALIASES.has(token) || token.startsWith("cm")) return "height";
  if (/متر|meter/i.test(token) && /سانتی|centi/i.test(token)) return "height";
  return null;
}

export function unitLabel(units: MeasurementUnits, kind: MeasurementKind): string {
  return kind === "weight"
    ? WEIGHT_UNIT_LABELS[units.weight_unit]
    : HEIGHT_UNIT_LABELS[units.height_unit];
}

/** Canonical value (kg / cm) → the number the account wants to see. */
export function convertToDisplayUnit(
  valueInCanonicalUnit: number,
  kind: MeasurementKind,
  units: MeasurementUnits,
): number {
  if (!Number.isFinite(valueInCanonicalUnit)) return valueInCanonicalUnit;
  if (kind === "weight") {
    return units.weight_unit === "lb"
      ? valueInCanonicalUnit * KG_TO_LB
      : valueInCanonicalUnit;
  }
  return units.height_unit === "ft_in"
    ? valueInCanonicalUnit * CM_TO_IN
    : valueInCanonicalUnit;
}

/** The stored number in the unit the account chose. */
export function canonicalizeToStoredUnit(
  value: number,
  kind: MeasurementKind,
  storedUnit: string,
): number {
  const token = (storedUnit ?? "").trim().toLowerCase();
  const storedKind = measurementKindForUnit(token);
  const same = storedKind === null ? true : storedKind === kind;
  if (!same || !Number.isFinite(value)) return value;
  // Only an imperial *stored* value needs widening; the backend keeps metric.
  if (kind === "weight" && (token === "lb" || token === "lbs" || token === "پوند")) {
    return value / KG_TO_LB;
  }
  if (kind === "height" && (token === "in" || token === "inch" || token === "inches")) {
    return value / CM_TO_IN;
  }
  return value;
}

/**
 * `72.4 کیلوگرم`, `160 پوند`, `175 سانتی‌متر`, `5'9"`.
 *
 * Feet-and-inches is written the way it is read aloud, and it is the one case
 * where the number itself carries the unit, so the label is not appended.
 */
export function formatMeasurementValue(
  value: number | null | undefined,
  kind: MeasurementKind,
  units: MeasurementUnits,
  digits?: string,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (kind === "height" && units.height_unit === "ft_in") {
    const totalInches = value * CM_TO_IN;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches - feet * 12);
    return inches === 12 ? `${feet + 1}'0"` : `${feet}'${inches}"`;
  }
  const converted = convertToDisplayUnit(value, kind, units);
  const rounded = Number.isInteger(converted) ? converted : Number(converted.toFixed(1));
  const text = digits ?? String(rounded);
  return `${text} ${unitLabel(units, kind)}`;
}

export { KG_TO_LB, CM_TO_IN };
