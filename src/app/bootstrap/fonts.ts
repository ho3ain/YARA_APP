import * as Font from "expo-font";

import {
  getFontAssets,
  setCustomFontsAvailable,
} from "@/src/constants/fonts";

/**
 * Real font loading (P0-3) — registers the YARA families per weight:
 * Vazirmatn 400/500/600/700 + Inter 400/500/600/700 (see constants/fonts.ts).
 *
 * Fallback contract (P0 §21): this function NEVER throws. If any asset
 * fails to register it flips the resolver to system-font mode (so every
 * AppText renders the platform font) and returns false — the app boots and
 * stays fully usable. The fallback is not the intended production path;
 * bootstrap surfaces the failure so it is visible during development.
 */
export async function loadFonts(): Promise<boolean> {
  try {
    await Font.loadAsync(getFontAssets());
    setCustomFontsAvailable(true);
    return true;
  } catch (error) {
    setCustomFontsAvailable(false);
    console.warn(
      "[fonts] YARA fonts (Vazirmatn/Inter) failed to load — falling back to the system font. " +
        "The app remains usable; investigate assets/fonts before shipping.",
      error,
    );
    return false;
  }
}
