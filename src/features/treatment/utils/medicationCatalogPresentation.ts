import type { IconName } from "@/src/components/ui/AppIcon";

/** Known catalogue form vocabulary. Unknown strings stay unchanged: do not
 * silently discard release characteristics or guess a route of administration. */
const FORM_WORDS: Record<string, string> = {
  TABLET: "قرص", CAPSULE: "کپسول", INJECTION: "تزریقی", INJECTABLE: "تزریقی",
  SOLUTION: "محلول", SUSPENSION: "سوسپانسیون", CREAM: "کرم", OINTMENT: "پماد",
  GEL: "ژل", SYRUP: "شربت", DROPS: "قطره", SPRAY: "اسپری", POWDER: "پودر",
  "FOR SOLUTION": "برای محلول", "FOR SUSPENSION": "برای سوسپانسیون",
  "EXTENDED RELEASE": "آهسته‌رهش", "DELAYED RELEASE": "دیررهش", CHEWABLE: "جویدنی",
  "ORALLY DISINTEGRATING": "دهان‌گشا", EFFERVESCENT: "جوشان", SOLUBLE: "حل‌شونده",
  COATED: "روکش‌دار", "FILM COATED": "روکش‌دار", "GELATIN COATED": "با روکش ژلاتینی",
  "LIQUID FILLED": "حاوی مایع", CONCENTRATE: "کنسانتره", LYOPHILIZED: "لیوفیلیزه",
  EMULSION: "امولسیون", AEROSOL: "آئروسل", METERED: "دوزسنج‌دار", FOAM: "فوم",
  SUPPOSITORY: "شیاف", LOTION: "لوسیون", INHALANT: "استنشاقی", SHAMPOO: "شامپو",
  ENEMA: "تنقیه", PATCH: "چسب پوستی", ELIXIR: "اکسیر", TINCTURE: "تنتور",
  SOAP: "صابون", GAS: "گاز", MOUTHWASH: "دهان‌شویه", GRANULE: "گرانول",
  IMPLANT: "ایمپلنت", DISC: "دیسک", LIQUID: "مایع", STICK: "استیک", PLASTER: "پلاستر",
  LIPOSOMAL: "لیپوزومال", PASTE: "خمیر", "GUM": "آدامس", "CHEWING": "جویدنی",
  INSERT: "اینسرت", DOUCHE: "دوش", "NAIL LACQUER": "لاک ناخن",
  "DELAYED RELEASE PELLETS": "گرانول دیررهش",
};

export function presentMedicationForm(form?: string | null): { label: string | null; icon: IconName } {
  const raw = form?.trim();
  if (!raw) return { label: null, icon: "Package" };
  const upper = raw.toUpperCase();
  const parts = upper.split(",").map((part) => part.trim());
  const translated = parts.map((part) => FORM_WORDS[part]);
  const label = translated.every(Boolean) ? translated.join("، ") : raw;
  let icon: IconName = "Package";
  if (/INJECT|تزریق/.test(upper)) icon = "Syringe";
  else if (parts.some((part) => ["CREAM", "OINTMENT", "LOTION", "GEL", "PASTE", "کرم", "پماد", "ژل"].includes(part))) icon = "TubeLotion";
  else if (/DROPS|قطره/.test(upper)) icon = "Droplet";
  else if (/SPRAY|AEROSOL|INHALANT|اسپری/.test(upper)) icon = "SprayCan";
  else if (/SYRUP|SOLUTION|SUSPENSION|ELIXIR|شربت|محلول/.test(upper)) icon = "FlaskConical";
  else if (/TABLET|CAPSULE|قرص|کپسول/.test(upper)) icon = "Pill";
  return { label, icon };
}

/** The catalogue describes the form, not necessarily a dose volume or package.
 * Preserve that distinction: never infer an ampoule or mL from an injectable. */
export function unitForCatalogForm(form?: string | null): string | undefined {
  const first = form?.split(",")[0]?.trim().toUpperCase();
  if (!first) return undefined;
  const known: Record<string, string> = {
    TABLET: "قرص", "قرص": "قرص", CAPSULE: "کپسول", "کپسول": "کپسول",
    GEL: "ژل", "ژل": "ژل", CREAM: "کرم", "کرم": "کرم",
    OINTMENT: "پماد", "پماد": "پماد", SUPPOSITORY: "شیاف", "شیاف": "شیاف",
    PATCH: "پچ", "پچ": "پچ", SPRAY: "اسپری", "اسپری": "اسپری",
  };
  if (known[first]) return known[first];
  if (first === "SOLUTION" && form?.toUpperCase().split(",").map((s) => s.trim()).includes("DROPS")) return "قطره";
  return presentMedicationForm(first).label ?? undefined;
}

/** Legacy typed routes use "pill" rather than the catalogue's "TABLET". */
export function unitForMedicationType(type?: string): string | undefined {
  const known: Record<string, string> = { pill: "قرص", capsule: "کپسول", drop: "قطره", cream: "کرم", injection: "تزریقی", syrup: "شربت" };
  return type ? known[type] : undefined;
}
