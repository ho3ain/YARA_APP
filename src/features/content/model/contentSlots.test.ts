import type { ContentResolvedSlot } from "@/src/lib/api/endpoints/content";
import {
  isKnownSlotKind,
  resolveSlotIntent,
  slotDestination,
  slotFallbackLabel,
  slotHasAction,
} from "./contentSlots";

/** A slot as the resolved feed payload carries it; `overrides` keeps each test about one field. */
function slot(overrides: Partial<ContentResolvedSlot> = {}): ContentResolvedSlot {
  return {
    slot_id: "slot-1",
    position: "END",
    kind: "PRODUCT",
    code: null,
    title: "Add this medication to your plan",
    description: null,
    target: null,
    fallback_used: false,
    fallback_reason: null,
    ...overrides,
  } as ContentResolvedSlot;
}

describe("slot selection", () => {
  it("routes a product slot only when the backend marked it eligible and named a medication", () => {
    expect(
      resolveSlotIntent(slot({ target: { medication_id: "m-1", eligible: true } })),
    ).toEqual({ type: "open-medication-catalog" });

    // No `medication_id` in the target means the app has nothing to open: no CTA at all,
    // rather than a button that navigates to an unspecified medication.
    expect(resolveSlotIntent(slot({ target: { eligible: true } }))).toEqual({
      type: "unreachable",
      reason: "missing-target",
    });
    expect(resolveSlotIntent(slot({ target: null }))).toEqual({
      type: "unreachable",
      reason: "missing-target",
    });
  });

  it("routes a journey slot through the journey id in its target", () => {
    expect(resolveSlotIntent(slot({ kind: "JOURNEY", target: { journey_id: "j-9" } }))).toEqual({
      type: "open-journey",
      journeyId: "j-9",
    });
    expect(resolveSlotIntent(slot({ kind: "JOURNEY", target: {} }))).toEqual({
      type: "unreachable",
      reason: "missing-target",
    });
  });

  it("maps the reminder, measurement, treatment and profile slots to the flows that exist", () => {
    expect(resolveSlotIntent(slot({ kind: "REMINDER", target: {} }))).toEqual({ type: "start-reminder-flow" });
    expect(resolveSlotIntent(slot({ kind: "HEALTH_RECORD", target: {} }))).toEqual({ type: "add-measurement" });
    expect(resolveSlotIntent(slot({ kind: "TREATMENT", target: {} }))).toEqual({ type: "open-treatment-plan" });
    expect(resolveSlotIntent(slot({ kind: "PROFILE", target: {} }))).toEqual({ type: "open-profile" });
  });

  it("renders custom content as text with nothing to tap", () => {
    const intent = resolveSlotIntent(slot({ kind: "CUSTOM_CONTENT", target: { title: "متن" } }));
    expect(intent).toEqual({ type: "inline-only" });
    expect(slotHasAction(intent)).toBe(false);
    expect(slotDestination(intent)).toBeNull();
  });

  it("never renders a NONE slot as an action", () => {
    expect(resolveSlotIntent(slot({ kind: "NONE", target: {} }))).toEqual({
      type: "unreachable",
      reason: "unknown-kind",
    });
  });

  it("skips a slot kind this build does not know, without throwing", () => {
    // A newer backend may add a kind. The reader keeps the article; the console gets one line.
    // Cast because the point of the test is a kind this build's union does not contain yet.
    const unknown = { ...slot(), kind: "INSURANCE_CLAIM" } as unknown as ContentResolvedSlot;
    expect(isKnownSlotKind(unknown.kind)).toBe(false);
    expect(resolveSlotIntent(unknown)).toEqual({ type: "unreachable", reason: "unknown-kind" });
  });

  it("carries an ACTION slot on its code, and refuses an action it cannot perform", () => {
    expect(resolveSlotIntent(slot({ kind: "ACTION", code: "create-reminder", target: {} }))).toEqual({
      type: "start-reminder-flow",
    });
    expect(resolveSlotIntent(slot({ kind: "ACTION", code: "unknown-action", target: {} }))).toEqual({
      type: "unreachable",
      reason: "code-not-supported",
    });
    // `kind` alone cannot route an action; without a code there is nothing to route on.
    expect(resolveSlotIntent(slot({ kind: "ACTION", code: null, target: {} }))).toEqual({
      type: "unreachable",
      reason: "code-not-supported",
    });
  });

  it("resolves a journey action only when its target carries the journey", () => {
    expect(resolveSlotIntent(slot({ kind: "ACTION", code: "start-journey", target: { journey_id: "j-1" } }))).toEqual({
      type: "open-journey",
      journeyId: "j-1",
    });
    expect(resolveSlotIntent(slot({ kind: "ACTION", code: "start-journey", target: {} }))).toEqual({
      type: "unreachable",
      reason: "missing-target",
    });
  });
});

describe("slot destinations", () => {
  it("names the content flow for content intents", () => {
    expect(slotDestination({ type: "open-article", articleId: "a-1" })).toEqual({
      target: "content-article",
      articleId: "a-1",
    });
    expect(slotDestination({ type: "open-journey", journeyId: "j-1" })).toEqual({
      target: "content-journey",
      journeyId: "j-1",
    });
  });

  it("names the real treatment-flow screens for the treatment-side intents", () => {
    expect(slotDestination({ type: "open-medication-catalog" })).toEqual({
      target: "treatment-medication-catalog",
    });
    expect(slotDestination({ type: "start-reminder-flow" })).toEqual({ target: "treatment-reminder-flow" });
    expect(slotDestination({ type: "add-measurement" })).toEqual({ target: "treatment-measurement-flow" });
    expect(slotDestination({ type: "open-treatment-plan" })).toEqual({ target: "treatment-home" });
    expect(slotDestination({ type: "open-profile" })).toEqual({ target: "profile-home" });
  });

  it("has no destination for an unreachable or text-only slot", () => {
    expect(slotDestination({ type: "unreachable", reason: "missing-target" })).toBeNull();
    expect(slotDestination({ type: "inline-only" })).toBeNull();
    expect(slotHasAction({ type: "inline-only" })).toBe(false);
  });
});

describe("the backend's fallback, said plainly", () => {
  it("only speaks when the slot was actually substituted", () => {
    expect(slotFallbackLabel(slot({ fallback_used: false, fallback_reason: "PRODUCT_UNAVAILABLE" }))).toBeNull();
  });

  it("explains the reasons the backend emits", () => {
    expect(slotFallbackLabel(slot({ fallback_used: true, fallback_reason: "PRODUCT_UNAVAILABLE" }))).toContain(
      "قابل تهیه نیست",
    );
    expect(slotFallbackLabel(slot({ fallback_used: true, fallback_reason: "DISPLAY_CONDITION" }))).toContain(
      "فعال نیست",
    );
    expect(slotFallbackLabel(slot({ fallback_used: true, fallback_reason: "ACTION_DISABLED" }))).toContain("غیرفعال");
    // An unrecognised reason is left unexplained rather than made up.
    const futureReason = { ...slot(), fallback_used: true, fallback_reason: "FUTURE_REASON" } as unknown as ContentResolvedSlot;
    expect(slotFallbackLabel(futureReason)).toBeNull();
  });
});
