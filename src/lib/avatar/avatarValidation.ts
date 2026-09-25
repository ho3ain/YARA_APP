/**
 * Avatar validation + normalization (P6 §9/§38 on the client side).
 *
 * The backend is the enforcement authority (its DTO allowlist mirrors this
 * module); these helpers keep the CLIENT honest too: a malformed or
 * unsupported server value must degrade to the safe fallback, never crash a
 * screen and never reach the picker as a "valid" selection.
 */

import { AVATAR_ICON_NAMES, type AvatarIconName, type AvatarValue } from "./avatar.types";

/** `#RRGGBB` — the only persisted color format YARA accepts. */
export const AVATAR_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function isAvatarIconName(value: unknown): value is AvatarIconName {
  return (
    typeof value === "string" &&
    (AVATAR_ICON_NAMES as readonly string[]).includes(value)
  );
}

export function isAvatarColor(value: unknown): value is string {
  return typeof value === "string" && AVATAR_COLOR_PATTERN.test(value);
}

/**
 * Normalize an untrusted avatar record (server payload, legacy row, deep link)
 * into a safe `AvatarValue`. Unknown icons/colors become `null` → the
 * component renders its theme fallback. `null`/`undefined` input is valid:
 * "no avatar" is a real state (P6 §39), not an error.
 */
export function normalizeAvatarValue(
  raw: { color?: unknown; icon?: unknown } | null | undefined,
): AvatarValue | null {
  if (raw === null || raw === undefined) return null;
  return {
    color: isAvatarColor(raw.color) ? (raw.color as string) : null,
    icon: isAvatarIconName(raw.icon) ? raw.icon : null,
  };
}
