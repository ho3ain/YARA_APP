import type { IconName } from "@/src/components/ui/AppIcon";
export function normalizeCatalogQuery(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f\u064b-\u065f]/g, "").trim();
}
export function catalogMatches(query: string, ...values: (string | null | undefined)[]): boolean {
  const needle = normalizeCatalogQuery(query);
  return !needle || values.some(value => value && normalizeCatalogQuery(value).includes(needle));
}
export function measurementCategoryIcon(category?: string | null): IconName {
  const value = normalizeCatalogQuery(category ?? "");
  if (value.includes("cardiovascular") || value.includes("قلب") || value.includes("فشار") || value.includes("نبض") || value.includes("ضربان")) return "HeartPulse";
  if (value.includes("glucose") || value.includes("قند") || value.includes("گلوکز") || value.includes("دیابت")) return "Droplet";
  if (value.includes("body") || value.includes("وزن") || value.includes("bmi") || value.includes("قد") || value.includes("چربی")) return "Scale";
  if (value.includes("دما") || value.includes("تب") || value.includes("حرارت")) return "Thermometer";
  if (value.includes("اکسیژن") || value.includes("spo2") || value.includes("تنفس")) return "Wind";
  if (value.includes("vitals") || value.includes("حیاتی")) return "Activity";
  if (value.includes("lifestyle") || value.includes("سلامت")) return "Heart";
  return "HeartPulse";
}

export function activityCategoryIcon(category?: string | null): IconName {
  const value = normalizeCatalogQuery(category ?? "");
  if (value.includes("بدنی") || value.includes("ورزش") || value.includes("gym") || value.includes("دویدن") || value.includes("شنا") || value.includes("تمرین")) return "Dumbbell";
  if (value.includes("نوشیدنی") || value.includes("تغذیه") || value.includes("آب") || value.includes("غذا") || value.includes("رژیم")) return "Utensils";
  if (value.includes("خواب") || value.includes("تنفس") || value.includes("استراحت")) return "Moon";
  if (value.includes("درمانی") || value.includes("توانبخشی") || value.includes("فیزیوتراپی")) return "Stethoscope";
  if (value.includes("آرام") || value.includes("مدیتیشن") || value.includes("یوگا")) return "Flower2";
  if (value.includes("شخصی")) return "Heart";
  if (value.includes("روزمره") || value.includes("قدم") || value.includes("پیاده")) return "Footprints";
  return "Activity";
}
