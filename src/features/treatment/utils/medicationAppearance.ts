import type { IconName } from "@/src/components/ui/AppIcon";
import {
  medicationAppearancePalette,
  medicationAppearanceSurface,
} from "@/src/constants/medicationAppearanceColors";
import type { AppTheme } from "@/src/theme/types";
import { presentMedicationForm } from "./medicationCatalogPresentation";
import {
  MEDICATION_SHAPE_PATHS,
  type MedicationShapeId,
} from "./medicationShapePaths";

/**
 * Stable identifiers are persisted on the medication, not hex values or
 * positions in the grid. Never rename an identifier that has shipped.
 */
export const MEDICATION_COLORS = [
  { id: "no_color", label: "بدون رنگ", hex: null },
  { id: "white", label: "سفید", hex: medicationAppearancePalette.white },
  { id: "cream", label: "کرم روشن", hex: medicationAppearancePalette.cream },
  { id: "burgundy", label: "زرشکی", hex: medicationAppearancePalette.burgundy },
  { id: "red", label: "قرمز", hex: medicationAppearancePalette.red },
  {
    id: "fuchsia",
    label: "صورتی پررنگ",
    hex: medicationAppearancePalette.fuchsia,
  },
  { id: "rose", label: "صورتی روشن", hex: medicationAppearancePalette.rose },
  { id: "coral", label: "مرجانی", hex: medicationAppearancePalette.coral },
  { id: "orange", label: "نارنجی", hex: medicationAppearancePalette.orange },
  { id: "yellow", label: "زرد", hex: medicationAppearancePalette.yellow },
  { id: "mustard", label: "خردلی", hex: medicationAppearancePalette.mustard },
  {
    id: "light_green",
    label: "سبز روشن",
    hex: medicationAppearancePalette.light_green,
  },
  { id: "green", label: "سبز", hex: medicationAppearancePalette.green },
  {
    id: "turquoise",
    label: "فیروزه‌ای",
    hex: medicationAppearancePalette.turquoise,
  },
  { id: "teal", label: "سبزآبی", hex: medicationAppearancePalette.teal },
  {
    id: "light_blue",
    label: "آبی روشن",
    hex: medicationAppearancePalette.light_blue,
  },
  { id: "blue", label: "آبی", hex: medicationAppearancePalette.blue },
  { id: "lilac", label: "یاسی روشن", hex: medicationAppearancePalette.lilac },
  { id: "violet", label: "بنفش", hex: medicationAppearancePalette.violet },
  { id: "brown", label: "قهوه‌ای", hex: medicationAppearancePalette.brown },
  { id: "grey", label: "خاکستری", hex: medicationAppearancePalette.grey },
  {
    id: "graphite",
    label: "خاکستری تیره",
    hex: medicationAppearancePalette.graphite,
  },
] as const;

export type MedicationColor = (typeof MEDICATION_COLORS)[number]["id"];

type ShapeOption = { id: MedicationShapeId; label: string };
type ShapeGroup = { id: string; label: string; shapes: readonly ShapeOption[] };

