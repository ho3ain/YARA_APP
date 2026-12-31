/**
 * Injection site tracking types and pure calculation helpers.
 *
 * Patient-level shared history across all injectable medications:
 * all injectable treatments for a patient rotate across the same body sites.
 */

export type InjectionSiteId =
  // Front View
  | "arm_right_front"
  | "arm_left_front"
  | "abdomen_right_upper"
  | "abdomen_left_upper"
  | "abdomen_right_lower"
  | "abdomen_left_lower"
  | "thigh_right_front"
  | "thigh_left_front"
  // Back View
  | "arm_right_back"
  | "arm_left_back"
  | "buttock_right"
  | "buttock_left"
  | "thigh_right_back"
  | "thigh_left_back";

export type InjectionViewMode = "front" | "back";

export type InjectionSiteAgeCategory =
  | "recent" // < 14 days (< 2 weeks) - red
  | "medium" // 14 to < 21 days (2 to < 3 weeks) - orange
  | "older" // 21 to 56 days (3 to 8 weeks) - yellow
  | "rested" // > 56 days (> 8 weeks) - green
  | "none"; // no prior injection recorded - gray

export interface InjectionSiteDefinition {
  id: InjectionSiteId;
  view: InjectionViewMode;
  label: string;
  shortLabel: string;
  side: "right" | "left" | "center";
  area: "arm" | "abdomen" | "thigh" | "buttock";
  cx: number;
  cy: number;
  radius: number;
}

export interface PatientInjectionRecord {
  id: string;
  patientId: string;
  siteId: InjectionSiteId;
  medicationName: string;
  injectedAt: string; // ISO date string
  occurrenceId?: string;
  dose?: string;
  note?: string;
}

export interface InjectionSiteStatus {
  siteId: InjectionSiteId;
  category: InjectionSiteAgeCategory;
  daysAgo: number | null;
  lastInjectedAt?: string;
  lastMedicationName?: string;
  isLastInjectedSite: boolean;
}

export const INJECTION_SITE_DEFINITIONS: Record<InjectionSiteId, InjectionSiteDefinition> = {
  // Front View Sites
  arm_right_front: {
    id: "arm_right_front",
    view: "front",
    label: "بازوی راست (جلو / بیرونی)",
    shortLabel: "بازوی راست",
    side: "right",
    area: "arm",
    cx: 48,
    cy: 88,
    radius: 12,
  },
  arm_left_front: {
    id: "arm_left_front",
    view: "front",
    label: "بازوی چپ (جلو / بیرونی)",
    shortLabel: "بازوی چپ",
    side: "left",
    area: "arm",
    cx: 172,
    cy: 88,
    radius: 12,
  },
  abdomen_right_upper: {
    id: "abdomen_right_upper",
    view: "front",
    label: "شکم (بالا راست)",
    shortLabel: "شکم بالا راست",
    side: "right",
    area: "abdomen",
    cx: 92,
    cy: 104,
    radius: 10,
  },
  abdomen_left_upper: {
    id: "abdomen_left_upper",
    view: "front",
    label: "شکم (بالا چپ)",
    shortLabel: "شکم بالا چپ",
    side: "left",
    area: "abdomen",
    cx: 128,
    cy: 104,
    radius: 10,
  },
  abdomen_right_lower: {
    id: "abdomen_right_lower",
    view: "front",
    label: "شکم (پایین راست)",
    shortLabel: "شکم پایین راست",
    side: "right",
    area: "abdomen",
    cx: 92,
    cy: 124,
    radius: 10,
  },
  abdomen_left_lower: {
    id: "abdomen_left_lower",
    view: "front",
    label: "شکم (پایین چپ)",
    shortLabel: "شکم پایین چپ",
    side: "left",
    area: "abdomen",
    cx: 128,
    cy: 124,
    radius: 10,
  },
  thigh_right_front: {
    id: "thigh_right_front",
    view: "front",
    label: "ران راست (جلو)",
    shortLabel: "ران راست",
    side: "right",
    area: "thigh",
    cx: 88,
    cy: 178,
    radius: 13,
  },
  thigh_left_front: {
    id: "thigh_left_front",
    view: "front",
    label: "ران چپ (جلو)",
    shortLabel: "ران چپ",
    side: "left",
    area: "thigh",
    cx: 132,
    cy: 178,
    radius: 13,
  },

  // Back View Sites
  arm_right_back: {
    id: "arm_right_back",
    view: "back",
    label: "بازوی راست (پشت)",
    shortLabel: "بازوی راست (پشت)",
    side: "right",
    area: "arm",
    cx: 48,
    cy: 88,
    radius: 12,
  },
  arm_left_back: {
    id: "arm_left_back",
    view: "back",
    label: "بازوی چپ (پشت)",
    shortLabel: "بازوی چپ (پشت)",
    side: "left",
    area: "arm",
    cx: 172,
    cy: 88,
    radius: 12,
  },
  buttock_right: {
    id: "buttock_right",
    view: "back",
    label: "باسن راست (بخش فوقانی خارجی)",
    shortLabel: "باسن راست",
    side: "right",
    area: "buttock",
    cx: 86,
    cy: 142,
    radius: 13,
  },
  buttock_left: {
    id: "buttock_left",
    view: "back",
    label: "باسن چپ (بخش فوقانی خارجی)",
    shortLabel: "باسن چپ",
    side: "left",
    area: "buttock",
    cx: 134,
    cy: 142,
    radius: 13,
  },
  thigh_right_back: {
    id: "thigh_right_back",
    view: "back",
    label: "ران راست (پشت)",
    shortLabel: "ران راست (پشت)",
    side: "right",
    area: "thigh",
    cx: 88,
    cy: 182,
    radius: 13,
  },
  thigh_left_back: {
    id: "thigh_left_back",
    view: "back",
    label: "ران چپ (پشت)",
    shortLabel: "ران چپ (پشت)",
    side: "left",
    area: "thigh",
    cx: 132,
    cy: 182,
    radius: 13,
  },
};

