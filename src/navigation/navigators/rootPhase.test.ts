/**
 * Root phase machine — Phase 8 intro gate.
 *
 * The gate ORDER is the product: no state combination may skip a gate.
 * Phase 8 inserts `intro` between loading and auth, driven by the
 * device-scoped seen flag, and must guarantee:
 *   - a first-run device (unauthenticated, unseen) sees the intro exactly once
 *   - a returning device (seen) goes straight to auth
 *   - an authenticated user NEVER sees the intro, even if the flag is
 *     somehow unset (e.g. an upgraded install) — the bootstrap marks it
 *   - PIN lock still outranks onboarding and main (Phase-6 invariant §27)
 */
import { resolveRootPhase } from "./rootPhase";

const BASE = {
  authStatus: "unauthenticated" as const,
  introSeen: false,
  isPinEnabled: false,
  isUnlocked: false,
  onboardingCompleted: true,
  isOnboarding: false,
};

describe("resolveRootPhase — intro gate", () => {
  it("a first-run device sees the intro before auth", () => {
    expect(resolveRootPhase(BASE)).toBe("intro");
  });

  it("a device that has seen the intro goes straight to auth", () => {
    expect(resolveRootPhase({ ...BASE, introSeen: true })).toBe("auth");
  });

  it("an authenticated user never sees the intro, even with the flag unset", () => {
    expect(
      resolveRootPhase({ ...BASE, authStatus: "authenticated" }),
    ).toBe("main");
  });

  it("bootstrapping still wins over the intro (no flash on frame one)", () => {
    expect(
      resolveRootPhase({ ...BASE, authStatus: "initializing" }),
    ).toBe("loading");
  });

  it("an authenticated device with unseen intro still respects the PIN lock", () => {
    expect(
      resolveRootPhase({
        ...BASE,
        authStatus: "authenticated",
        isPinEnabled: true,
        isUnlocked: false,
      }),
    ).toBe("pin");
  });

  it("onboarding still gates main after unlock (regression guard)", () => {
    expect(
      resolveRootPhase({
        ...BASE,
        authStatus: "authenticated",
        isPinEnabled: true,
        isUnlocked: true,
        onboardingCompleted: false,
      }),
    ).toBe("onboarding");
  });

  it("an unauthenticated device mid-onboarding-flag cannot reach main", () => {
    expect(
      resolveRootPhase({
        ...BASE,
        introSeen: true,
        authStatus: "authenticated",
        onboardingCompleted: false,
        isOnboarding: true,
      }),
    ).toBe("onboarding");
  });
});
