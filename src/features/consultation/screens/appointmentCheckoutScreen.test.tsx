import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { AppointmentCheckoutScreen } from "./AppointmentCheckoutScreen";
import { Routes } from "@/src/navigation/routes";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";

const mockGetBooking = jest.fn();
const mockGetPayment = jest.fn();
const mockPayWithWallet = jest.fn();
const mockCancel = jest.fn();
const mockApiGet = jest.fn();
const mockNavigate = jest.fn();
const mockReplace = jest.fn();
const mockGoBack = jest.fn();

jest.mock("@/src/lib/api/endpoints", () => ({
  bookingApi: {
    getBooking: (...args: unknown[]) => mockGetBooking(...args),
    getPayment: (...args: unknown[]) => mockGetPayment(...args),
    payWithWallet: (...args: unknown[]) => mockPayWithWallet(...args),
    cancel: (...args: unknown[]) => mockCancel(...args),
    applyPromotion: jest.fn(),
    removePromotion: jest.fn(),
  },
}));

jest.mock("@/src/lib/api/endpoints/booking", () => ({
  bookingApi: {
    getBooking: (...args: unknown[]) => mockGetBooking(...args),
    getPayment: (...args: unknown[]) => mockGetPayment(...args),
    payWithWallet: (...args: unknown[]) => mockPayWithWallet(...args),
    cancel: (...args: unknown[]) => mockCancel(...args),
  },
}));

jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockApiGet(...args),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    defaults: { baseURL: "http://test" },
  },
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/lib/haptics", () => ({
  haptics: {
    success: jest.fn(),
    selection: jest.fn(),
    buttonPress: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
  },
}));

jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: jest.fn() },
}));

jest.mock(
  "@/src/features/consultation/services/appointmentNotificationService",
  () => ({ scheduleBookingReminders: jest.fn() }),
);

jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));

const slot = {
  slot_id: "slot-1",
  provider_user_id: "server-provider",
  starts_at: "2026-12-30T10:00:00.000Z",
  ends_at: "2026-12-30T10:30:00.000Z",
  status: "AVAILABLE",
  capacity_total: 1,
  capacity_reserved: 1,
  remaining_capacity: 0,
  provider_timezone: "Asia/Tehran",
  display_starts_at: "2026-12-30T13:30:00.000+03:30",
  display_ends_at: "2026-12-30T14:00:00.000+03:30",
  display_timezone: "Asia/Tehran",
  modality: "online",
  service_type_key: "online_video_consultation",
  base_price_minor: 100000,
  original_price_minor: 100000,
  final_price_minor: 90000,
  discount_amount_minor: 10000,
  has_discount: true,
};

const makeBooking = (
  status: BookingDto["status"],
  overrides: Record<string, unknown> = {},
): BookingDto =>
  ({
    booking_id: "bk-1",
    booking_number: "BK-SERVER-1",
    patient_user_id: "patient-1",
    provider_user_id: "server-provider",
    service_type_key: "online_video_consultation",
    slot_id: "slot-1",
    care_request_id: null,
    care_assignment_id: null,
    service_case_id: null,
    status,
    pricing_snapshot: {
      base_amount_minor: 100000,
      schedule_discount_minor: 10000,
      final_amount_minor: 80000,
    },
    hold_expires_at:
      status === "HELD" ? "2026-12-29T12:10:00.000Z" : null,
    confirmed_at: status === "CONFIRMED" ? "2026-12-29T12:01:00.000Z" : null,
    created_at: "2026-12-29T12:00:00.000Z",
    version: 1,
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    slot_starts_at: slot.starts_at,
    slot_ends_at: slot.ends_at,
    slot_modality: "online",
    slot_service_type_key: "online_video_consultation",
    doctor_name: "Server Doctor",
    service_title: "Server Service",
    patient_name: "Server Patient",
    clinic_name: "Server Clinic",
    location_address: "Server Address",
    slot,
    ...overrides,
  }) as BookingDto;

const clients: QueryClient[] = [];
const navigation = {
  navigate: mockNavigate,
  replace: mockReplace,
  goBack: mockGoBack,
  canGoBack: () => true,
} as any;

function renderCheckout(bookingId = "bk-1") {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <AppointmentCheckoutScreen
        route={{ params: { bookingId } } as any}
        navigation={navigation}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetPayment.mockResolvedValue({ intents: [], refunds: [] });
  mockApiGet.mockResolvedValue({ data: { cash_minor: 1000000 } });
  mockPayWithWallet.mockResolvedValue({
    status: "CAPTURED",
    booking_status: "CONFIRMED",
    payment_reference: "PAY-1",
  });
});

afterEach(() => {
  act(() => {
    clients.forEach((client) => client.clear());
  });
  cleanup();
  clients.length = 0;
});

describe("AppointmentCheckoutScreen server-state verification", () => {
  it("opens the existing rescheduled appointment instead of charging again", async () => {
    mockGetBooking.mockResolvedValue(makeBooking("RESCHEDULED"));
    renderCheckout();

    fireEvent.press(await screen.findByText("مشاهده وضعیت نوبت"));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(
        Routes.Consultation.AppointmentDetail,
        { bookingId: "bk-1" },
      ),
    );
    expect(mockPayWithWallet).not.toHaveBeenCalled();
  });

  it("uses the persisted final payable snapshot rather than recomputing it", async () => {
    mockGetBooking.mockResolvedValue(makeBooking("HELD"));
    renderCheckout();

    await screen.findByText("Server Doctor");
    expect(screen.getAllByText("۸٬۰۰۰").length).toBeGreaterThan(0);
    expect(screen.queryByText("۹٬۰۰۰")).toBeNull();
  });

  it("uses the server provider and current slot for edit navigation", async () => {
    mockGetBooking.mockResolvedValue(makeBooking("HELD"));
    renderCheckout();

    await screen.findByText("Server Doctor");
    fireEvent.press(
      await screen.findByLabelText("تغییر زمان یا مشخصات نوبت"),
    );

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(
        Routes.Consultation.Booking,
        expect.objectContaining({
          provider_user_id: "server-provider",
          slot: expect.objectContaining({ slot_id: "slot-1" }),
        }),
      ),
    );
  });

  it("does not use route slot data when the linked server slot is missing", async () => {
    mockGetBooking.mockResolvedValue(
      makeBooking("HELD", {
        starts_at: null,
        ends_at: null,
        slot_starts_at: null,
        slot_ends_at: null,
        slot_modality: null,
        slot: null,
        location_address: null,
        pricing_snapshot: {
          starts_at: "2020-01-01T10:00:00.000Z",
          ends_at: "2020-01-01T10:45:00.000Z",
          modality: "online",
        },
      }),
    );
    renderCheckout();

    await screen.findByText("Server Doctor");
    fireEvent.press(
      await screen.findByLabelText("تغییر زمان یا مشخصات نوبت"),
    );

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(
        Routes.Consultation.Booking,
        expect.objectContaining({ slot: null, slotId: undefined }),
      ),
    );
    expect(screen.queryByText("Server Address")).toBeNull();
  });
});
