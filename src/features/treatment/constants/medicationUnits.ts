export type MedicationUnitOption = {
  id: string;
  label: string;
  value: string;
};

export const MEDICATION_UNIT_OPTIONS: MedicationUnitOption[] = [
  { id: "tablet", label: "قرص", value: "tablet" },
  { id: "capsule", label: "کپسول", value: "capsule" },
  { id: "sachet", label: "ساشه", value: "sachet" },
  { id: "drop", label: "قطره", value: "drop" },
  { id: "ml", label: "میلی‌لیتر", value: "ml" },
  { id: "mg", label: "میلی‌گرم", value: "mg" },
  { id: "suppository", label: "شیاف", value: "suppository" },
  { id: "puff", label: "پاف", value: "puff" },
  { id: "spray", label: "اسپری", value: "spray" },
  { id: "ampoule", label: "آمپول", value: "ampoule" },
  { id: "vial", label: "ویال", value: "vial" },
  { id: "gel", label: "ژل", value: "gel" },
  { id: "cream", label: "کرم", value: "cream" },
  { id: "ointment", label: "پماد", value: "ointment" },
  { id: "patch", label: "پچ", value: "patch" },
  { id: "unit", label: "واحد", value: "unit" },
];
