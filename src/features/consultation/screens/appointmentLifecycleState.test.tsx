import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react-native";

import { AppointmentConfirmationScreen } from "./AppointmentConfirmationScreen";
import { AppointmentDetailScreen } from "./AppointmentDetailScreen";
import { AppointmentManagementHubScreen } from "@/src/features/account/screens/AppointmentManagementHubScreen";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";
import { toPersianDigits } from "@/src/utils/digits";

const mockGetBooking = jest.fn();
const mockGetPayment = jest.fn();
const mockListMine = jest.fn();
const mockCancel = jest.fn();

jest.mock("@/src/lib/api/endpoints", () => ({
  bookingApi: {
    getBooking: (...args: unknown[]) => mockGetBooking(...args),
    getPayment: (...args: unknown[]) => mockGetPayment(...args),
  },
}));

jest.mock("@/src/lib/api/endpoints/booking", () => ({
  bookingApi: {
    getBooking: (...args: unknown[]) => mockGetBooking(...args),
    getPayment: (...args: unknown[]) => mockGetPayment(...args),
    listMine: (...args: unknown[]) => mockListMine(...args),
    cancel: (...args: unknown[]) => mockCancel(...args),
  },
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/lib/celebration", () => ({ celebrate: jest.fn() }));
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
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

const booking = (status: string): BookingDto =>
  ({
    booking_id: "bk-server-1",
    booking_number: "SERVER-BOOKING-1",
    patient_user_id: "patient-1",
    provider_user_id: "provider-1",
    service_type_key: "online_video_consultation",
    slot_id: "slot-1",
    care_request_id: null,
    care_assignment_id: null,
    service_case_id: null,
    status,
    pricing_snapshot: {
      starts_at: "2026-12-30T10:00:00.000Z",
      ends_at: "2026-12-30T10:30:00.000Z",
      final_amount_minor: 100000,
      doctor_name: "سرور پزشک",
    },
    hold_expires_at: status === "HELD" ? "2026-12-29T12:10:00.000Z" : null,
    confirmed_at: status === "CONFIRMED" ? "2026-12-29T12:01:00.000Z" : null,
    created_at: "2026-12-29T12:00:00.000Z",
    version: 1,
  }) as BookingDto;

const clients: QueryClient[] = [];
const wrap = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

const confirmationRoute = {
  params: {
    bookingId: "bk-server-1",
    bookingNumber: "CLIENT-NOT-A-RECEIPT",
    amountPaidTomans: 999999,
    paymentReference: "CLIENT-NOT-A-PAYMENT",
  },
} as any;
const navigation = { replace: jest.fn(), goBack: jest.fn(), canGoBack: () => true } as any;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetPayment.mockResolvedValue({ intents: [], refunds: [] });
  mockListMine.mockResolvedValue([]);
});

afterEach(() => {
  // Destroy queries and cancel their GC/refetch timers while observers still
  // exist. Clearing after unmount leaves notifyManager work outside React.
  act(() => {
    clients.forEach((client) => client.clear());
  });
  cleanup();
  clients.length = 0;
});

describe("appointment lifecycle server-state UI", () => {
  it("does not show a success receipt for a held booking", async () => {
    mockGetBooking.mockResolvedValue(booking("HELD"));
    wrap(<AppointmentConfirmationScreen route={confirmationRoute} navigation={navigation} />);

    await waitFor(() =>
      expect(screen.getByText("تأیید قطعی نوبت هنوز در دسترس نیست")).toBeTruthy(),
    );
    expect(screen.queryByText("تأیید نهایی و رزرو موفق نوبت")).toBeNull();
    expect(screen.queryByText("CLIENT-NOT-A-RECEIPT")).toBeNull();
  });

  it("shows the receipt only with confirmed server booking and captured payment", async () => {
    mockGetBooking.mockResolvedValue(booking("CONFIRMED"));
    mockGetPayment.mockResolvedValue({
      intents: [
        {
          status: "CAPTURED",
          amount_minor: 100000,
          payment_reference: "SERVER-PAYMENT-1",
          gateway: "wallet",
        },
      ],
      refunds: [],
    });
    wrap(<AppointmentConfirmationScreen route={confirmationRoute} navigation={navigation} />);

    await waitFor(() =>
      expect(screen.getByText("تأیید نهایی و رزرو موفق نوبت")).toBeTruthy(),
    );
    expect(screen.getByText(toPersianDigits("SERVER-BOOKING-1"))).toBeTruthy();
    expect(screen.getByText(`${toPersianDigits("SERVER-PAYMENT-1")} (wallet)`)).toBeTruthy();
    expect(screen.queryByText("CLIENT-NOT-A-PAYMENT")).toBeNull();
  });

  it("does not fabricate a detail booking when the server request fails", async () => {
    mockGetBooking.mockRejectedValue(new Error("server unavailable"));
    wrap(
      <AppointmentDetailScreen
        route={{ params: { bookingId: "bk-server-1", doctorName: "دکتر ساختگی" } } as any}
        navigation={navigation}
      />,
    );

    await waitFor(() =>
      expect(screen.getByText("وضعیت نوبت در دسترس نیست")).toBeTruthy(),
    );
    expect(screen.queryByText("دکتر ساختگی")).toBeNull();
    expect(screen.queryByText("دکتر مهدی کریمی")).toBeNull();
  });

  it("does not insert demo appointments into an empty server list", async () => {
    wrap(<AppointmentManagementHubScreen />);

    await waitFor(() =>
      expect(screen.queryByText("در حال بارگذاری نوبت‌ها از سرور…")).toBeNull(),
    );
    await waitFor(() => expect(screen.getByText("نوبت پیش‌رویی ندارید")).toBeTruthy());
    expect(screen.queryByText("دکتر سارا احمدی")).toBeNull();
    expect(screen.queryByText("YR-948271")).toBeNull();
  });
});
