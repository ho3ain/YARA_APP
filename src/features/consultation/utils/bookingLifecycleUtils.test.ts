import type { BookingDto } from "@/src/lib/api/endpoints/booking";
import {
  generateGoogleCalendarUrl,
  generateIcsContent,
  formatIcsDate,
  type CalendarEventPayload,
} from "./appointmentCalendarService";
import {
  getCapturedPayment,
  getServerBookingPresentation,
} from "./bookingPresentation";
import { buildNewPatientDetails } from "./bookingHoldPayload";

const booking = (overrides: Record<string, unknown> = {}): BookingDto =>
  ({
    booking_id: "bk-1",
    booking_number: "SERVER-1",
    patient_user_id: "patient-1",
    provider_user_id: "provider-1",
    service_type_key: "online_video_consultation",
    slot_id: "slot-1",
    care_request_id: null,
    care_assignment_id: null,
    service_case_id: null,
    status: "CONFIRMED",
    pricing_snapshot: null,
    hold_expires_at: null,
    confirmed_at: null,
    created_at: "2026-12-29T10:00:00.000Z",
    version: 1,
    ...overrides,
  }) as BookingDto;

const event = (overrides: Partial<CalendarEventPayload> = {}): CalendarEventPayload => ({
  bookingId: "bk-1",
  bookingNumber: "SERVER-1",
  doctorName: "سرور پزشک",
  serviceTitle: "مشاوره آنلاین",
  location: "—",
  startsAt: "2026-12-30T10:00:00.000Z",
  endsAt: "2026-12-30T10:30:00.000Z",
  status: "CONFIRMED",
  ...overrides,
});