/** The eight separated groups and their order follow the supplied reference. */
export const MEDICATION_SHAPE_GROUPS = [
  {
    id: "forms",
    label: "شکل‌های عمومی",
    shapes: [
      { id: "form_spray", label: "اسپری" },
      { id: "form_dropper", label: "قطره‌چکان" },
      { id: "form_nasal", label: "اسپری بینی" },
      { id: "form_drops", label: "قطره" },
      { id: "form_bottle", label: "بطری دارو" },
      { id: "form_cup", label: "پیمانه" },
      { id: "form_spoon", label: "قاشق دارو" },
      { id: "form_inhaler", label: "اسپری استنشاقی" },
      { id: "form_disc", label: "دستگاه استنشاقی دیسکی" },
    ],
  },
  {
    id: "tablets",
    label: "قرص‌ها",
    shapes: [
      { id: "tablet_capsule", label: "قرص کپسولی خط‌دار" },
      { id: "tablet_round", label: "قرص گرد خط‌دار" },
      { id: "tablet_oval", label: "قرص بیضی" },
      { id: "tablet_oblong", label: "قرص بیضی پهن" },
      { id: "tablet_rectangle", label: "قرص مستطیلی دوخط" },
      { id: "tablet_teardrop", label: "قرص قطره‌ای" },
      { id: "tablet_half", label: "قرص نیم‌دایره" },
      { id: "tablet_diamond", label: "قرص لوزی" },
      { id: "tablet_heart", label: "قرص قلبی" },
      { id: "tablet_double", label: "قرص دوتایی" },
      { id: "tablet_bean", label: "قرص لوبیایی" },
      { id: "tablet_triangle", label: "قرص مثلثی" },
      { id: "tablet_square", label: "قرص مربعی" },
      { id: "tablet_hexagon", label: "قرص شش‌ضلعی" },
      { id: "tablet_shield", label: "قرص سپری" },
      { id: "tablet_trapezoid", label: "قرص ذوزنقه‌ای" },
      { id: "tablet_pentagon", label: "قرص پنج‌ضلعی" },
      { id: "tablet_gem", label: "قرص الماسی" },
      { id: "tablet_house", label: "قرص خانه‌ای" },
      { id: "tablet_octagon", label: "قرص هشت‌ضلعی" },
      { id: "tablet_polygon", label: "قرص چندضلعی" },
      { id: "tablet_long_octagon", label: "قرص چندضلعی کشیده" },
      { id: "tablet_effervescent", label: "قرص جوشان" },
      { id: "tablet_star", label: "قرص ستاره‌ای" },
      { id: "tablet_bear", label: "قرص خرسی" },
    ],
  },
  {
    id: "capsules",
    label: "کپسول‌ها",
    shapes: [
      { id: "capsule_plain", label: "کپسول" },
      { id: "capsule_beads", label: "کپسول دانه‌دار" },
      { id: "capsule_softgel", label: "کپسول نرم" },
    ],
  },
  {
    id: "injections",
    label: "تزریقی‌ها",
    shapes: [
      { id: "injection_syringe", label: "سرنگ" },
      { id: "injection_ampoule", label: "آمپول" },
      { id: "injection_vial", label: "ویال" },
    ],
  },
  {
    id: "topicals",
    label: "داروهای موضعی",
    shapes: [
      { id: "topical_tube", label: "تیوب پماد" },
      { id: "topical_cream", label: "کرم" },
      { id: "topical_jar", label: "ظرف کرم" },
    ],
  },
  {
    id: "powders",
    label: "پودرها",
    shapes: [
      { id: "powder_heap", label: "پودر" },
      { id: "powder_spoon", label: "پودر در پیمانه" },
      { id: "powder_granules", label: "گرانول" },
      { id: "powder_sachet", label: "ساشه پودر" },
    ],
  },
  {
    id: "devices",
    label: "ابزار و فرآورده‌های دیگر",
    shapes: [
      { id: "device_strip", label: "نوار دارویی" },
      { id: "device_iud", label: "آی‌یودی" },
      { id: "device_ring", label: "حلقه" },
      { id: "device_suppository", label: "شیاف" },
      { id: "device_drops", label: "قطره موضعی" },
    ],
  },
  {
    id: "other",
    label: "سایر شکل‌ها",
    shapes: [
      { id: "other_round", label: "برچسب گرد" },
      { id: "other_square", label: "برچسب مربعی" },
      { id: "other_tea", label: "دمنوش" },
      { id: "other_leaf", label: "گیاهی" },
    ],
  },
] as const satisfies readonly ShapeGroup[];

export const MEDICATION_SHAPES: readonly ShapeOption[] = (
  MEDICATION_SHAPE_GROUPS as readonly ShapeGroup[]
).flatMap((group) => group.shapes);

