/**
 * Root phase resolution — extracted from RootNavigator so the gate ORDER
 * is unit-testable without mounting the navigator tree (whose imports pull
 * native modules). The order IS the product: loading → intro → auth → pin
 * → onboarding → main, and no state combination may skip a gate — most
 * importantly the PIN lock (Phase-6 invariant).
 *
 * Phase 8 added `intro`: it lives entirely before the first session on a
 * device. A returning device (seen) or ANY authenticated state never sees
 * it again.
 */

export type RootPhase =
  | "loading"
  | "intro"
  | "auth"
  | "pin"
  | "onboarding"
  | "main";

export type RootPhaseInputs = {
  authStatus: "initializing" | "unauthenticated" | "authenticated";
  /** Device-scoped first-run flag (intro completed or skipped). */
  introSeen: boolean;
  isPinEnabled: boolean;
  isUnlocked: boolean;
  onboardingCompleted: boolean;
  isOnboarding: boolean;
};

export function resolveRootPhase(inputs: RootPhaseInputs): RootPhase {
  const {
    authStatus,
    introSeen,
    isPinEnabled,
    isUnlocked,
    onboardingCompleted,
    isOnboarding,
  } = inputs;

  if (authStatus === "initializing") return "loading";
  if (authStatus !== "authenticated") {
    // Intro lives entirely before the first session: a returning device
    // (seen) or any session-bearing state goes straight to auth. The flag
    // of an authenticated user is irrelevant — they never see the intro.
    return introSeen ? "auth" : "intro";
  }
  if (isPinEnabled && !isUnlocked) return "pin";
  if (!onboardingCompleted || isOnboarding) return "onboarding";
  return "main";
}
