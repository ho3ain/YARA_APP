import {
  dateFromDayKey,
  formatDateKeyInZone,
  formatLocalDateKey,
  todayKeyInZone,
} from "./localDate";

describe("calendar day keys", () => {
  it("keeps device-local calendar day keys rather than UTC dates", () => {
    // 2026-05-11 00:30 local in a +03:30 zone is 2026-05-10T21:00Z.
    const d = new Date(2026, 4, 11, 0, 30);
    expect(formatLocalDateKey(d)).toBe("2026-05-11");
  });

  it("round-trips a subject-timezone day key into a device-local midnight Date", () => {
    const date = dateFromDayKey("2026-05-11");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(4);
    expect(date.getDate()).toBe(11);
    expect(formatLocalDateKey(date)).toBe("2026-05-11");
  });

  it("computes today for the patient's timezone, not the device's", () => {
    // 2026-05-10 20:30 UTC = 2026-05-11 00:00 in Asia/Tehran.
    const instant = new Date("2026-05-10T20:30:00.000Z");
    expect(todayKeyInZone("Asia/Tehran", instant)).toBe("2026-05-11");
    expect(todayKeyInZone("UTC", instant)).toBe("2026-05-10");
    expect(formatDateKeyInZone(instant, "Asia/Tehran")).toBe("2026-05-11");
  });
});