/** Previously shipped choices stay readable and retain their saved IDs. */
export const LEGACY_MEDICATION_ICONS = [
  "Pill",
  "Syringe",
  "TubeLotion",
  "Droplet",
  "SprayCan",
  "FlaskConical",
  "Package",
] as const;
const legacyShapes: Partial<
  Record<(typeof LEGACY_MEDICATION_ICONS)[number], MedicationShapeId>
> = {
  Pill: "tablet_capsule",
  Syringe: "injection_syringe",
  TubeLotion: "topical_tube",
  Droplet: "form_drops",
  SprayCan: "form_spray",
  FlaskConical: "form_bottle",
};
const legacyColors = [
  "mint",
  "sky",
  "peach",
  "lavender",
  "sand",
  "face",
] as const;
type LegacyColor = (typeof legacyColors)[number];

export function isLegacyMedicationColor(
  value: string | null | undefined,
): value is LegacyColor {
  return legacyColors.some((color) => color === value);
}

export function medicationAppearanceShape(
  override: string | null | undefined,
  dosageForm?: string | null,
): MedicationShapeId | null {
  if (
    override &&
    Object.prototype.hasOwnProperty.call(MEDICATION_SHAPE_PATHS, override)
  ) {
    return override as MedicationShapeId;
  }
  const legacy = LEGACY_MEDICATION_ICONS.find((id) => id === override);
  const fallback = legacy ?? presentMedicationForm(dosageForm).icon;
  return legacyShapes[fallback as keyof typeof legacyShapes] ?? null;
}

/** Lucide fallback for a legacy/unknown icon and generic detail boxes. */
export function medicationAppearanceIcon(
  override: string | null | undefined,
  dosageForm?: string | null,
): IconName {
  return (
    LEGACY_MEDICATION_ICONS.find((item) => item === override) ??
    presentMedicationForm(dosageForm).icon
  );
}

/** The actual hue of the medicine; null/legacy retain the original app colors. */
export function medicationAppearanceFill(
  theme: AppTheme,
  color?: string | null,
): string {
  if (isLegacyMedicationColor(color)) return theme.colors.avatar[color];
  if (color === "no_color")
    return theme.isDark
      ? medicationAppearanceSurface.dark.noColorFill
      : medicationAppearanceSurface.light.noColorFill;
  return (
    MEDICATION_COLORS.find((item) => item.id === color)?.hex ??
    theme.colors.avatar.mint
  );
}

/** Soft tinted circle around a new saturated color; legacy circles are unchanged. */
export function medicationAppearanceColor(
  theme: AppTheme,
  color?: string | null,
): string {
  if (!color) return theme.colors.avatar.mint;
  if (isLegacyMedicationColor(color)) return theme.colors.avatar[color];
  if (!MEDICATION_COLORS.some((item) => item.id === color))
    return theme.colors.avatar.mint;
  const hue = medicationAppearanceFill(theme, color);
  const base = theme.isDark
    ? medicationAppearanceSurface.dark.circleBase
    : medicationAppearanceSurface.light.circleBase;
  const amount = theme.isDark ? 0.42 : 0.24;
  const channel = (hex: string, index: number) =>
    parseInt(hex.slice(index, index + 2), 16);
  const mixed = [1, 3, 5].map((index) =>
    Math.round(
      channel(base, index) * (1 - amount) + channel(hue, index) * amount,
    )
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${mixed.join("")}`;
}

/** Contrast the glyph outline against its selected, sometimes dark, fill. */
function contrastInk(hex: string): string {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return luminance > 0.19
    ? medicationAppearanceSurface.inkDark
    : medicationAppearanceSurface.inkLight;
}

export function medicationAppearanceInk(
  theme: AppTheme,
  color?: string | null,
): string {
  return contrastInk(medicationAppearanceFill(theme, color));
}

/** A legacy Lucide fallback has no fill, so contrast it against the badge. */
export function medicationAppearanceFallbackInk(
  theme: AppTheme,
  color?: string | null,
): string {
  return contrastInk(medicationAppearanceColor(theme, color));
}
