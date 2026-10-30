import { presentMedicationForm, unitForCatalogForm, unitForMedicationType } from "./medicationCatalogPresentation";

describe("catalogue dosage form presentation", () => {
  it.each([
    ["TABLET", "قرص", "Pill"],
    ["CAPSULE, EXTENDED RELEASE", "کپسول، آهسته‌رهش", "Pill"],
    ["CAPSULE, GELATIN COATED", "کپسول، با روکش ژلاتینی", "Pill"],
    ["INJECTION, POWDER, FOR SOLUTION", "تزریقی، پودر، برای محلول", "Syringe"],
    ["OINTMENT", "پماد", "TubeLotion"],
    ["CREAM", "کرم", "TubeLotion"],
    ["SOLUTION, DROPS", "محلول، قطره", "Droplet"],
    ["SYRUP", "شربت", "FlaskConical"],
    ["SPRAY", "اسپری", "SprayCan"],
  ] as const)("maps %s without losing dosage-form qualifiers", (value, label, icon) => {
    expect(presentMedicationForm(value)).toEqual({ label, icon });
  });
  it("does not invent a dosage form and preserves unknown catalogue values", () => {
    expect(presentMedicationForm(null)).toEqual({ label: null, icon: "Package" });
    expect(presentMedicationForm("UNKNOWN FORM")).toEqual({ label: "UNKNOWN FORM", icon: "Package" });
    expect(presentMedicationForm("TABLET, NEW KIND").label).toBe("TABLET, NEW KIND");
  });
});


describe("unitForCatalogForm", () => {
  it.each([["TABLET, FILM COATED", "قرص"], ["CAPSULE", "کپسول"], ["GEL", "ژل"], ["INJECTION", "تزریقی"], ["SOLUTION", "محلول"], ["SOLUTION, DROPS", "قطره"], ["SYRUP", "شربت"], ["unknown", "UNKNOWN"], [null, undefined]])("uses the catalogue form without guessing a package or volume", (form, expected) => {
    expect(unitForCatalogForm(form)).toBe(expected);
  });
});

it("respects typed routes without guessing injection or syrup packaging", () => {
  expect(unitForMedicationType("pill")).toBe("قرص");
  expect(unitForMedicationType("capsule")).toBe("کپسول");
  expect(unitForMedicationType("injection")).toBe("تزریقی");
  expect(unitForMedicationType("syrup")).toBe("شربت");
});
