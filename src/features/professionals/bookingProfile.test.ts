import type {
  AvailabilitySlotDto,
  ProviderServiceDto,
} from "@/src/lib/api/endpoints/booking";
import {
  backendErrorMessage,
  filterBookableServices,
  formatFirstFreeSlotLabel,
  pickFirstFreeSlot,
} from "./bookingProfile";

const service = (overrides: Partial<ProviderServiceDto> = {}): ProviderServiceDto => ({
  service_type_key: "in_person_visit",
  title: "نوبت ویزیت حضوری",
  duration_minutes: 30,
  buffer_after_minutes: null,
  price_amount_minor: 3500000,
  currency: null,
  hold_ttl_minutes: 15,
  modality: "in_person",
  ...overrides,
});

const slot = (overrides: Partial<AvailabilitySlotDto> = {}): AvailabilitySlotDto => ({
  slot_id: "slot-1",
  provider_user_id: "provider-1",
  starts_at: "2027-01-03T09:00:00.000+03:30",
  ends_at: "2027-01-03T09:30:00.000+03:30",
  status: "AVAILABLE",
  capacity_total: 1,
  capacity_reserved: 0,
  remaining_capacity: 1,
  provider_timezone: "Asia/Tehran",
  display_starts_at: "2027-01-03T09:00:00.000+03:30",
  display_ends_at: "2027-01-03T09:30:00.000+03:30",
  display_timezone: "Asia/Tehran",
  ...overrides,
});

const NOW = new Date("2027-01-01T00:00:00.000+03:30");

describe("B-01 booking profile helpers", () => {
  it("keeps only services the backend returned with a key and a title", () => {
    expect(
      filterBookableServices([
        service(),
        service({ service_type_key: " ", title: "بدون کلید" }),
        service({ service_type_key: "x", title: " " }),
        // @ts-expect-error runtime payloads are untrusted
        null,
      ]).map((s) => s.service_type_key),
    ).toEqual(["in_person_visit"]);
    expect(filterBookableServices(undefined)).toEqual([]);
    expect(filterBookableServices(null)).toEqual([]);
  });

  it("picks the earliest upcoming AVAILABLE slot with capacity", () => {
    const later = slot({ slot_id: "later", starts_at: "2027-01-05T10:00:00.000+03:30" });
    const full = slot({
      slot_id: "full",
      starts_at: "2027-01-02T09:00:00.000+03:30",
      remaining_capacity: 0,
    });
    const booked = slot({
      slot_id: "booked",
      starts_at: "2027-01-02T08:00:00.000+03:30",
      status: "HELD",
    });
    const past = slot({ slot_id: "past", starts_at: "2026-12-01T09:00:00.000+03:30" });
    const invalid = slot({ slot_id: "invalid", starts_at: "not-a-date" });
    const earliest = slot({ slot_id: "earliest" });

    expect(pickFirstFreeSlot([later, full, booked, past, invalid, earliest], NOW)?.slot_id).toBe(
      "earliest",
    );
    expect(pickFirstFreeSlot([full, booked, past], NOW)).toBeNull();
    expect(pickFirstFreeSlot([], NOW)).toBeNull();
    expect(pickFirstFreeSlot(undefined, NOW)).toBeNull();
  });

  it("formats the first free slot as a Jalali day with a Persian clock time", () => {
    const label = formatFirstFreeSlotLabel(slot());
    expect(label).toContain("، ساعت ۰۹:۰۰");
    expect(label).toMatch(/۱۴۰[۵-۹]/);
    expect(formatFirstFreeSlotLabel(null)).toBeNull();
    expect(formatFirstFreeSlotLabel(slot({ starts_at: "", display_starts_at: "" }))).toBeNull();
  });

  it("passes the real backend message through for SalamatError only", () => {
    const backendError = Object.assign(new Error("ظرفیت این متخصص تکمیل شده است"), {
      isSalamatError: true,
    });
    expect(backendErrorMessage(backendError, "پشتیبان")).toBe("ظرفیت این متخصص تکمیل شده است");
    expect(backendErrorMessage(new Error("Request failed with status code 500"), "پشتیبان")).toBe(
      "پشتیبان",
    );
    expect(backendErrorMessage(null, "پشتیبان")).toBe("پشتیبان");
  });
});
