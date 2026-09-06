import type { ContentResolvedSlot } from "@/src/lib/api/endpoints/content";

/**
 * Where a slot can actually take the reader.
 *
 * A slot is not a button: it is an instruction the backend has already checked
 * (eligibility, stock, display condition, fallback). The app's job is to turn that
 * instruction into a real screen of this app — or to admit it has no screen for it.
 *
 * So every branch here names a route that exists in the live navigator tree, with
 * params that route really accepts. Anything else would be a dead end, and a dead
 * «انجام» button on a health article is worse than no button: the reader did the
 * thing they were asked to do and nothing happened.
 */
export type ContentSlotIntent =
  | { type: "open-article"; articleId: string }
  | { type: "open-journey"; journeyId: string }
  | { type: "open-medication-catalog" }
  | { type: "start-reminder-flow" }
  | { type: "add-measurement" }
  | { type: "open-treatment-plan" }
  | { type: "open-profile" }
  | { type: "inline-only" }
  | { type: "unreachable"; reason: UnreachableReason };

export type UnreachableReason = "unknown-kind" | "missing-target" | "code-not-supported";

/**
 * Action codes the app knows how to carry out. The backend stores `code` as free
 * text on its own action catalogue, so the set is what *this build* supports; a
 * code outside it renders the slot as information with no CTA rather than guessing
 * that some other screen means the same thing.
 */
const ACTION_CODE_INTENTS: Record<string, ContentSlotIntent> = {
  "create-reminder": { type: "start-reminder-flow" },
  "add-medication-reminder": { type: "start-reminder-flow" },
  "record-measurement": { type: "add-measurement" },
  "complete-profile": { type: "open-profile" },
  "review-treatment-plan": { type: "open-treatment-plan" },
  "start-journey": { type: "open-journey", journeyId: "" },
};

const SLOT_KINDS: readonly ContentResolvedSlot["kind"][] = [
  "PRODUCT",
  "ACTION",
  "JOURNEY",
  "TREATMENT",
  "REMINDER",
  "HEALTH_RECORD",
  "PROFILE",
  "CUSTOM_CONTENT",
  "NONE",
];

export function isKnownSlotKind(kind: string): kind is ContentResolvedSlot["kind"] {
  return (SLOT_KINDS as readonly string[]).includes(kind);
}

function targetId(target: Record<string, unknown> | null, key: string): string | null {
  const value = target?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * What this slot asks the app to do. Pure and synchronous on purpose: the feed and
 * the article screen resolve hundreds of these while rendering, and an unknown slot
 * must degrade in the same way in both places.
 */
export function resolveSlotIntent(slot: ContentResolvedSlot): ContentSlotIntent {
  if (!isKnownSlotKind(slot.kind)) {
    return { type: "unreachable", reason: "unknown-kind" };
  }

  switch (slot.kind) {
    case "PRODUCT": {
      // The catalogue knows the medication; whether this reader can obtain it is a
      // decision the backend already made (`eligible`), so the app only opens the
      // flow that adds it to a plan. There is no cart, no price, no purchase here —
      // the product model in this system is a medication catalogue, not a shop.
      return targetId(slot.target, "medication_id")
        ? { type: "open-medication-catalog" }
        : { type: "unreachable", reason: "missing-target" };
    }

    case "JOURNEY": {
      const journeyId = targetId(slot.target, "journey_id");
      return journeyId ? { type: "open-journey", journeyId } : { type: "unreachable", reason: "missing-target" };
    }

    case "REMINDER":
      return { type: "start-reminder-flow" };

    case "HEALTH_RECORD":
      // The measurement flow starts from the reader's own definitions, so a slot
      // without one still has a real destination.
      return { type: "add-measurement" };

    case "TREATMENT":
      return { type: "open-treatment-plan" };

    case "PROFILE":
      return { type: "open-profile" };

    case "CUSTOM_CONTENT":
      // Editorial text with nothing to open: the card is the whole of it.
      return { type: "inline-only" };

    case "NONE":
      return { type: "unreachable", reason: "unknown-kind" };

    case "ACTION": {
      const code = slot.code;
      if (typeof code !== "string" || code.length === 0) {
        return { type: "unreachable", reason: "code-not-supported" };
      }
      const intent = ACTION_CODE_INTENTS[code];
      if (!intent) return { type: "unreachable", reason: "code-not-supported" };
      if (intent.type === "open-journey") {
        const journeyId = targetId(slot.target, "journey_id");
        return journeyId ? { type: "open-journey", journeyId } : { type: "unreachable", reason: "missing-target" };
      }
      return intent;
    }
  }
}

/** Whether the slot deserves a call to action at all. */
export function slotHasAction(intent: ContentSlotIntent): boolean {
  return intent.type !== "unreachable" && intent.type !== "inline-only";
}

/**
 * Where an intent leads, named symbolically.
 *
 * The model does not produce route strings: a mapping from a health intent to a navigation
 * call belongs in the one place that owns the navigator (`useContentSlotNavigation`), while
 * *which* destination an intent has is a decision the slot itself carries — and that is what
 * the unit tests pin down without a navigation tree mounted.
 */
export type ContentSlotDestination =
  | { target: "content-article"; articleId: string }
  | { target: "content-journey"; journeyId: string }
  | { target: "treatment-medication-catalog" }
  | { target: "treatment-reminder-flow" }
  | { target: "treatment-measurement-flow" }
  | { target: "treatment-home" }
  | { target: "profile-home" };

export function slotDestination(intent: ContentSlotIntent): ContentSlotDestination | null {
  switch (intent.type) {
    case "open-article":
      return { target: "content-article", articleId: intent.articleId };
    case "open-journey":
      return { target: "content-journey", journeyId: intent.journeyId };
    case "open-medication-catalog":
      return { target: "treatment-medication-catalog" };
    case "start-reminder-flow":
      return { target: "treatment-reminder-flow" };
    case "add-measurement":
      return { target: "treatment-measurement-flow" };
    case "open-treatment-plan":
      return { target: "treatment-home" };
    case "open-profile":
      return { target: "profile-home" };
    case "inline-only":
    case "unreachable":
      return null;
  }
}

/**
 * What a slot's CTA is allowed to say when it falls back. The text is the backend's reason,
 * translated; it never adds a promise the slot did not make.
 */
export function slotFallbackLabel(slot: ContentResolvedSlot): string | null {
  if (!slot.fallback_used) return null;
  switch (slot.fallback_reason) {
    case "PRODUCT_UNAVAILABLE":
      return "این دارو در حال حاضر قابل تهیه نیست، بنابراین مرحلهٔ جایگزین را نشان می‌دهیم.";
    case "DISPLAY_CONDITION":
      return "این مرحله برای شما در این زمان فعال نیست.";
    case "ACTION_DISABLED":
      return "این اقدام غیرفعال شده است.";
    default:
      return null;
  }
}
