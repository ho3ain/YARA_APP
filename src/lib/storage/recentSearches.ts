/**
 * §24/A — recent help-search terms.
 *
 * The same persistence discipline as the onboarding draft (storage/keys.ts):
 * try/catch everywhere, corrupt data = empty list, persistence is best-effort.
 * Pure array logic lives in `pushRecentSearch` so it is unit-testable without
 * React or AsyncStorage.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "./keys";

/** Hard cap — a convenience list, not an archive. */
export const RECENT_SEARCHES_LIMIT = 5;

/** Pure: dedupe (most-recent wins), trim, drop empties, cap. */
export function pushRecentSearch(list: readonly string[], term: string): string[] {
  const clean = term.trim();
  if (!clean) return [...list];
  const rest = list.filter((item) => item !== clean);
  return [clean, ...rest].slice(0, RECENT_SEARCHES_LIMIT);
}

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export async function loadRecentSearches(): Promise<string[]> {
  try {
    return parse(await AsyncStorage.getItem(STORAGE_KEYS.RECENT_SEARCHES));
  } catch {
    return [];
  }
}

export async function saveRecentSearches(list: readonly string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(list));
  } catch {
    // Best-effort; the in-memory list remains the live truth.
  }
}
