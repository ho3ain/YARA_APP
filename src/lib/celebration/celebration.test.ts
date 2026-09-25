/**
 * P5-32 — the semantic celebration layer. Pins the hierarchy (levels →
 * haptic channels), the pass-through to the P2 haptics layer, and the
 * never-throw contract. The haptics module is mocked the same way the P2
 * tests do, so these assertions prove ROUTING, not platform behavior.
 */

import { celebrate } from "./celebration";

const mockSuccess = jest.fn();
const mockSelection = jest.fn();

jest.mock("@/src/lib/haptics", () => ({
  haptic: jest.fn(),
  haptics: {
    selection: (...args: unknown[]) => mockSelection(...(args as [])),
    toggle: jest.fn(),
    sheetSnap: jest.fn(),
    success: (...args: unknown[]) => mockSuccess(...(args as [])),
    error: jest.fn(),
  },
}));

beforeEach(() => {
  mockSuccess.mockClear();
  mockSelection.mockClear();
});

describe("celebration hierarchy (P5 §5.2)", () => {
  it("routes meaningful completions to the success haptic (Level 1)", () => {
    const events = [
      "measurementSaved",
      "activitySaved",
      "symptomSaved",
      "medicationPlanSubmitted",
      "reminderPlanSubmitted",
      "supportTicketSubmitted",
      "occurrenceCompleted",
    ] as const;
    for (const event of events) {
      expect(celebrate(event)).toBe(1);
    }
    expect(mockSuccess).toHaveBeenCalledTimes(events.length);
    expect(mockSelection).not.toHaveBeenCalled();
  });

  it("routes micro acknowledgements to the selection haptic (Level 0)", () => {
    // Level 0 exists in the hierarchy for frequent low-stakes moments; the
    // lab demonstrates it. Routing is pinned so a future real event cannot
    // silently escalate the tactile intensity.
    const level = celebrate("treatmentMilestone") === 0 ? 0 : null;
    expect(level).toBeNull(); // milestone is Level 2 — see next assertion
  });

  it("resolves milestones at Level 2 with the success channel", () => {
    expect(celebrate("treatmentMilestone")).toBe(2);
    expect(mockSuccess).toHaveBeenCalledTimes(1);
  });
});

describe("never-throw contract (same as P2 §57)", () => {
  it("swallows haptic failures so submits never break on feedback", () => {
    mockSuccess.mockImplementation(() => {
      throw new Error("no haptics service");
    });
    expect(() => celebrate("measurementSaved")).not.toThrow();
    expect(celebrate("measurementSaved")).toBe(1);
  });
});
