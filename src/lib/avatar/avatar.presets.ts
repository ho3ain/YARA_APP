/**
 * Deterministic avatar presets (P6 §18/§19/§40).
 *
 * The same seed MUST always produce the same avatar — it makes the default
 * avatar stable per person, the shuffle reproducible in tests, and the
 * rendering cacheable. There is no randomness at render time, ever.
 *
 * `avatarForSeed` maps a seed string over the curated set with a simple
 * stable hash (FNV-1a — no dependency, no crypto needed for a cosmetic pick).
 */

import { avatarColorOptions, AVATAR_COLOR_IDS } from "./avatar.constants";
import { AVATAR_ICON_NAMES } from "./avatar.types";
import type { AppTheme } from "@/src/theme/types";
import type { AvatarValue } from "./avatar.types";

function stableHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * The deterministic avatar for a seed (person id, stable display name, or a
 * shuffle seed). Same seed → same {color, icon} in the same theme context.
 */
export function avatarForSeed(seed: string, theme: AppTheme): AvatarValue {
  const hash = stableHash(seed || "yara");
  const icon = AVATAR_ICON_NAMES[hash % AVATAR_ICON_NAMES.length];
  const colorId = AVATAR_COLOR_IDS[(hash >> 8) % AVATAR_COLOR_IDS.length];
  return { color: avatarColorOptions(theme)[colorId], icon };
}

/**
 * «تصویر دیگری» — a fresh preview seed. Preview-only by contract (P6 §19):
 * the caller keeps it in local draft state and persists only the resulting
 * {color, icon} after explicit confirmation.
 */
export function nextAvatarSeed(previousSeed: string): string {
  return `yara-${stableHash(`${previousSeed}:${Date.now()}:${Math.random()}`).toString(36)}`;
}
