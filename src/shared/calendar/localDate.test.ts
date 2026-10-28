import { formatLocalDateKey, localTodayKey } from "./localDate";

describe("local calendar date keys", () => {
  it("uses local date components instead of the UTC date", () => {
    // Constructed from local components, so this is 01:00 on Oct 28 in the
    // process timezone (previous UTC day under TZ=Asia/Tehran).
    const local = new Date(2026, 9, 28, 1, 0, 0, 0);

    expect(formatLocalDateKey(local)).toBe("2026-10-28");
    expect(localTodayKey(local)).toBe("2026-10-28");
  });
});
