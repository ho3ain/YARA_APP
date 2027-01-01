import type { BookingDto } from "@/src/lib/api/endpoints/booking";
import type { ReminderPerformance } from "@/src/lib/api/endpoints/reminder";
import {
  appointmentDayKeys,
  runoutDayKeyFor,
  successfulDayKeys,
} from "./todayCalendarData";

function perf(
  overrides: Partial<ReminderPerformance>,
): ReminderPerformance {
  return {
    date: "2026-01-10",
    total: 2,
    completed: 2,
    skipped: 0,
    missed: 0,
    pending: 0,
    completionRate: 100,
    ...overrides,
  };
}

describe("successfulDayKeys (T-12 streak markers, backend rule D-1)", () => {
  it("marks a fully completed day", () => {
    expect(successfulDayKeys([perf({ date: "2026-01-10" })])).toEqual(
      new Set(["2026-01-10"]),
    );
  });

  it("a skipped task breaks the day", () => {
    expect(
      successfulDayKeys([perf({ skipped: 1, completed: 1 })]),
    ).toEqual(new Set());
  });

  it("a missed task breaks the day", () => {
    expect(
      successfulDayKeys([perf({ missed: 1, completed: 1 })]),
    ).toEqual(new Set());
  });

  it("a zero-task day is not a success", () => {
    expect(
      successfulDayKeys([perf({ total: 0, completed: 0 })]),
    ).toEqual(new Set());
  });

  it("a day with completions and only pending left still counts (backend DTO rule)", () => {
    // DTO: successful = total>0, completed>0, missed=0, skipped=0 — pending
    // alone does not break the day.
    expect(
      successfulDayKeys([perf({ completed: 1, pending: 1 })]),
    ).toEqual(new Set(["2026-01-10"]));
  });
});

describe("appointmentDayKeys", () => {
  const booking = (overrides: Partial<BookingDto>): BookingDto =>
    ({
      booking_id: "b1",
      booking_number: "1",
      patient_user_id: "p1",
      provider_user_id: "d1",
      service_type_key: "visit",
      slot_id: null,
      care_request_id: null,
      care_assignment_id: null,
      service_case_id: null,
      status: "CONFIRMED",
      pricing_snapshot: null,
      hold_expires_at: null,
      confirmed_at: null,
      created_at: "2026-01-01T00:00:00.000Z",
      version: 1,
      starts_at: "2026-01-15T09:00:00",
      ...overrides,
    }) as BookingDto;

  it("collects the local day of confirmed bookings", () => {
    const keys = appointmentDayKeys([booking({})]);
    expect(keys.has("2026-01-15")).toBe(true);
  });

  it("skips cancelled bookings", () => {
    const keys = appointmentDayKeys([
      booking({ status: "CANCELLED" as BookingDto["status"] }),
    ]);
    expect(keys.size).toBe(0);
  });
});

describe("runoutDayKeyFor", () => {
  const from = new Date(2026, 0, 10);

  it("10 remaining at 2/day runs out 5 days later", () => {
    expect(runoutDayKeyFor(10, 2, from)).toBe("2026-01-15");
  });

  it("zero remaining runs out today", () => {
    expect(runoutDayKeyFor(0, 1, from)).toBe("2026-01-10");
  });

  it("a zero dose frequency never divides by zero", () => {
    expect(runoutDayKeyFor(3, 0, from)).toBe("2026-01-13");
  });
});
