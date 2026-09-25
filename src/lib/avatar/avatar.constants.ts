/**
 * Avatar constants + curated option set (P6 §15/§17/§67).
 *
 * The user never sees raw hex values: colors are offered as five curated
 * YARA surfaces resolved FROM THE TOKENS at call time, and icons are offered
 * with Persian labels (`AVATAR_ICON_LABELS`). The curated set is small on
 * purpose — enough variety to feel personal, small enough to stay calm.
 */

import { colors } from "@/src/constants/colors";
import type { AppTheme } from "@/src/theme/types";

import type { AvatarIconName } from "./avatar.types";

/** Semantic color option ids — the picker's stable, testable identifiers. */
export const AVATAR_COLOR_IDS = ["brand", "green", "orange", "violet", "pink"] as const;
export type AvatarColorId = (typeof AVATAR_COLOR_IDS)[number];

export const AVATAR_COLOR_LABELS: Record<AvatarColorId, string> = {
  brand: "بنفش یارا",
  green: "سبز سلامت",
  orange: "نارنجی گرم",
  violet: "بنفش توت",
  pink: "صورتی ملایم",
};

/**
 * The curated background set, resolved from the real color system (P0 tokens
 * + the existing category ramp the Treatment picker already used). No raw
 * design values are invented here — this is a mapping, not a palette.
 */
export function avatarColorOptions(theme: AppTheme): Record<AvatarColorId, string> {
  return {
    brand: theme.colors.action.primary,
    green: colors.category.green,
    orange: colors.category.orange,
    violet: colors.category.violet,
    pink: colors.category.pink,
  };
}

/** Every curated hex — used by validation and the deterministic presets. */
export function allAvatarColors(theme: AppTheme): string[] {
  const options = avatarColorOptions(theme);
  return AVATAR_COLOR_IDS.map((id) => options[id]);
}
