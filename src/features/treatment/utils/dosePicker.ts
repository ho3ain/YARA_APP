import { DoseValue } from "../types/dosePicker";

export function getSafeDoseStep(step?: number): number {
  if (!step || Number.isNaN(step) || step <= 0) {
    return 1;
  }

  return step;
}

export function getSafeMinDose(minValue?: number): number {
  if (!minValue || Number.isNaN(minValue) || minValue < 1) {
    return 1;
  }

  return minValue;
}

export function getSafeMaxDose(maxValue?: number): number | undefined {
  if (maxValue == null || Number.isNaN(maxValue)) {
    return undefined;
  }

  if (maxValue < 1) {
    return 1;
  }

  return maxValue;
}

export function clampDoseValue(
  value: number,
  minValue = 1,
  maxValue?: number,
): DoseValue {
  if (Number.isNaN(value)) {
    return minValue;
  }

  let nextValue = Math.max(minValue, value);

  if (maxValue != null) {
    nextValue = Math.min(nextValue, maxValue);
  }

  return nextValue;
}

export function sanitizeDoseText(text: string): string {
  return text.replace(/[^\d]/g, "").slice(0, 3);
}

export function parseDoseText(
  text: string,
  minValue = 1,
  maxValue?: number,
): DoseValue {
  if (!text) {
    return minValue;
  }

  const parsed = Number(text);

  return clampDoseValue(parsed, minValue, maxValue);
}

export function formatDoseValue(value?: number): string {
  if (value == null || Number.isNaN(value)) {
    return "";
  }

  return String(value);
}

export function incrementDose(
  currentValue: number,
  step = 1,
  maxValue?: number,
): DoseValue {
  const nextValue = currentValue + step;
  return clampDoseValue(nextValue, 1, maxValue);
}

export function decrementDose(
  currentValue: number,
  step = 1,
  minValue = 1,
): DoseValue {
  const nextValue = currentValue - step;
  return clampDoseValue(nextValue, minValue);
}
