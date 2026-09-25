/**
 * Celebration — the semantic completion layer (P5-32).
 *
 * One place decides what a completed health action FEELS like. Screens name
 * the moment (`celebrate("measurementSaved")`); this module owns the level
 * hierarchy and routes the tactile feedback through the P2 haptics layer —
 * never expo-haptics directly (guardrail: raw-haptics), never a new motion
 * system (visual celebration reuses the P1 SuccessState / P3 illustration
 * language).
 *
 * Hierarchy (P5 §5.2) — restrained by design, healthcare-appropriate:
 *   Level 0 — micro acknowledgement: frequent, low-stakes confirmations.
 *             Subtle selection haptic; visual = the state change itself.
 *   Level 1 — meaningful completion: a record was actually saved/committed.
 *             Strong-but-short success haptic; screens usually navigate to a
 *             SuccessState (which carries the accessible confirmation).
 *   Level 2 — milestone: reserved for legitimate progress milestones. There
 *             is deliberately NO product trigger today — YARA must not
 *             invent gamification (P5 §5.3). The mapping exists so that if
 *             the product ever adds a real milestone, every screen resolves
 *             it identically instead of ad-hoc.
 *
 * What this layer will NEVER do (P5 §5.3/§5.4): points, badges, coins,
 * confetti, streak theatrics. The only streak in the product is the real
 * backend adherence metric (already truthfully rendered on Today).
 *
 * Accessibility (P5 §5.7): celebration is never communicated by haptic or
 * motion alone — every Level-1 event in the app lands on a screen/state with
 * real text (SuccessState announces politely; see its liveRegion), so with
 * haptics off and reduce-motion on the meaning is fully preserved.
 */

import { haptics, type HapticEvent } from "@/src/lib/haptics";

export type CelebrationLevel = 0 | 1 | 2;

export type CelebrationEvent =
  /** L1 — a measurement reading was saved (entry flow commit). */
  | "measurementSaved"
  /** L1 — an activity record was saved. */
  | "activitySaved"
  /** L1 — a symptom record was saved. */
  | "symptomSaved"
  /** L1 — a medication plan wizard was submitted. */
  | "medicationPlanSubmitted"
  /** L1 — a simple reminder plan review was submitted. */
  | "reminderPlanSubmitted"
  /** L1 — a support ticket was submitted. */
  | "supportTicketSubmitted"
  /** L1 — a reminder occurrence was completed from Today (a dose taken). */
  | "occurrenceCompleted"
  /** L1 — the profile avatar (or profile fields) was saved server-side. */
  | "profileUpdated"
  /** L2 — reserved: no product trigger exists yet (P5 §5.3). */
  | "treatmentMilestone";

/** The semantic hierarchy, resolved in one table (P5 §5.2). */
const EVENT_LEVELS: Record<CelebrationEvent, CelebrationLevel> = {
  measurementSaved: 1,
  activitySaved: 1,
  symptomSaved: 1,
  medicationPlanSubmitted: 1,
  reminderPlanSubmitted: 1,
  supportTicketSubmitted: 1,
  occurrenceCompleted: 1,
  profileUpdated: 1,
  // Milestones stay silent until the product actually defines one — firing
  // them today would be gamification, not celebration.
  treatmentMilestone: 2,
};

/** Level → tactile channel on the P2 hierarchy (never a new intensity). */
const LEVEL_HAPTIC: Record<CelebrationLevel, HapticEvent> = {
  0: "selection",
  1: "success",
  2: "success",
};

/**
 * Fire the celebration for a real product moment. Fire-and-forget by the
 * same contract as haptics (P2 §57): it must never throw into a submit
 * handler. Returns the resolved level so a screen MAY visually differentiate
 * a milestone (Level 2) without re-deriving semantics.
 */
export function celebrate(event: CelebrationEvent): CelebrationLevel {
  const level = EVENT_LEVELS[event];
  try {
    haptics[LEVEL_HAPTIC[level]]();
  } catch {
    /* celebration must never surface an error (same as P2 §57) */
  }
  return level;
}
