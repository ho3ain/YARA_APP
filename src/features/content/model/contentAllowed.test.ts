import { isEitherInteractionAllowed, isInteractionAllowed } from "./contentAllowed";

describe("content interaction permission", () => {
  const allowed = [
    { kind: "OPEN" as const, enabled: true },
    { kind: "SAVE" as const, enabled: false },
    { kind: "UNSAVE" as const, enabled: true },
    { kind: "HELPFUL" as const, enabled: true },
  ];

  it("reads the server's own enabled flag", () => {
    expect(isInteractionAllowed(allowed, "OPEN")).toBe(true);
    expect(isInteractionAllowed(allowed, "SAVE")).toBe(false);
    expect(isInteractionAllowed(allowed, "UNSAVE")).toBe(true);
  });

  it("treats a kind the backend did not list as denied", () => {
    // The reader must never be shown a control whose route would answer 403 or 400,
    // and an absent entry is exactly that case.
    expect(isInteractionAllowed(allowed, "LESS_LIKE_THIS")).toBe(false);
  });

  it("treats a malformed list as denied rather than throwing", () => {
    expect(isInteractionAllowed(null, "OPEN")).toBe(false);
    expect(isInteractionAllowed(undefined, "OPEN")).toBe(false);
    expect(isInteractionAllowed([], "OPEN")).toBe(false);
  });

  it("enables a two-way control when either direction is available", () => {
    expect(isEitherInteractionAllowed(allowed, ["SAVE", "UNSAVE"])).toBe(true);
    expect(isEitherInteractionAllowed(allowed, ["JOURNEY_START"])).toBe(false);
  });
});
