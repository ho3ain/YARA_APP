/**
 * Onboarding draft — storage-backed persistence for the optional
 * personalization step (TS-ONB-STATE-001 / §16 draft persistence).
 *
 * Lifecycle (explicit, the only place raw storage is touched):
 *   - saved on every field edit while onboarding is active
 *   - restored when the personalization screen mounts, ONLY for the
 *     account that saved it (a `user_id` mismatch discards the payload)
 *   - cleared on: completion, skip, and logout — a finished or abandoned
 *     onboarding never leaks into another session
 *
 * A draft is NOT a backend profile: nothing here claims "saved" — the
 * only backend write is `useCreatePatientProfile` from the screen.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/src/lib/storage/keys";

export type OnboardingDraft = {
  /** The account that owns this draft — the cross-account leakage guard. */
  user_id: string;
  nickname?: string;
  first_name?: string;
  last_name?: string;
  /** Wire format: ISO Gregorian date (the backend contract), converted at this boundary from the Jalali picker. */
  date_of_birth?: string;
};

export async function loadOnboardingDraft(userId: string): Promise<OnboardingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OnboardingDraft;
    // Another account on this device must never see this draft.
    if (parsed?.user_id !== userId) {
      await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING_DRAFT);
      return null;
    }
    return parsed;
  } catch {
    // Corrupt or unreadable draft = no draft. Never a crash, never a guess.
    return null;
  }
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING_DRAFT, JSON.stringify(draft));
  } catch {
    // Persistence is best-effort; the form state remains the live truth.
  }
}

export async function clearOnboardingDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING_DRAFT);
  } catch {
    // Nothing to do — the key is gone either way from the app's perspective.
  }
}