/**
 * Classifies the time elapsed since the last injection at a given site.
 * Rotation guidelines:
 *  - < 14 days (recent / red) -> avoid reuse
 *  - 14 - 21 days (medium / orange) -> moderate rest
 *  - 21 - 56 days (older / yellow) -> well rested
 *  - > 56 days (rested / green) -> optimal rotation site
 *  - None (none / gray) -> never used / clean site
 */
export function calculateSiteAgeCategory(
  lastInjectedAt: string | Date | null | undefined,
  now: Date = new Date(),
): { category: InjectionSiteAgeCategory; daysAgo: number | null } {
  if (!lastInjectedAt) {
    return { category: "none", daysAgo: null };
  }
  const injectedDate =
    typeof lastInjectedAt === "string" ? new Date(lastInjectedAt) : lastInjectedAt;
  const elapsedMs = now.getTime() - injectedDate.getTime();
  if (Number.isNaN(elapsedMs) || elapsedMs < 0) {
    return { category: "none", daysAgo: null };
  }
  const daysAgo = Math.floor(elapsedMs / (1000 * 60 * 60 * 24));

  if (daysAgo < 14) {
    return { category: "recent", daysAgo };
  }
  if (daysAgo < 21) {
    return { category: "medium", daysAgo };
  }
  if (daysAgo <= 56) {
    return { category: "older", daysAgo };
  }
  return { category: "rested", daysAgo };
}

export function getSiteCategoryColor(category: InjectionSiteAgeCategory): string {
  switch (category) {
    case "recent":
      return "#EF4444"; // Red - < 14 days
    case "medium":
      return "#F97316"; // Orange - 14-21 days
    case "older":
      return "#EAB308"; // Yellow - 21-56 days
    case "rested":
      return "#22C55E"; // Green - > 56 days
    case "none":
    default:
      return "#9CA3AF"; // Gray - no history
  }
}

export function getSiteCategoryLabel(category: InjectionSiteAgeCategory): string {
  switch (category) {
    case "recent":
      return "کمتر از ۱۴ روز پیش";
    case "medium":
      return "۱۴ تا ۲۱ روز پیش";
    case "older":
      return "۳ تا ۸ هفته پیش";
    case "rested":
      return "بیش از ۸ هفته پیش";
    case "none":
    default:
      return "بدون سابقه ثبت‌شده";
  }
}

const INJECTABLE_ROUTES = new Set([
  "subcutaneous",
  "intramuscular",
  "intravenous",
  "intradermal",
  "injection",
  "injectable",
  "sc",
  "im",
  "iv",
  "تزریقی",
  "زیرجلدی",
  "عضلانی",
  "وریدی",
  "داخل جلدی",
]);

const NON_INJECTABLE_ROUTES = new Set([
  "oral",
  "topical",
  "ophthalmic",
  "otic",
  "nasal",
  "inhalation",
  "rectal",
  "sublingual",
  "buccal",
  "transdermal",
  "vaginal",
  "خوراکی",
  "موضعی",
  "چشمی",
  "گوشی",
  "استنشاقی",
  "شیاف",
  "زیرزبانی",
  "پوستی",
]);

