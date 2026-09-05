import {
  canonicalizeToStoredUnit,
  convertToDisplayUnit,
  formatMeasurementValue,
  measurementKindForUnit,
  unitLabel,
  WEIGHT_UNIT_LABELS,
} from "./measurementUnits";

import type { MeasurementUnits } from "./measurementUnits";

const METRIC: MeasurementUnits = { weight_unit: "kg", height_unit: "cm" };
const IMPERIAL: MeasurementUnits = { weight_unit: "lb", height_unit: "ft_in" };

describe("measurementKindForUnit", () => {
  it("recognises the canonical units in either language", () => {
    expect(measurementKindForUnit("kg")).toBe("weight");
    expect(measurementKindForUnit("کیلوگرم")).toBe("weight");
    expect(measurementKindForUnit("cm")).toBe("height");
    expect(measurementKindForUnit("سانتی‌متر")).toBe("height");
  });

  it("refuses to guess about anything else", () => {
    // Relabelling a blood-pressure reading would be a clinical error, not a
    // formatting nit — so an unknown unit must be returned untouched.
    expect(measurementKindForUnit("mmHg")).toBeNull();
    expect(measurementKindForUnit("°C")).toBeNull();
    expect(measurementKindForUnit(null)).toBeNull();
    expect(measurementKindForUnit("")).toBeNull();
  });
});

describe("unit conversion", () => {
  it("converts kilograms to pounds for display only", () => {
    expect(convertToDisplayUnit(72.5, "weight", METRIC)).toBe(72.5);
    expect(convertToDisplayUnit(72.5, "weight", IMPERIAL).toFixed(1)).toBe("159.8");
  });

  it("leaves a metric preference untouched", () => {
    expect(convertToDisplayUnit(175, "height", METRIC)).toBe(175);
  });

  it("does not convert a value that is already in the display unit", () => {
    expect(canonicalizeToStoredUnit(72.5, "weight", "kg")).toBe(72.5);
    // A legacy row stored in pounds is normalised before the display conversion
    // runs, so it is not converted twice.
    expect(canonicalizeToStoredUnit(160, "weight", "lb").toFixed(1)).toBe("72.6");
    expect(canonicalizeToStoredUnit(120, "weight", "mmHg")).toBe(120);
  });
});

describe("formatMeasurementValue", () => {
  it("labels the number with the account's unit word", () => {
    expect(formatMeasurementValue(72.5, "weight", METRIC)).toBe("72.5 کیلوگرم");
    expect(formatMeasurementValue(72.5, "weight", IMPERIAL)).toBe("159.8 پوند");
    expect(formatMeasurementValue(175, "height", METRIC)).toBe("175 سانتی‌متر");
  });

  it("writes feet and inches as they are read, without a trailing label", () => {
    expect(formatMeasurementValue(175, "height", IMPERIAL)).toBe(`5'9"`);
    expect(formatMeasurementValue(183, "height", IMPERIAL)).toBe(`6'0"`);
  });

  it("shows a dash for a missing measurement instead of a zero", () => {
    expect(formatMeasurementValue(null, "weight", IMPERIAL)).toBe("—");
    expect(formatMeasurementValue(Number.NaN, "weight", METRIC)).toBe("—");
  });

  it("shares one word list with the settings picker", () => {
    expect(WEIGHT_UNIT_LABELS.kg).toBe("کیلوگرم");
    expect(unitLabel(IMPERIAL, "height")).toBe("فوت و اینچ");
  });
});
