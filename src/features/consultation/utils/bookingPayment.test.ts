import type { BookingDto } from "@/src/lib/api/endpoints";
import {
  filterBookingPaymentDetails,
  resolveWalletPaymentAttempt,
  type BookingPaymentDetails,
  type WalletPaymentResult,
} from "./bookingPayment";

const booking = (status: string): BookingDto =>
  ({
    booking_id: "bk-1",
    booking_number: "BK-SERVER-1",
    status,
    hold_expires_at: status === "HELD" ? "2026-12-29T12:10:00.000Z" : null,
    confirmed_at: status === "CONFIRMED" ? "2026-12-29T12:01:00.000Z" : null,
  }) as BookingDto;

const capturedDetails = (
  reference = "wallet-ref-server-1",
): BookingPaymentDetails => ({
  intents: [{ status: "CAPTURED", payment_reference: reference }],
});

describe("wallet appointment payment resolution", () => {
  it("uses the server booking and reference after a captured response", async () => {
    const serverBooking = booking("CONFIRMED");
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-1",
      pay: jest.fn().mockResolvedValue({
        status: "CAPTURED",
        booking_status: "CONFIRMED",
        payment_reference: "wallet-ref-server-1",
      } satisfies WalletPaymentResult),
      getBooking: jest.fn().mockResolvedValue(serverBooking),
      getPayment: jest.fn(),
    });

    expect(resolution).toEqual({
      kind: "confirmed",
      booking: serverBooking,
      paymentReference: "wallet-ref-server-1",
    });
  });

  it("treats a rescheduled paid appointment as active instead of reopening checkout", async () => {
    const serverBooking = booking("RESCHEDULED");
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-rescheduled",
      pay: jest.fn().mockResolvedValue({
        status: "CAPTURED",
        booking_status: "RESCHEDULED",
        confirmation_status: "CONFIRMED",
        payment_reference: "wallet-ref-rescheduled",
      } satisfies WalletPaymentResult),
      getBooking: jest.fn().mockResolvedValue(serverBooking),
      getPayment: jest.fn(),
    });

    expect(resolution).toEqual({
      kind: "confirmed",
      booking: serverBooking,
      paymentReference: "wallet-ref-rescheduled",
    });
  });

  it("does not show confirmation when capture exists but the server booking is still held", async () => {
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-2",
      pay: jest.fn().mockResolvedValue({
        status: "CAPTURED",
        booking_status: "HELD",
        confirmation_status: "RECONCILIATION_REQUIRED",
        payment_reference: "wallet-ref-server-2",
      }),
      getBooking: jest.fn().mockResolvedValue(booking("HELD")),
      getPayment: jest.fn(),
    });

    expect(resolution).toMatchObject({
      kind: "reconciliation_required",
      reason: "SERVER_BOOKING_NOT_CONFIRMED",
    });
  });

  it("recovers a confirmed booking after a lost response without another payment call", async () => {
    const pay = jest.fn().mockRejectedValue(new Error("network lost"));
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-3",
      pay,
      getBooking: jest.fn().mockResolvedValue(booking("CONFIRMED")),
      getPayment: jest.fn().mockResolvedValue(capturedDetails()),
    });

    expect(resolution).toMatchObject({
      kind: "confirmed",
      paymentReference: "wallet-ref-server-1",
    });
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it("replays a captured interrupted attempt with the same idempotency key", async () => {
    const pay = jest
      .fn()
      .mockRejectedValueOnce(new Error("network lost"))
      .mockResolvedValueOnce({
        status: "CAPTURED",
        booking_status: "CONFIRMED",
        payment_reference: "wallet-ref-server-4",
      });
    const getBooking = jest
      .fn()
      .mockResolvedValueOnce(booking("HELD"))
      .mockResolvedValueOnce(booking("CONFIRMED"));

    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-4",
      pay,
      getBooking,
      getPayment: jest.fn().mockResolvedValue(capturedDetails()),
    });

    expect(resolution).toMatchObject({ kind: "confirmed" });
    expect(pay).toHaveBeenCalledTimes(2);
    expect(pay).toHaveBeenNthCalledWith(1, "checkout-key-4");
    expect(pay).toHaveBeenNthCalledWith(2, "checkout-key-4");
  });

  it("keeps a captured payment in reconciliation when replay also fails", async () => {
    const pay = jest.fn().mockRejectedValue(new Error("network unavailable"));
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-5",
      pay,
      getBooking: jest.fn().mockResolvedValue(booking("HELD")),
      getPayment: jest.fn().mockResolvedValue(capturedDetails()),
    });

    expect(resolution).toMatchObject({
      kind: "reconciliation_required",
      reason: "BOOKING_CONFIRMATION_PENDING",
    });
    expect(pay).toHaveBeenCalledTimes(2);
  });

  it("returns an unverified failure without inventing a booking transition", async () => {
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-6",
      pay: jest.fn().mockRejectedValue(new Error("network unavailable")),
      getBooking: jest.fn().mockResolvedValue(booking("HELD")),
      getPayment: jest.fn().mockResolvedValue({ intents: [] }),
    });

    expect(resolution).toMatchObject({
      kind: "failed",
      reason: "network unavailable",
      booking: expect.objectContaining({ status: "HELD" }),
    });
  });

  it("preserves a definitive insufficient-funds error", async () => {
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-7",
      pay: jest.fn().mockRejectedValue(new Error("INSUFFICIENT_WALLET_BALANCE")),
      getBooking: jest.fn().mockResolvedValue(booking("HELD")),
      getPayment: jest.fn().mockResolvedValue({ intents: [] }),
    });

    expect(resolution).toMatchObject({
      kind: "failed",
      reason: "INSUFFICIENT_WALLET_BALANCE",
    });
  });

  it("does not let a failed retry hide an earlier confirmed capture", async () => {
    const serverBooking = booking("CONFIRMED");
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-9",
      pay: jest.fn().mockResolvedValue({
        status: "FAILED",
        booking_status: "CONFIRMED",
      }),
      getBooking: jest.fn().mockResolvedValue(serverBooking),
      getPayment: jest.fn().mockResolvedValue(capturedDetails()),
    });

    expect(resolution).toEqual({
      kind: "confirmed",
      booking: serverBooking,
      paymentReference: "wallet-ref-server-1",
    });
  });

  it("does not confirm with another payer's captured intent", async () => {
    const serverBooking = {
      ...booking("CONFIRMED"),
      payer_user_id: "payer-1",
    };
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-payer",
      pay: jest.fn().mockRejectedValue(new Error("network lost")),
      getBooking: jest.fn().mockResolvedValue(serverBooking),
      getPayment: jest.fn().mockResolvedValue({
        intents: [
          {
            status: "CAPTURED",
            patient_user_id: "another-payer",
            payment_reference: "wrong-payer-reference",
          },
          {
            status: "CAPTURED",
            patient_user_id: "payer-1",
            payment_reference: "right-payer-reference",
          },
        ],
      }),
    });

    expect(resolution).toMatchObject({
      kind: "confirmed",
      paymentReference: "right-payer-reference",
      booking: serverBooking,
    });
  });

  it("does not recover another payer's capture when the booking payer is missing", async () => {
    const serverBooking = {
      ...booking("CONFIRMED"),
      patient_user_id: "patient-1",
      payer_user_id: null,
    };
    const pay = jest.fn().mockRejectedValue(new Error("network lost"));
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-unrecorded-payer",
      pay,
      getBooking: jest.fn().mockResolvedValue(serverBooking),
      getPayment: jest.fn().mockResolvedValue({
        intents: [
          {
            status: "CAPTURED",
            patient_user_id: "another-payer",
            payment_reference: "wrong-payer-reference",
          },
        ],
      }),
    });

    expect(resolution.kind).toBe("failed");
    expect(resolution).not.toMatchObject({ kind: "confirmed" });
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it("recovers a unique legacy payer only for the booking patient", async () => {
    const serverBooking = {
      ...booking("CONFIRMED"),
      patient_user_id: "patient-1",
      payer_user_id: null,
    };
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-unique-legacy-payer",
      pay: jest.fn().mockRejectedValue(new Error("network lost")),
      getBooking: jest.fn().mockResolvedValue(serverBooking),
      getPayment: jest.fn().mockResolvedValue({
        intents: [
          {
            status: "CAPTURED",
            patient_user_id: "patient-1",
            payment_reference: "legacy-patient-reference",
          },
        ],
      }),
    });

    expect(resolution).toMatchObject({
      kind: "confirmed",
      paymentReference: "legacy-patient-reference",
    });
  });

  it("does not recover an older capture after a newer full refund", async () => {
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-refunded-capture",
      pay: jest.fn().mockRejectedValue(new Error("network unavailable")),
      getBooking: jest.fn().mockResolvedValue(booking("CONFIRMED")),
      getPayment: jest.fn().mockResolvedValue({
        intents: [
          { status: "REFUNDED", payment_reference: "new-refund", created_at: "2026-12-29T12:00:00.000Z" },
          { status: "CAPTURED", payment_reference: "old-capture", created_at: "2026-12-29T11:00:00.000Z" },
        ],
      }),
    });

    expect(resolution.kind).toBe("failed");
    expect(resolution).not.toMatchObject({ kind: "confirmed" });
  });

  it("does not treat a refunded intent as a new successful payment", async () => {
    const resolution = await resolveWalletPaymentAttempt({
      idempotencyKey: "checkout-key-8",
      pay: jest.fn().mockRejectedValue(new Error("network unavailable")),
      getBooking: jest.fn().mockResolvedValue(booking("CONFIRMED")),
      getPayment: jest.fn().mockResolvedValue({
        intents: [{ status: "REFUNDED", payment_reference: "old-ref" }],
      }),
    });

    expect(resolution.kind).toBe("failed");
    expect(resolution).not.toMatchObject({ kind: "confirmed" });
  });
});

