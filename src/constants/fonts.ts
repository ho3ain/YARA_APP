/**
 * YARA font family registry — the ONLY place that knows how font-weight
 * strings map to registered families (P0-3).
 *
 * Why per-weight families: React Native maps `fontWeight` onto a custom
 * family reliably only when each weight is registered as its own family.
 * So bootstrap registers:
 *
 *   "Vazirmatn"          → Vazirmatn-Regular.ttf   (400)
 *   "Vazirmatn-Medium"   → Vazirmatn-Medium.ttf    (500)
 *   "Vazirmatn-SemiBold" → Vazirmatn-SemiBold.ttf  (600)
 *   "Vazirmatn-Bold"     → Vazirmatn-Bold.ttf      (700)
 *   "Inter" / "Inter-Medium" / "Inter-SemiBold" / "Inter-Bold"
 *
 * `resolveFontFamily()` is the single resolver every text surface uses
 * (AppText centrally; rare native-header exceptions via direct import).
 * If the custom fonts failed to load at bootstrap, the resolver returns
 * `undefined` — RN then renders the platform system font. That is the
 * deliberate graceful fallback (P0-3 §21): the app stays usable, it never
 * crashes, and it never invents a third family.
 */
import { fontFamilies, fontWeights } from "./typography";

export type FontFamilySlot = keyof typeof fontFamilies;

let customFontsAvailable = true;

/** Flipped OFF by bootstrap when the custom fonts could not be loaded. */
export function setCustomFontsAvailable(value: boolean): void {
  customFontsAvailable = value;
}

export function areCustomFontsAvailable(): boolean {
  return customFontsAvailable;
}

const WEIGHT_SUFFIX: Record<string, string> = {
  [fontWeights.regular]: "",
  [fontWeights.medium]: "-Medium",
  [fontWeights.semibold]: "-SemiBold",
  [fontWeights.bold]: "-Bold",
};

/**
 * Resolve the registered family for a base slot + token weight.
 * `weight` accepts the token values ("400"/"500"/"600"/"700"); unknown or
 * missing weights resolve to the Regular registration of the slot.
 */
export function resolveFontFamily(
  slot: FontFamilySlot,
  weight?: string,
): string | undefined {
  if (!customFontsAvailable) {
    return undefined; // graceful system fallback (never a crash, never blank)
  }
  if (slot === "system") {
    return undefined;
  }
  const suffix = (weight && WEIGHT_SUFFIX[weight]) || "";
  return `${fontFamilies[slot]}${suffix}`;
}

/**
 * Bundled font files, registered by bootstrap via `Font.loadAsync`.
 * Lazy on purpose: the requires must run when fonts are actually loaded
 * (bootstrap), not at module-eval time — so importing anything upstream of
 * this file in a test never touches expo-asset/expo-font.
 */
export function getFontAssets(): Record<string, number> {
  return {
    Vazirmatn: require("../../assets/fonts/Vazirmatn-Regular.ttf"),
    "Vazirmatn-Medium": require("../../assets/fonts/Vazirmatn-Medium.ttf"),
    "Vazirmatn-SemiBold": require("../../assets/fonts/Vazirmatn-SemiBold.ttf"),
    "Vazirmatn-Bold": require("../../assets/fonts/Vazirmatn-Bold.ttf"),
    Inter: require("../../assets/fonts/Inter-Regular.otf"),
    "Inter-Medium": require("../../assets/fonts/Inter-Medium.otf"),
    "Inter-SemiBold": require("../../assets/fonts/Inter-SemiBold.otf"),
    "Inter-Bold": require("../../assets/fonts/Inter-Bold.otf"),
  };
}