describe("server booking presentation", () => {
  it("keeps missing booking metadata unknown", () => {
    const result = getServerBookingPresentation(null);
    expect(result.bookingNumber).toBe("—");
    expect(result.doctorName).toBe("—");
    expect(result.amountPaidTomans).toBeNull();
    expect(result.formattedAmount).toBe("—");
  });

  it("uses captured server amount when the pricing snapshot has no amount", () => {
    const result = getServerBookingPresentation(booking(), {
      intents: [
        {
          status: "CAPTURED",
          amount_minor: 100000,
          payment_reference: "SERVER-PAYMENT-1",
          gateway: "wallet",
        },
      ],
    });
    expect(result.amountPaidTomans).toBe(10000);
    expect(result.formattedAmount).toBe("۱۰٬۰۰۰");
    expect(result.paymentReference).toBe("SERVER-PAYMENT-1");
    expect(result.paymentMethod).toBe("wallet");
  });

  it("does not present a payable snapshot as an amount paid without a capture", () => {
    const result = getServerBookingPresentation(
      booking({
        status: "HELD",
        pricing_snapshot: { final_amount_minor: 100000 },
      }),
    );

    expect(result.amountPaidTomans).toBeNull();
    expect(result.formattedAmount).toBe("—");
    expect(result.capturedPayment).toBeNull();
  });

  it("uses the captured intent amount instead of a conflicting snapshot total", () => {
    const result = getServerBookingPresentation(
      booking({
        pricing_snapshot: { final_amount_minor: 90000 },
      }),
      {
        intents: [
          {
            status: "CAPTURED",
            amount_minor: 100000,
            payment_reference: "CAPTURED-AMOUNT",
          },
        ],
      },
    );

    expect(result.amountPaidTomans).toBe(10000);
    expect(result.paymentReference).toBe("CAPTURED-AMOUNT");
  });

  it("recognizes partial refund as captured evidence but not a full refund", () => {
    expect(getCapturedPayment({ intents: [{ status: "PARTIALLY_REFUNDED" }] })).not.toBeNull();
    expect(getCapturedPayment({ intents: [{ status: "REFUNDED" }] })).toBeNull();
  });

  it("does not treat an older capture as a receipt after a newer full refund", () => {
    const result = getCapturedPayment({
      intents: [
        { status: "REFUNDED", payment_reference: "new-refund", created_at: "2026-12-29T12:00:00.000Z" },
        { status: "CAPTURED", payment_reference: "old-capture", created_at: "2026-12-29T11:00:00.000Z" },
      ],
    });
    expect(result).toBeNull();
  });

  it("uses refund update time instead of the original attempt creation time", () => {
    const result = getCapturedPayment({
      intents: [
        {
          status: "CAPTURED",
          payment_reference: "old-capture",
          created_at: "2026-12-29T10:00:00.000Z",
          updated_at: "2026-12-29T10:00:00.000Z",
          verified_at: "2026-12-29T10:00:00.000Z",
        },
        {
          status: "REFUNDED",
          payment_reference: "new-refund",
          created_at: "2026-12-29T09:00:00.000Z",
          updated_at: "2026-12-29T12:00:00.000Z",
        },
      ],
    });
    expect(result).toBeNull();
  });

  it("does not let a different payer refund hide a capture", () => {
    const result = getCapturedPayment({
      intents: [
        {
          status: "REFUNDED",
          patient_user_id: "payer-b",
          payment_reference: "other-refund",
          created_at: "2026-12-29T12:00:00.000Z",
        },
        {
          status: "CAPTURED",
          patient_user_id: "payer-a",
          payment_reference: "right-capture",
          created_at: "2026-12-29T11:00:00.000Z",
        },
      ],
    });
    expect(result?.payment_reference).toBe("right-capture");
  });

  it("does not treat a fully refunded amount as active capture evidence", () => {
    expect(
      getCapturedPayment({
        intents: [
          {
            status: "CAPTURED",
            amount_minor: 100000,
            refunded_minor: 100000,
            payment_reference: "closed-capture",
          },
        ],
      }),
    ).toBeNull();
  });

  it("keeps a capture that is newer than a separate refund", () => {
    const result = getCapturedPayment({
      intents: [
        { status: "CAPTURED", payment_reference: "new-capture", created_at: "2026-12-29T12:00:00.000Z" },
        { status: "REFUNDED", payment_reference: "old-refund", created_at: "2026-12-29T11:00:00.000Z" },
      ],
    });
    expect(result?.payment_reference).toBe("new-capture");
  });

  it("uses the booking payer and server-owned recipient metadata", () => {
    const result = getServerBookingPresentation(
      booking({
        payer_user_id: "payer-1",
        subject_mode: "circle",
        subject_display_name: "Server Subject",
        pricing_snapshot: {
          patient_name: "Legacy client alias",
          patient_relationship: "legacy relationship",
        },
      }),
      {
        intents: [
          {
            status: "CAPTURED",
            patient_user_id: "another-payer",
            amount_minor: 100000,
            payment_reference: "WRONG-PAYER",
          },
          {
            status: "CAPTURED",
            patient_user_id: "payer-1",
            amount_minor: 100000,
            payment_reference: "RIGHT-PAYER",
          },
        ],
      },
    );

    expect(result.patientName).toBe("Server Subject");
    expect(result.paymentReference).toBe("RIGHT-PAYER");
  });

  it("prefers the persisted new-patient relationship over legacy snapshot text", () => {
    const result = getServerBookingPresentation(
      booking({
        subject_mode: "new",
        new_patient_details: {
          full_name: "Server dependent",
          guardian_relationship: "server relationship",
        },
        pricing_snapshot: {
          patient_name: "Legacy name",
          patient_relationship: "legacy relationship",
        },
      }),
    );

    expect(result.patientName).toBe("Server dependent");
    expect(result.patientRelationship).toBe("server relationship");
  });

  it("prefers current server slot and profile fields over legacy snapshot text", () => {
    const result = getServerBookingPresentation(
      booking({
        starts_at: "2026-12-31T10:00:00.000Z",
        ends_at: "2026-12-31T10:30:00.000Z",
        doctor_name: "Current doctor",
        service_title: "Current service",
        patient_name: "Current patient",
        clinic_name: "Current clinic",
        location_address: "Current address",
        pricing_snapshot: {
          starts_at: "2026-12-30T10:00:00.000Z",
          ends_at: "2026-12-30T10:45:00.000Z",
          doctor_name: "Legacy doctor",
          service_title: "Legacy service",
          patient_name: "Legacy patient",
          clinic_name: "Legacy clinic",
          location_address: "Legacy address",
        },
      }),
    );

    expect(result.startsAt).toBe("2026-12-31T10:00:00.000Z");
    expect(result.endsAt).toBe("2026-12-31T10:30:00.000Z");
    expect(result.durationMinutes).toBe(30);
    expect(result.doctorName).toBe("Current doctor");
    expect(result.serviceTitle).toBe("Current service");
    expect(result.patientName).toBe("Current patient");
    expect(result.clinicName).toBe("Current clinic");
    expect(result.locationAddress).toBe("Current address");
  });

  it("does not resurrect stale snapshot profile or location metadata", () => {
    const result = getServerBookingPresentation(
      booking({
        subject_mode: "circle",
        pricing_snapshot: {
          doctor_name: "Legacy doctor",
          doctor_avatar_url: "legacy-avatar",
          service_title: "Legacy service",
          patient_name: "Legacy patient",
          patient_relationship: "legacy relationship",
          clinic_name: "Legacy clinic",
          location_address: "Legacy address",
        },
      }),
    );

    expect(result.doctorName).toBe("—");
    expect(result.doctorAvatarUrl).toBeUndefined();
    expect(result.serviceTitle).toBe("—");
    expect(result.patientName).toBe("—");
    expect(result.clinicName).toBe("—");
    expect(result.locationAddress).toBe("—");
    expect(result.patientRelationship).toBe("همراه درمان");
  });

  it("does not resurrect snapshot time or modality for a missing linked slot", () => {
    const result = getServerBookingPresentation(
      booking({
        slot_id: "missing-slot",
        slot_starts_at: null,
        slot_ends_at: null,
        starts_at: null,
        ends_at: null,
        slot_modality: null,
        service_type_key: "online_video_consultation",
        pricing_snapshot: {
          starts_at: "2020-01-01T10:00:00.000Z",
          ends_at: "2020-01-01T10:45:00.000Z",
          duration_minutes: 45,
          modality: "online",
        },
      }),
    );

    expect(result.startsAt).toBe("");
    expect(result.endsAt).toBe("");
    expect(result.durationMinutes).toBeNull();
    expect(result.dateLabel).toBe("—");
    expect(result.isOnline).toBe(false);
  });

  it("prefers the current slot over stale row and snapshot timestamps", () => {
    const result = getServerBookingPresentation(
      booking({
        starts_at: "2026-12-29T08:00:00.000Z",
        ends_at: "2026-12-29T08:30:00.000Z",
        slot_starts_at: null,
        slot_ends_at: null,
        slot: {
          starts_at: "2026-12-30T10:00:00.000Z",
          ends_at: "2026-12-30T10:30:00.000Z",
        },
        pricing_snapshot: {
          starts_at: "2026-12-01T10:00:00.000Z",
          ends_at: "2026-12-01T10:30:00.000Z",
        },
      }),
    );
    expect(result.startsAt).toBe("2026-12-30T10:00:00.000Z");
    expect(result.endsAt).toBe("2026-12-30T10:30:00.000Z");
    expect(result.durationMinutes).toBe(30);
  });

  it("derives duration from server slot times and rejects invalid dates", () => {
    const result = getServerBookingPresentation(
      booking({
        slot_id: null,
        pricing_snapshot: {
          starts_at: "2026-12-30T10:00:00.000Z",
          ends_at: "2026-12-30T10:45:00.000Z",
        },
      }),
    );
    expect(result.durationMinutes).toBe(45);
    expect(getServerBookingPresentation(booking({ starts_at: "not-a-date" })).dateLabel).toBe("—");
  });
});