describe("booking payer financial evidence", () => {
  it("excludes another payer's intents and independent refunds", () => {
    const details = filterBookingPaymentDetails(
      {
        intents: [
          { intent_id: "right", patient_user_id: "payer-1", status: "CAPTURED" },
          { intent_id: "wrong", patient_user_id: "payer-2", status: "REFUNDED" },
        ],
        refunds: [
          { intent_id: "wrong", patient_user_id: "payer-2", status: "SUCCEEDED" },
          { intent_id: "right", status: "PARTIAL", amount_minor: 100 },
        ],
      },
      { payer_user_id: "payer-1" },
    );

    expect(details.intents.map((intent) => intent.intent_id)).toEqual(["right"]);
    expect(details.refunds).toHaveLength(1);
    expect(details.refunds?.[0].intent_id).toBe("right");
  });

  it("does not attach an unlinked legacy refund to a known payer", () => {
    const details = filterBookingPaymentDetails(
      {
        intents: [{ intent_id: "right", patient_user_id: "payer-1" }],
        refunds: [{ intent_id: "unlinked", status: "SUCCEEDED" }],
      },
      { payer_user_id: "payer-1" },
    );
    expect(details.refunds).toEqual([]);
  });

  it("withholds an unrelated identified payer when the booking payer is missing", () => {
    const details = filterBookingPaymentDetails(
      {
        intents: [
          { intent_id: "wrong", patient_user_id: "payer-2", status: "CAPTURED" },
        ],
        refunds: [
          { intent_id: "wrong", patient_user_id: "payer-2", status: "SUCCEEDED" },
        ],
      },
      { patient_user_id: "patient-1", payer_user_id: null },
    );

    expect(details).toEqual({ intents: [], refunds: [] });
  });

  it("accepts a unique legacy payer for the booking booker", () => {
    const details = filterBookingPaymentDetails(
      {
        intents: [
          { intent_id: "right", patient_user_id: "caregiver-1", status: "CAPTURED" },
        ],
        refunds: [],
      },
      {
        patient_user_id: "subject-1",
        created_by_user_id: "caregiver-1",
        payer_user_id: null,
      },
    );

    expect(details.intents.map((intent) => intent.intent_id)).toEqual(["right"]);
  });

  it("preserves legacy financial rows when no payer is recorded", () => {
    const details = filterBookingPaymentDetails(
      { intents: [{ status: "CAPTURED" }], refunds: [] },
      { payer_user_id: null },
    );
    expect(details.intents).toHaveLength(1);
  });
});
