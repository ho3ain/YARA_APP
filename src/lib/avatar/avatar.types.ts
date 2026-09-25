/**
 * Avatar domain — the ONE canonical avatar contract (P6 §11/§68).
 *
 * YARA's avatar model is the one the backend already persists on the patient
 * record: a curated background color + a curated icon (plus the optional
 * legacy `profile_picture_url`). It is deterministic, offline-renderable,
 * privacy-clean (no third-party engine, no network, no user data leaves the
 * app) and already part of every person record — so P6 consolidates it
 * behind one abstraction instead of introducing a second (e.g. DiceBear)
 * system that would need its own persisted model, dependency and migration.
 *
 * Consumers: `components/avatar/Avatar` (rendering), `AvatarPickerSheet`
 * (selection), account/treatment/progress features (state). Engine details
 * never leak past `lib/avatar` + `components/avatar`.
 */

import type { IconName } from "@/src/components/ui/AppIcon";

/**
 * The curated icon allowlist — exactly the set the picker offers and the
 * backend validates (`IsIn`). Keep in sync with the backend
 * `ALLOWED_AVATAR_ICONS` (userProfile/dto/avatar-preset.constants.ts).
 */
export const AVATAR_ICON_NAMES = [
  "User",
  "PersonStanding",
  "CircleUser",
  "Smile",
  "Heart",
  "Star",
  "Flower",
  "Leaf",
  "PawPrint",
  "Home",
  "Pill",
  "Accessibility",
] as const;

export type AvatarIconName = (typeof AVATAR_ICON_NAMES)[number];

/** Persian labels — the only strings the picker shows (never the raw ids). */
export const AVATAR_ICON_LABELS: Record<AvatarIconName, string> = {
  User: "کاربر",
  PersonStanding: "ایستاده",
  CircleUser: "نیم‌تنه",
  Smile: "خنده",
  Heart: "قلب",
  Star: "ستاره",
  Flower: "گل",
  Leaf: "برگ",
  PawPrint: "ردپا",
  Home: "خانه",
  Pill: "دارو",
  Accessibility: "دسترس‌پذیری",
};

/**
 * The canonical avatar value — mirrors the persisted `avatar_color` /
 * `avatar_icon` columns (both nullable server-side).
 *  - `null` value        → no avatar chosen; rendering falls back to a
 *                           deterministic default (P6 §39/§40).
 *  - `color: null`       → the component's theme fallback surface.
 *  - `icon: null`        → initials/`User` fallback inside the component.
 * Arbitrary hexes or icon ids are NOT valid here — see `avatarValidation`.
 */
export type AvatarValue = {
  color: string | null;
  icon: AvatarIconName | null;
};

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";
