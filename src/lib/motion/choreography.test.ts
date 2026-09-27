/**
 * P5-57/A — the choreography tokens + the token-bound stagger hook.
 * Consumers pick an index in reading order; reduced motion collapses all
 * delays to 0 (simultaneous entrance — meaning never rides the animation).
 */
let mockReduced = false;
jest.mock("./accessibility", () => ({
  useMotion: () => ({
    reduced: mockReduced,
    duration: (name: "fast" | "normal" | "slow") =>
      require("@/src/constants/motion").motion.duration[name],
  }),
}));

import { motion } from "@/src/constants/motion";

import { useStaggerDelay } from "./choreography";

describe("choreography tokens (P5-57)", () => {
  it("defines the stagger vocabulary", () => {
    expect(motion.choreography.staggerBase).toBe(60);
    expect(motion.choreography.staggerStep).toBe(70);
    expect(motion.choreography.staggerCap).toBe(240);
  });

  it("resolves reading-order delays from tokens (never raw numbers in features)", () => {
    mockReduced = false;
    expect(useStaggerDelay(0)).toBe(60);
    expect(useStaggerDelay(1)).toBe(130);
    expect(useStaggerDelay(2)).toBe(200);
  });

  it("caps the tail so long compositions never feel slow", () => {
    mockReduced = false;
    expect(useStaggerDelay(9)).toBe(240);
    expect(useStaggerDelay(-1)).toBe(60); // defensive: index floor 0
  });

  it("collapses to 0 under reduced motion — simultaneous entrance", () => {
    mockReduced = true;
    expect(useStaggerDelay(0)).toBe(0);
    expect(useStaggerDelay(3)).toBe(0);
  });
});
