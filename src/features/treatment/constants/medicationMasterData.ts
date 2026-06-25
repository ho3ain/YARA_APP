export type MedicationType =
  | "pill"
  | "capsule"
  | "syrup"
  | "injection"
  | "drop"
  | "cream"
  | "other";

export type MedicationMasterItem = {
  id: string;
  name: string;
  genericName?: string;
  type: MedicationType;
  category?: string;
};

export const medicationMasterData: MedicationMasterItem[] = [
  {
    id: "med-001",
    name: "استامینوفن",
    genericName: "Acetaminophen",
    type: "pill",
    category: "مسکن",
  },
  {
    id: "med-002",
    name: "ایبوپروفن",
    genericName: "Ibuprofen",
    type: "pill",
    category: "ضد التهاب",
  },
  {
    id: "med-003",
    name: "آموکسی‌سیلین",
    genericName: "Amoxicillin",
    type: "capsule",
    category: "آنتی‌بیوتیک",
  },
  {
    id: "med-004",
    name: "متفورمین",
    genericName: "Metformin",
    type: "pill",
    category: "دیابت",
  },
  {
    id: "med-005",
    name: "لوزارتان",
    genericName: "Losartan",
    type: "pill",
    category: "فشار خون",
  },
  {
    id: "med-006",
    name: "آتورواستاتین",
    genericName: "Atorvastatin",
    type: "pill",
    category: "چربی خون",
  },
  {
    id: "med-007",
    name: "سیتریزین",
    genericName: "Cetirizine",
    type: "pill",
    category: "ضد حساسیت",
  },
  {
    id: "med-008",
    name: "ویتامین D",
    genericName: "Vitamin D",
    type: "capsule",
    category: "ویتامین",
  },
  {
    id: "med-009",
    name: "ویتامین C",
    genericName: "Vitamin C",
    type: "pill",
    category: "ویتامین",
  },
  {
    id: "med-010",
    name: "امپرازول",
    genericName: "Omeprazole",
    type: "capsule",
    category: "معده",
  },
  {
    id: "med-011",
    name: "انسولین",
    genericName: "Insulin",
    type: "injection",
    category: "دیابت",
  },
  {
    id: "med-012",
    name: "دیفن‌هیدرامین",
    genericName: "Diphenhydramine",
    type: "syrup",
    category: "ضد حساسیت",
  },
  {
    id: "med-013",
    name: "شربت سالبوتامول",
    genericName: "Salbutamol",
    type: "syrup",
    category: "تنفسی",
  },
  {
    id: "med-014",
    name: "قطره چشمی اشک مصنوعی",
    genericName: "Artificial Tears",
    type: "drop",
    category: "چشم",
  },
  {
    id: "med-015",
    name: "پماد زینک اکساید",
    genericName: "Zinc Oxide",
    type: "cream",
    category: "پوستی",
  },
];
