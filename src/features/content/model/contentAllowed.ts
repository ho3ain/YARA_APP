import type { ContentInteractionKind } from "@/src/lib/api/endpoints/content";

/**
 * Whether the backend will accept an interaction from this reader, right now.
 *
 * `GET /content/articles/:id` returns `allowed_interactions` as `[{kind, enabled}]`,
 * computed server-side from the reader's own state (already saved, already hidden, article
 * unpublished, role). The app reads that list and enables or hides the control accordingly.
 *
 * This is the whole of the rule, and it is deliberately not a helper that *decides*
 * anything: an app that inferred «the reader can save this because they liked it» would be
 * making an authorisation decision on a device, and a device is the one place that decision
 * cannot be trusted. A missing entry means not allowed — the absence of permission is
 * permission denied, in a health product as much as anywhere else.
 */
export function isInteractionAllowed(
  allowed: { kind: ContentInteractionKind; enabled: boolean }[] | undefined | null,
  kind: ContentInteractionKind,
): boolean {
  if (!Array.isArray(allowed)) return false;
  return allowed.some((entry) => entry.kind === kind && entry.enabled === true);
}

/**
 * The same question for a control that has two directions (save / unsave), so a screen can
 * ask once whether the control exists at all rather than testing both branches by hand.
 */
export function isEitherInteractionAllowed(
  allowed: { kind: ContentInteractionKind; enabled: boolean }[] | undefined | null,
  kinds: ContentInteractionKind[],
): boolean {
  return kinds.some((kind) => isInteractionAllowed(allowed, kind));
}
