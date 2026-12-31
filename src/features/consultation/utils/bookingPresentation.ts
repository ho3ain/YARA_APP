import type {
  AvailabilitySlotDto,
  BookingDto,
} from "@/src/lib/api/endpoints/booking";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { formatPersianNumber, toPersianDigits } from "@/src/utils/digits";
import { findCapturedPayment } from "./bookingPayment";

export interface ServerPaymentDetails {
  intents?: Record<string, unknown>[] | null;
  refunds?: Record<string, unknown>[] | null;
}

export function getCapturedPayment(
  details: ServerPaymentDetails | null | undefined,
  booking?: { payer_user_id?: string | null } | null,
) {
  return findCapturedPayment(details, booking);
}

function text(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function finiteNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (value === undefined || value === null || value === "") continue;
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function isoTime(...values: unknown[]): string {
  return text(...values) || "";
}

function validDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function clock(date: Date): string {
  return `${toPersianDigits(String(date.getHours()).padStart(2, "0"))}:${toPersianDigits(
    String(date.getMinutes()).padStart(2, "0"),
  )}`;
}

/**
 * Presentation data for a server booking. Navigation params and generated IDs
 * are deliberately not inputs: unknown metadata stays unknown instead of being
 * replaced with demo values.
 */
export function getServerBookingPresentation(
  booking: BookingDto | null | undefined,
  payment: ServerPaymentDetails | null | undefined = null,
) {
  if (!booking) {
    return {
      bookingNumber: "—",
      doctorName: "—",
      doctorSpecialty: "—",
      doctorAvatarUrl: undefined as string | undefined,
      clinicName: "—",
      serviceTitle: "—",
      patientName: "—",
      patientRelationship: null as string | null,
      startsAt: "",
      endsAt: "",
      dateLabel: "—",
      timeLabel: "—",
      timeRangeLabel: "—",
      durationMinutes: null as number | null,
      locationAddress: "—",
      amountPaidTomans: null as number | null,
      formattedAmount: "—",
      paymentReference: "—",
      paymentMethod: "—",
      isOnline: false,
      subjectMode: null as string | null,
      capturedPayment: null as Record<string, unknown> | null,
    };
  }

  const row = booking as BookingDto & Record<string, any>;
  const slot: Partial<AvailabilitySlotDto> =
    row.slot && typeof row.slot === "object" ? row.slot : {};
  const snapshot = (booking.pricing_snapshot || {}) as Record<string, any>;
  const capturedPayment = getCapturedPayment(payment, booking);
  // A slot_id is an identity boundary. If its row no longer resolves, stale
  // pricing-snapshot timestamps must not turn a broken link into a current
  // appointment. Snapshot times remain a compatibility fallback only for
  // legacy bookings that never had a slot.
  const hasLinkedSlot = Boolean(text(row.slot_id));
  const startsAt = hasLinkedSlot
    ? isoTime(row.slot_starts_at, slot.starts_at, row.starts_at)
    : isoTime(
        row.slot_starts_at,
        slot.starts_at,
        row.starts_at,
        snapshot.starts_at,
        snapshot.slot_starts_at,
      );
  const endsAt = hasLinkedSlot
    ? isoTime(row.slot_ends_at, slot.ends_at, row.ends_at)
    : isoTime(
        row.slot_ends_at,
        slot.ends_at,
        row.ends_at,
        snapshot.ends_at,
        snapshot.slot_ends_at,
      );
  const start = validDate(startsAt);
  const end = validDate(endsAt);
  const timeLabel = start ? clock(start) : "—";
  const timeRangeLabel = start && end
    ? `${clock(start)} الی ${clock(end)}`
    : timeLabel;
  const derivedDuration = start && end
    ? Math.round((end.getTime() - start.getTime()) / 60000)
    : null;
  const durationMinutes = finiteNumber(
    row.duration_minutes,
    slot.duration_minutes,
    derivedDuration,
    hasLinkedSlot ? null : snapshot.duration_minutes,
  );
  // A pricing snapshot describes what is payable, not what was captured. Only
  // a captured server intent can produce a paid receipt amount; in particular,
  // an unpaid HELD booking must not display its snapshot total as money paid.
  const rawAmount = capturedPayment
    ? finiteNumber(capturedPayment.amount_minor)
    : null;
  const amountPaidTomans = rawAmount === null ? null : Math.floor(rawAmount / 10);
  const subjectMode = text(row.subject_mode);
  const newPatient = row.new_patient_details as Record<string, unknown> | null;
  const patientRelationship = text(
    subjectMode === "new" ? newPatient?.guardian_relationship : null,
    row.patient_relationship,
    subjectMode === "self" ? "بیمار اصلی" : subjectMode === "circle" ? "همراه درمان" : null,
  );
  const serviceKey = text(booking.service_type_key) || "";

  return {
    bookingNumber: text(booking.booking_number) || "—",
    doctorName: text(row.doctor_name) || "—",
    doctorSpecialty: text(row.doctor_specialty) || "—",
    doctorAvatarUrl: text(
      row.doctor_avatar_url,
      row.doctor?.avatar_url,
    ) || undefined,
    clinicName: text(row.clinic_name) || "—",
    serviceTitle: text(row.service_title) || "—",
    patientName: text(
      row.patient_name,
      newPatient?.full_name,
      row.subject_display_name,
    ) || "—",
    patientRelationship,
    startsAt,
    endsAt,
    dateLabel: start ? formatJalaliDayFa(startsAt) || "—" : "—",
    timeLabel,
    timeRangeLabel,
    durationMinutes,
    locationAddress: text(row.location_address) || "—",
    amountPaidTomans,
    formattedAmount: amountPaidTomans === null
      ? "—"
      : formatPersianNumber(amountPaidTomans),
    paymentReference: text(capturedPayment?.payment_reference) || "—",
    paymentMethod: text(capturedPayment?.gateway) || "—",
    isOnline: (() => {
      const modality = text(row.slot_modality, slot.modality)?.toLowerCase();
      if (modality) {
        return ["online", "video", "text", "phone"].some((value) =>
          modality.includes(value),
        );
      }
      // Do not turn an unresolved linked slot into an online room from the
      // booking's service key. Legacy rows without a slot may use that fallback.
      if (hasLinkedSlot) return false;
      return (
        serviceKey === "online_video_consultation" ||
        serviceKey === "text_consultation" ||
        serviceKey.includes("online")
      );
    })(),
    subjectMode,
    capturedPayment,
  };
}
