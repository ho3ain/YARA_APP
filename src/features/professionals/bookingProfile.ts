import type {
  AvailabilitySlotDto,
  ProviderServiceDto,
} from "@/src/lib/api/endpoints/booking";
import { describeApiError } from "@/src/lib/api/errorMessages";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";

/**
 * Display-only helpers for the restored (FEAT-003 B-01) booking entry points
 * on the public professional profile. Nothing here invents a service, price
 * or slot: inputs are the real `GET /booking/providers/{id}/services` and
 * `GET /booking/providers/{id}/availability` payloads.
 */

/** Keep only services the backend actually returned with a usable key+title. */
export function filterBookableServices(
  services: ProviderServiceDto[] | null | undefined,
): ProviderServiceDto[] {
  if (!Array.isArray(services)) return [];
  return services.filter(
    (service) =>
      typeof service?.service_type_key === "string" &&
      service.service_type_key.trim().length > 0 &&
      typeof service?.title === "string" &&
      service.title.trim().length > 0,
  );
}

function slotStartTime(slot: AvailabilitySlotDto): number | null {
  const raw = slot?.starts_at || slot?.display_starts_at || "";
  const time = new Date(raw).getTime();
  return Number.isFinite(time) ? time : null;
}

/**
 * Earliest upcoming slot a visitor could book: valid future start, status
 * AVAILABLE (when the backend sends a status), and remaining capacity
 * (when the backend sends one). Mirrors the availability filter used by
 * BookingScreen.
 */
export function pickFirstFreeSlot(
  slots: AvailabilitySlotDto[] | null | undefined,
  now: Date = new Date(),
): AvailabilitySlotDto | null {
  if (!Array.isArray(slots) || slots.length === 0) return null;
  const nowMs = now.getTime();
  const candidates = slots
    .map((slot) => ({ slot, time: slotStartTime(slot) }))
    .filter((entry): entry is { slot: AvailabilitySlotDto; time: number } => {
      if (entry.time === null || entry.time < nowMs) return false;
      const { slot } = entry;
      if (slot.status && slot.status !== "AVAILABLE") return false;
      if (
        slot.remaining_capacity !== undefined &&
        slot.remaining_capacity !== null &&
        slot.remaining_capacity <= 0
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.time - b.time);
  return candidates[0]?.slot ?? null;
}

function extractSlotClock(slot: AvailabilitySlotDto): string | null {
  const raw = String(slot?.display_starts_at || slot?.starts_at || "").trim();
  if (!raw) return null;
  const latin = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const match = latin.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

/** «۱۲ دی ۱۴۰۵، ساعت ۰۹:۰۰» from the slot the backend returned, or null. */
export function formatFirstFreeSlotLabel(
  slot: AvailabilitySlotDto | null | undefined,
): string | null {
  if (!slot) return null;
  const day = formatJalaliDayFa(slot.starts_at || slot.display_starts_at);
  const clock = extractSlotClock(slot);
  if (day && clock) return `${day}، ساعت ${toPersianDigits(clock)}`;
  if (clock) return `ساعت ${toPersianDigits(clock)}`;
  return day;
}

/**
 * Real backend message for SalamatError failures (the API client converts
 * the backend `{code,message}` body into one); anything else goes through
 * the shared describer so raw technical detail never reaches the UI.
 */
export function backendErrorMessage(error: unknown, fallback: string): string {
  const candidate = error as { isSalamatError?: unknown; message?: unknown } | null;
  if (
    candidate &&
    candidate.isSalamatError === true &&
    typeof candidate.message === "string" &&
    candidate.message.trim()
  ) {
    return candidate.message;
  }
  return describeApiError(error, fallback);
}