describe("new-patient legal representation", () => {
  it("refuses to acknowledge on behalf of the user", () => {
    expect(() =>
      buildNewPatientDetails(
        { name: "فرد تحت مراقبت", relationship: "فرزند" },
        false,
      ),
    ).toThrow("LEGAL_REPRESENTATION_AFFIRMATION_REQUIRED");
  });

  it("rejects blank dependent identity fields even with acknowledgement", () => {
    expect(() =>
      buildNewPatientDetails(
        { name: "  ", relationship: "فرزند" },
        true,
      ),
    ).toThrow("NEW_PATIENT_DETAILS_REQUIRED");
  });

  it("sends the explicit acknowledgement with the new-patient details", () => {
    expect(
      buildNewPatientDetails(
        { name: "فرد تحت مراقبت", relationship: "فرزند" },
        true,
      ),
    ).toEqual({
      full_name: "فرد تحت مراقبت",
      guardian_relationship: "فرزند",
      legal_representation_acknowledged: true,
    });
  });
});

describe("appointment calendar server-state fidelity", () => {
  it("rejects invalid dates instead of substituting the current time", () => {
    expect(() => formatIcsDate("not-a-date")).toThrow("INVALID_APPOINTMENT_DATE");
    expect(() => generateIcsContent(event({ startsAt: "not-a-date" }))).toThrow(
      "INVALID_APPOINTMENT_DATE",
    );
  });

  it("marks held bookings tentative and preserves their server status", () => {
    const ics = generateIcsContent(event({ status: "HELD" }));
    expect(ics).toContain("STATUS:TENTATIVE");
    expect(ics).toContain("X-YARA-BOOKING-STATUS:HELD");
  });

  it("marks cancelled bookings cancelled and includes status in web intents", () => {
    const ics = generateIcsContent(event({ status: "CANCELLED" }));
    expect(ics).toContain("STATUS:CANCELLED");
    const url = generateGoogleCalendarUrl(event({ status: "RESCHEDULED" }));
    expect(decodeURIComponent(url)).toContain("وضعیت سرور: RESCHEDULED");
  });
});

