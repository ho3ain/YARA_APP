/**
 * Phase 4 Scheduling, Booking & Finance endpoints for YARA_APP.
 * Aligned with YARA_BACKEND BookingController DTOs.
 * Every method unwraps `data` (same convention as careMatchingApi).
 */

import { apiClient } from "../client";

export type BookingStatus =
  | "HELD"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED"
  | "RESCHEDULED";

export interface BookingDto {
  booking_id: string;
  booking_number: string;
  patient_user_id: string;
  provider_user_id: string;
  service_type_key: string;
  slot_id: string | null;
  care_request_id: string | null;
  care_assignment_id: string | null;
  service_case_id: string | null;
  status: BookingStatus;
  pricing_snapshot: Record<string, unknown> | null;
  hold_expires_at: string | null;
  confirmed_at: string | null;
  created_at: string;
  version: number;
}

export interface AvailabilitySlotDto {
  slot_id: string;
  provider_user_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  capacity_total: number;
  capacity_reserved: number;
  remaining_capacity: number;
  provider_timezone: string;
  display_starts_at: string;
  display_ends_at: string;
  display_timezone: string;
}

export interface PaymentInitiateResultDto {
  intent_id: string;
  payment_reference: string;
  status: string;
  amount_minor: number;
  currency: string;
  gateway_url: string | null;
  replayed: boolean;
}

export interface CreateBookingHoldPayload {
  provider_user_id: string;
  slot_id: string;
  service_type_key?: string;
  idempotency_key?: string;
}

export const bookingApi = {
  async createHold(payload: CreateBookingHoldPayload): Promise<BookingDto> {
    const { data } = await apiClient.post<BookingDto>(
      "/booking/holds",
      payload,
      payload.idempotency_key
        ? { headers: { "Idempotency-Key": payload.idempotency_key } }
        : undefined,
    );
    return data;
  },

  async listMine(): Promise<BookingDto[]> {
    const { data } = await apiClient.get<BookingDto[]>("/booking/mine");
    return Array.isArray(data) ? data : [];
  },

  async getBooking(bookingId: string): Promise<BookingDto> {
    const { data } = await apiClient.get<BookingDto>(`/booking/${bookingId}`);
    return data;
  },

  async cancel(bookingId: string, reason?: string): Promise<BookingDto> {
    const { data } = await apiClient.post<BookingDto>(
      `/booking/${bookingId}/cancel`,
      { reason },
    );
    return data;
  },

  async reschedule(
    bookingId: string,
    newSlotId: string,
    reason?: string,
  ): Promise<BookingDto> {
    const { data } = await apiClient.post<BookingDto>(
      `/booking/${bookingId}/reschedule`,
      { new_slot_id: newSlotId, reason },
    );
    return data;
  },

  async recordAttendance(
    bookingId: string,
    eventType: string,
    note?: string,
  ): Promise<{ attendance_id: string }> {
    const { data } = await apiClient.post<{ attendance_id: string }>(
      `/booking/${bookingId}/attendance`,
      { event_type: eventType, note },
    );
    return data;
  },

  async initiatePayment(
    bookingId: string,
    idempotencyKey: string,
  ): Promise<PaymentInitiateResultDto> {
    const { data } = await apiClient.post<PaymentInitiateResultDto>(
      `/booking/${bookingId}/payment/initiate`,
      {},
      { headers: { "Idempotency-Key": idempotencyKey } },
    );
    return data;
  },

  async verifyPayment(
    bookingId: string,
    payload: {
      paymentReference: string;
      authority?: string;
      signature?: string;
      gatewayTimestamp?: string;
    },
  ): Promise<{ status: string; booking_status: string }> {
    const { data } = await apiClient.post<{
      status: string;
      booking_status: string;
    }>(`/booking/${bookingId}/payment/verify`, payload);
    return data;
  },

  async getPayment(bookingId: string): Promise<{
    intents: Record<string, unknown>[];
    refunds: Record<string, unknown>[];
  }> {
    const { data } = await apiClient.get<{
      intents: Record<string, unknown>[];
      refunds: Record<string, unknown>[];
    }>(`/booking/${bookingId}/payment`);
    return data;
  },

  async listAvailability(
    providerUserId: string,
    params?: {
      from?: string;
      to?: string;
      service_type_key?: string;
      display_timezone?: string;
    },
  ): Promise<AvailabilitySlotDto[]> {
    const { data } = await apiClient.get<AvailabilitySlotDto[]>(
      `/booking/providers/${providerUserId}/availability`,
      { params },
    );
    return Array.isArray(data) ? data : [];
  },
};