const INJECTABLE_FORMS = new Set([
  "injection",
  "injectable",
  "subcutaneous",
  "intramuscular",
  "intravenous",
  "intradermal",
  "auto_injector",
  "autoinjector",
  "pen",
  "prefilled_syringe",
  "vial",
  "ampoule",
  "ampul",
  "آمپول",
  "ویال",
  "سرنگ",
  "قلم",
  "قلم_تزریق",
  "سرنگ_از_پیش_پر_شده",
  "تزریقی",
  "زیرجلدی",
  "عضلانی",
  "وریدی",
]);

const NON_INJECTABLE_FORMS = new Set([
  "tablet",
  "capsule",
  "pill",
  "syrup",
  "suspension",
  "solution_oral",
  "cream",
  "ointment",
  "gel",
  "drops",
  "eye_drops",
  "ear_drops",
  "spray",
  "inhaler",
  "suppository",
  "lozenge",
  "patch",
  "قرص",
  "کپسول",
  "شربت",
  "سوسپانسیون",
  "پماد",
  "کرم",
  "ژل",
  "قطره",
  "اسپری",
  "شیاف",
  "محلول خوراکی",
]);

const KNOWN_INJECTABLE_ACTIVES = [
  "insulin",
  "adalimumab",
  "somatropin",
  "enoxaparin",
  "heparin",
  "methotrexate",
  "dupilumab",
  "semaglutide",
  "tirzepatide",
  "liraglutide",
  "pegfilgrastim",
  "filgrastim",
  "etanercept",
  "infliximab",
  "ustekinumab",
  "neurobion",
  "penicillin",
  "ozempic",
  "mounjaro",
  "dupixent",
  "saxenda",
  "victoza",
  "lantus",
  "humalog",
  "novorapid",
  "انسولین",
  "سوماتروپین",
  "انوکساپارین",
  "هپارین",
  "متوترکسات",
  "آدالیمومب",
  "نوروبیون",
  "پنی‌سیلین",
  "دوپیکسنت",
  "اوزمپیک",
  "مونجارو",
  "ساکسندا",
  "ویکتوزا",
  "لانتوس",
  "نوورپید",
  "هومالوگ",
];

/**
 * Determines whether a medication/occurrence requires injection site tracking
 * according to strict clinical hierarchy:
 *  1. Explicit catalog metadata
 *  2. Administration route (oral/topical strictly reject)
 *  3. Dosage form (tablet/capsule strictly reject)
 *  4. Fallback keyword check only if route and form are unspecified.
 */
export function isInjectableMedication(info: {
  name?: string | null;
  genericName?: string | null;
  dosageForm?: string | null;
  route?: string | null;
  metadata?: Record<string, unknown> | null;
}): boolean {
  if (!info) return false;

  // 1. Explicit Metadata Override
  if (
    info.metadata?.is_injectable === true ||
    info.metadata?.requires_injection_site === true
  ) {
    return true;
  }
  if (info.metadata?.is_injectable === false) {
    return false;
  }

  // 2. Normalize route
  const rawRoute = String(info.route || info.metadata?.route || "")
    .trim()
    .toLowerCase();
  if (rawRoute) {
    if (NON_INJECTABLE_ROUTES.has(rawRoute)) {
      return false; // Explicit non-injectable route wins over keywords/names
    }
    if (INJECTABLE_ROUTES.has(rawRoute)) {
      return true;
    }
  }

  // 3. Normalize dosage form
  const rawForm = String(
    info.dosageForm ||
      info.metadata?.dosage_form ||
      info.metadata?.form ||
      "",
  )
    .trim()
    .toLowerCase();
  if (rawForm) {
    if (NON_INJECTABLE_FORMS.has(rawForm)) {
      return false; // Explicit non-injectable form (e.g. tablet) wins
    }
    const formParts = rawForm
      .split(/[,;\s]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (
      formParts.some(
        (p) => INJECTABLE_FORMS.has(p) || INJECTABLE_ROUTES.has(p),
      )
    ) {
      return true;
    }
    if (
      INJECTABLE_FORMS.has(rawForm) ||
      /inject|تزریق|آمپول|ویال|سرنگ|subcutaneous|intramuscular|intravenous|\bsc\b|\bim\b|\biv\b/i.test(
        rawForm,
      )
    ) {
      return true;
    }
  }

  // 4. Fallback: check names and actives if not explicitly non-injectable
  const textToCheck = [info.name, info.genericName]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (textToCheck) {
    for (const keyword of KNOWN_INJECTABLE_ACTIVES) {
      if (textToCheck.includes(keyword)) {
        return true;
      }
    }
    for (const formKeyword of INJECTABLE_FORMS) {
      if (textToCheck.includes(formKeyword)) {
        return true;
      }
    }
  }

  return false;
}