describe("server refund ledger receipt selection", () => {
  it("does not show a receipt when an independent full refund row closed a stale capture", () => {
    const result = getCapturedPayment({
      intents: [
        {
          intent_id: "intent-1",
          status: "CAPTURED",
          patient_user_id: "payer-1",
          amount_minor: 100000,
          payment_reference: "stale-capture",
          verified_at: "2026-12-29T10:00:00.000Z",
        },
      ],
      refunds: [
        {
          intent_id: "intent-1",
          status: "SUCCEEDED",
          amount_minor: 100000,
          completed_at: "2026-12-29T11:00:00.000Z",
        },
      ],
    });
    expect(result).toBeNull();
  });

  it("keeps a partially refunded capture and aggregates partial rows", () => {
    const intents = [
      {
        intent_id: "intent-1",
        status: "PARTIALLY_REFUNDED",
        patient_user_id: "payer-1",
        amount_minor: 100000,
        payment_reference: "partial-capture",
        verified_at: "2026-12-29T10:00:00.000Z",
      },
    ];
    const partial = {
      intent_id: "intent-1",
      status: "PARTIAL",
      amount_minor: 40000,
      completed_at: "2026-12-29T11:00:00.000Z",
    };
    expect(getCapturedPayment({ intents, refunds: [partial] })?.payment_reference).toBe(
      "partial-capture",
    );

    expect(
      getCapturedPayment({
        intents,
        refunds: [
          partial,
          { ...partial, amount_minor: 60000, completed_at: "2026-12-29T12:00:00.000Z" },
        ],
      }),
    ).toBeNull();
  });

  it("does not let another payer's independent refund hide the receipt", () => {
    const result = getCapturedPayment({
      intents: [
        {
          intent_id: "other-intent",
          status: "CAPTURED",
          patient_user_id: "payer-2",
          amount_minor: 100000,
          verified_at: "2026-12-29T12:00:00.000Z",
        },
        {
          intent_id: "right-intent",
          status: "CAPTURED",
          patient_user_id: "payer-1",
          amount_minor: 100000,
          payment_reference: "right-receipt",
          verified_at: "2026-12-29T10:00:00.000Z",
        },
      ],
      refunds: [
        {
          intent_id: "other-intent",
          status: "SUCCEEDED",
          amount_minor: 100000,
          completed_at: "2026-12-29T13:00:00.000Z",
        },
      ],
    });
    expect(result?.payment_reference).toBe("right-receipt");
  });

  it("uses refund-first on a timestamp tie across intents", () => {
    const result = getCapturedPayment({
      intents: [
        {
          intent_id: "capture-1",
          status: "CAPTURED",
          patient_user_id: "payer-1",
          payment_reference: "tied-capture",
          verified_at: "2026-12-29T10:00:00.000Z",
          updated_at: "2026-12-29T10:00:00.000Z",
        },
        {
          intent_id: "refund-1",
          status: "REFUNDED",
          patient_user_id: "payer-1",
          created_at: "2026-12-29T09:00:00.000Z",
          updated_at: "2026-12-29T10:00:00.000Z",
        },
      ],
    });
    expect(result).toBeNull();
  });

  it("uses a direct link for a legacy refund without payer or timestamps", () => {
    const result = getCapturedPayment({
      intents: [
        {
          intent_id: "legacy-intent",
          status: "CAPTURED",
          amount_minor: 100000,
          payment_reference: "legacy-capture",
        },
      ],
      refunds: [
        { intent_id: "legacy-intent", status: "SUCCEEDED", amount_minor: 100000 },
      ],
    });
    expect(result).toBeNull();
  });
});
