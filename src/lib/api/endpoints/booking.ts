/**
 * Phase 4 Scheduling, Booking & Finance endpoints for YARA_APP.
 * Aligned with YARA_BACKEND BookingController DTOs.
 * Every method unwraps `data` (same convention as careMatchingApi).
 */

import { apiClient } from "../client";

export type BookingStatus =
  | "HELD"
  | "PENDING_CONFIRMATION"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED"
  | "RESCHEDULED"
  | "REJECTED"
  | "NO_SHOW";

export type BookingSubjectMode = "self" | "circle" | "new";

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
  /** Server-owned authz and subject metadata; never inferred in the client. */
  created_by_user_id?: string | null;
  payer_user_id?: string | null;
  subject_mode?: BookingSubjectMode | null;
  care_circle_connection_id?: string | null;
  new_patient_details?: Record<string, unknown> | null;
  subject_display_name?: string | null;
  /** Optional embedded slot used by older navigation callers. */
  slot?: AvailabilitySlotDto | null;
  /** Current server-owned appointment presentation fields. */
  starts_at?: string | null;
  ends_at?: string | null;
  slot_starts_at?: string | null;
  slot_ends_at?: string | null;
  slot_modality?: string | null;
  slot_service_type_key?: string | null;
  slot_location_id?: string | null;
  location_id?: string | null;
  provider_timezone?: string | null;
  duration_minutes?: number | null;
  doctor_name?: string | null;
  doctor_avatar_url?: string | null;
  service_title?: string | null;
  patient_name?: string | null;
  clinic_name?: string | null;
  location_address?: string | null;
}

export interface ProviderServiceDto {
  service_type_key: string;
  title: string;
  duration_minutes: number | null;
  buffer_after_minutes: number | null;
  price_amount_minor: number | null;
  currency: string | null;
  hold_ttl_minutes: number | null;
  modality: string | null;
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
  modality?: string | null;
  service_type_key?: string | null;
  location_id?: string | null;
  location_title?: string | null;
  location_address?: string | null;
  duration_minutes?: number | null;
  base_price_minor?: number | null;
  original_price_minor?: number | null;
  final_price_minor?: number | null;
  discount_amount_minor?: number | null;
  discount_percent?: number | null;
  discount_badge?: string | null;
  discount_type?: string | null;
  has_discount?: boolean;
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
  service_type_key: string;
  idempotency_key?: string;
  subject_mode?: BookingSubjectMode;
  patient_user_id?: string;
  care_circle_connection_id?: string;
  new_patient_details?: {
    full_name: string;
    national_id?: string;
    guardian_relationship: string;
    legal_representation_acknowledged: boolean;
    client_recipient_ref?: string;
  };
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

  async payWithWallet(
    bookingId: string,
    idempotencyKey: string,
  ): Promise<{
    intent_id: string;
    payment_reference: string;
    status: string;
    booking_status: string;
    amount_minor: number;
    currency: string;
    wallet_balance_after: number;
  }> {
    const { data } = await apiClient.post<any>(
      `/booking/${bookingId}/payment/wallet`,
      { idempotency_key: idempotencyKey },
      { headers: { "Idempotency-Key": idempotencyKey } },
    );
    return data;
  },

  async applyPromotion(
    bookingId: string,
    code: string,
  ): Promise<BookingDto> {
    const { data } = await apiClient.post<BookingDto>(
      `/booking/${bookingId}/promotions/apply`,
      { code },
    );
    return data;
  },

  async removePromotion(bookingId: string): Promise<BookingDto> {
    const { data } = await apiClient.post<BookingDto>(
      `/booking/${bookingId}/promotions/remove`,
      {},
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

  async validatePromotion(payload: {
    code: string;
    provider_user_id?: string;
    base_amount_minor: number;
  }): Promise<{
    valid: boolean;
    code: string;
    promotion_type: string;
    value_bps: number | null;
    amount_minor: number | null;
    discount_amount_minor: number;
    final_amount_minor: number;
  }> {
    const { data } = await apiClient.post<any>(
      "/booking/promotions/validate",
      payload,
    );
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

  async getProviderServices(providerUserId: string): Promise<ProviderServiceDto[]> {
    const { data } = await apiClient.get<any>(
      `/booking/providers/${providerUserId}/services`,
    );
    return Array.isArray(data) ? data : [];
  },

  async listProviderLocations(providerUserId: string): Promise<{
    location_id: string;
    title: string;
    address: string;
    city: string;
    phone?: string;
    timezone: string;
  }[]> {
    const { data } = await apiClient.get<any>(
      `/booking/providers/${providerUserId}/locations`,
    );
    return Array.isArray(data) ? data : [];
  },

  async joinWaitlist(payload: {
    provider_user_id: string;
    preferred_date_from: string;
    preferred_date_to: string;
    preferred_time_of_day?: string;
    notes?: string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<Record<string, unknown>>(
      "/booking/waitlist",
      payload,
    );
    return data;
  },

  async listMyWaitlist(): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<Record<string, unknown>[]>(
      "/booking/waitlist",
    );
    return Array.isArray(data) ? data : [];
  },

  async leaveWaitlist(waitlistId: string): Promise<Record<string, unknown>> {
    const { data } = await apiClient.delete<Record<string, unknown>>(
      `/booking/waitlist/${waitlistId}`,
    );
    return data;
  },

  async claimWaitlistSlot(
    waitlistId: string,
    slotId: string,
  ): Promise<BookingDto> {
    const { data } = await apiClient.post<BookingDto>(
      `/booking/waitlist/${waitlistId}/claim`,
      { slot_id: slotId },
    );
    return data;
  },
};
