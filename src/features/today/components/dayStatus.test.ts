import {
  DAY_STATUS_COPY_FA,
  resolveDayStatus,
} from "./dayStatus";

describe("resolveDayStatus (FEAT-002 T-11 / D-5)", () => {
  it("none_scheduled when nothing is scheduled", () => {
    expect(resolveDayStatus({ total: 0, completed: 0, missed: 0 })).toBe(
      "none_scheduled",
    );
    expect(DAY_STATUS_COPY_FA.none_scheduled).toBe(
      "امروز داروی برنامه‌ریزی‌شده‌ای ندارید.",
    );
  });

  it("all_done when every scheduled item is completed", () => {
    expect(resolveDayStatus({ total: 3, completed: 3, missed: 0 })).toBe(
      "all_done",
    );
    expect(DAY_STATUS_COPY_FA.all_done).toBe("همه داروهای امروز مصرف شد.");
  });

  it("partial when some (not all) are completed and none missed", () => {
    expect(resolveDayStatus({ total: 3, completed: 1, missed: 0 })).toBe(
      "partial",
    );
    expect(DAY_STATUS_COPY_FA.partial).toBe(
      "بخشی از داروهای امروز باقی مانده است.",
    );
  });

  it("missed outranks partial/all-done arithmetic", () => {
    expect(resolveDayStatus({ total: 3, completed: 1, missed: 1 })).toBe(
      "missed",
    );
    expect(resolveDayStatus({ total: 3, completed: 2, missed: 1 })).toBe(
      "missed",
    );
    expect(DAY_STATUS_COPY_FA.missed).toBe(
      "برخی موارد از دست رفته‌اند. در صورت نیاز با پزشک خود مشورت کنید.",
    );
  });

  it("pending when nothing is completed and nothing missed yet", () => {
    expect(resolveDayStatus({ total: 2, completed: 0, missed: 0 })).toBe(
      "pending",
    );
    expect(DAY_STATUS_COPY_FA.pending).toBe(
      "داروهای باقی‌مانده امروز را در زمان خود مصرف کنید.",
    );
  });
});
