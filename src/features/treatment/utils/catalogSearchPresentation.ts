import type { IconName } from "@/src/components/ui/AppIcon";
export function normalizeCatalogQuery(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f\u064b-\u065f]/g, "").trim();
}
export function catalogMatches(query: string, ...values: (string | null | undefined)[]): boolean {
  const needle = normalizeCatalogQuery(query);
  return !needle || values.some(value => value && normalizeCatalogQuery(value).includes(needle));
}
export function measurementCategoryIcon(category?: string | null): IconName {
  switch (category) { case "cardiovascular": return "HeartPulse"; case "vitals": return "Activity"; case "body": return "Scale"; case "glucose": return "Droplet"; case "lifestyle": return "Heart"; default: return "Activity"; }
}
export function activityCategoryIcon(category?: string | null): IconName {
  const value = normalizeCatalogQuery(category ?? "");
  if (value.includes("بدنی") || value.includes("ورزش")) return "Dumbbell";
  if (value.includes("نوشیدنی") || value.includes("تغذیه")) return "Utensils";
  if (value.includes("خواب") || value.includes("تنفس")) return "Moon";
  if (value.includes("درمانی") || value.includes("توانبخشی")) return "Stethoscope";
  if (value.includes("آرام")) return "Flower2";
  if (value.includes("شخصی")) return "Heart";
  if (value.includes("روزمره")) return "Footprints";
  return "Activity";
}
