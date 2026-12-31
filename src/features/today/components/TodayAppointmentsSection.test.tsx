/**
 * TodayAppointmentsSection — only real confirmed appointments belong on the
 * Today schedule. Unpaid HELD reservations, pending confirmations and cancelled
 * bookings must never render as appointments, and placeholder clinic/doctor
 * identities must never be invented when the booking has none.
 */
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { navigationRef } from "@/src/navigation/navigationRef";

import { TodayAppointmentsSection } from "./TodayAppointmentsSection";

const mockListMine = jest.fn();
jest.mock("@/src/lib/api/endpoints/booking", () => ({
  bookingApi: { listMine: () => mockListMine() },
}));

jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: jest.fn() },
}));

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector: (s: { server: unknown }) => unknown) =>
    selector({ server: { clock_format: "24h" } }),
}));

function makeBooking(overrides: Record<string, unknown> = {}) {
  const now = new Date();
  now.setHours(10, 30, 0, 0);
  return {
    booking_id: "b-1",
    status: "CONFIRMED",
    created_at: new Date(now.getTime() - 3_600_000).toISOString(),
    confirmed_at: now.toISOString(),
    pricing_snapshot: {
      starts_at: now.toISOString(),
      doctor_name: "دکتر علی کریمی",
      doctor_specialty: "متخصص داخلی",
    },
    ...overrides,
  };
}

function renderSection(
  selectedDate = new Date(),
  handlers: {
    onNavigateToBooking?: (id: string) => void;
    onNavigateToWallet?: () => void;
  } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TodayAppointmentsSection selectedDate={selectedDate} {...handlers} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockListMine.mockResolvedValue([]);
});

describe("TodayAppointmentsSection", () => {
  it("never renders HELD, PENDING_CONFIRMATION or CANCELLED bookings", async () => {
    mockListMine.mockResolvedValue([
      makeBooking({ status: "HELD" }),
      makeBooking({ booking_id: "b-2", status: "PENDING_CONFIRMATION" }),
      makeBooking({ booking_id: "b-3", status: "CANCELLED" }),
    ]);

    renderSection();
    await screen.findByTestId("btn-appointment-card").catch(() => undefined);
    expect(screen.queryByTestId("btn-appointment-card")).toBeNull();
  });

  it("renders a confirmed booking with its real doctor data", async () => {
    mockListMine.mockResolvedValue([makeBooking()]);

    renderSection();
    expect(await screen.findByTestId("btn-appointment-card")).toBeTruthy();
    expect(screen.getByText("دکتر علی کریمی")).toBeTruthy();
    expect(screen.getByText("ویزیت متخصص داخلی")).toBeTruthy();
  });

  it("ف۸/ف۹: surfaces a read failure with real retry, booking and wallet entry points", async () => {
    mockListMine.mockRejectedValue(new Error("network down"));
    const onNavigateToBooking = jest.fn();
    const onNavigateToWallet = jest.fn();

    renderSection(new Date(), { onNavigateToBooking, onNavigateToWallet });
    const err = await screen.findByTestId("today-appointments-error", {}, { timeout: 4000 });
    expect(err).toBeTruthy();
    expect(screen.getByText("دریافت قرار ملاقات ناموفق بود.")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("رزرو نوبت جدید"));
    expect(onNavigateToBooking).toHaveBeenCalledWith("");
    fireEvent.press(screen.getByLabelText("رفتن به کیف پول"));
    expect(onNavigateToWallet).toHaveBeenCalledTimes(1);
    // A single retry is allowed; the old blind 10-second interval is gone.
    expect(mockListMine.mock.calls.length).toBeLessThanOrEqual(2);
    expect(screen.getByLabelText("تلاش دوباره برای دریافت قرار ملاقات")).toBeTruthy();
  });

  it("does not invent a doctor identity when the booking lacks one", async () => {
    mockListMine.mockResolvedValue([
      makeBooking({
        pricing_snapshot: {
          starts_at: makeBooking().pricing_snapshot.starts_at,
        },
      }),
    ]);

    renderSection();
    expect(await screen.findByTestId("btn-appointment-card")).toBeTruthy();
    expect(screen.queryByText("دکتر سارا احمدی")).toBeNull();
    expect(screen.queryByText("متخصص قلب و عروق")).toBeNull();
    expect(navigationRef.navigate).not.toHaveBeenCalled();
  });
});
