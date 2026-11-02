import type { IconName } from "@/src/components/ui/AppIcon";
import type { AppTheme } from "@/src/theme/types";
import { presentMedicationForm } from "./medicationCatalogPresentation";

/** Stable API tokens, not raw color values, so every device renders consistently. */
export const MEDICATION_ICONS = [
  { id: "Pill", label: "قرص یا کپسول" },
  { id: "Syringe", label: "تزریقی" },
  { id: "TubeLotion", label: "کرم یا پماد" },
  { id: "Droplet", label: "قطره" },
  { id: "SprayCan", label: "اسپری" },
  { id: "FlaskConical", label: "شربت یا محلول" },
  { id: "Package", label: "بسته" },
] as const;

export const MEDICATION_COLORS = [
  { id: "mint", label: "سبز نعنایی" },
  { id: "sky", label: "آبی" },
  { id: "peach", label: "هلویی" },
  { id: "lavender", label: "بنفش" },
  { id: "sand", label: "زرد" },
  { id: "face", label: "کرم" },
] as const;

export type MedicationColor = (typeof MEDICATION_COLORS)[number]["id"];

export function medicationAppearanceIcon(
  override: string | null | undefined,
  dosageForm?: string | null,
): IconName {
  return (
    MEDICATION_ICONS.find((item) => item.id === override)?.id ??
    presentMedicationForm(dosageForm).icon
  );
}

export function medicationAppearanceColor(
  theme: AppTheme,
  color?: string | null,
): string {
  const id = MEDICATION_COLORS.find((item) => item.id === color)?.id ?? "mint";
  return theme.colors.avatar[id];
}
