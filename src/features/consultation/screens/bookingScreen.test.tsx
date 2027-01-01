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

import { BookingScreen } from "./BookingScreen";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";

const mockGetProviderServices = jest.fn();
const mockListAvailability = jest.fn();
const mockListMine = jest.fn();
const mockCreateHold = jest.fn();
const mockReschedule = jest.fn();
const mockApiGet = jest.fn();
const mockNavigate = jest.fn();

jest.mock("@/src/lib/api/endpoints", () => ({
  bookingApi: {
    getProviderServices: (...args: unknown[]) => mockGetProviderServices(...args),
    listAvailability: (...args: unknown[]) => mockListAvailability(...args),
    listMine: (...args: unknown[]) => mockListMine(...args),
    createHold: (...args: unknown[]) => mockCreateHold(...args),
    reschedule: (...args: unknown[]) => mockReschedule(...args),
    validatePromotion: jest.fn(),
    cancel: jest.fn(),
  },
}));

jest.mock("@/src/lib/api/endpoints/booking", () => ({
  bookingApi: {
    getProviderServices: (...args: unknown[]) => mockGetProviderServices(...args),
    listAvailability: (...args: unknown[]) => mockListAvailability(...args),
    listMine: (...args: unknown[]) => mockListMine(...args),
    createHold: (...args: unknown[]) => mockCreateHold(...args),
    reschedule: (...args: unknown[]) => mockReschedule(...args),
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

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (state: any) => unknown) =>
    selector({ selfPatient: null, accountInfo: { userId: "patient-1" } }),
}));

jest.mock("@/src/features/connection/hooks/useConnections", () => ({
  useConnections: () => ({ data: [] }),
}));

jest.mock("@/src/features/connection/state/useCompanionCustomizationStore", () => ({
  useCompanionCustomizationStore: () => ({
    getAlias: (_id: string, fallback: string) => fallback,
  }),
}));

jest.mock("@/src/features/treatment/components/CareAvatarIllustration", () => ({
  CareAvatarIllustration: () => null,
}));

// The booking screen's pre-invoice sheet is intentionally tested through the
// real pricing view model. Visibility is not the subject of these regressions.
jest.mock("@/src/components/ui/Sheet", () => {
  const React = require("react");
  return {
    Sheet: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
  };
});

const makeSlot = (overrides: Record<string, unknown> = {}) => ({
  slot_id: "slot-1",
  provider_user_id: "provider-1",
  starts_at: "2026-12-30T10:00:00.000Z",
  ends_at: "2026-12-30T10:30:00.000Z",
  status: "AVAILABLE",
  capacity_total: 2,
  capacity_reserved: 0,
  remaining_capacity: 2,
  provider_timezone: "Asia/Tehran",
  display_starts_at: "2026-12-30T13:30:00.000+03:30",
  display_ends_at: "2026-12-30T14:00:00.000+03:30",
  display_timezone: "Asia/Tehran",
  modality: "in_person",
  service_type_key: "in_person_visit",
  base_price_minor: 100000,
  original_price_minor: 100000,
  final_price_minor: 90000,
  discount_amount_minor: 10000,
  has_discount: true,
  ...overrides,
});

const makeBooking = (overrides: Record<string, unknown> = {}): BookingDto =>
  ({
    booking_id: "bk-1",
    booking_number: "BK-1",
    patient_user_id: "patient-1",
    provider_user_id: "provider-1",
    service_type_key: "in_person_visit",
    slot_id: "slot-1",
    care_request_id: null,
    care_assignment_id: null,
    service_case_id: null,
    status: "CONFIRMED",
    pricing_snapshot: null,
    hold_expires_at: null,
    confirmed_at: "2026-12-29T12:01:00.000Z",
    created_at: "2026-12-29T12:00:00.000Z",
    version: 1,
    ...overrides,
  }) as BookingDto;

const clients: QueryClient[] = [];
const navigation = { navigate: mockNavigate, goBack: jest.fn() } as any;

function renderBooking(params: Record<string, unknown>) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <BookingScreen route={{ params } as any} navigation={navigation} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetProviderServices.mockResolvedValue([
    { service_type_key: "in_person_visit" },
  ]);
  mockListMine.mockResolvedValue([]);
  mockApiGet.mockResolvedValue({ data: { cash_minor: 1000000 } });
});

afterEach(() => {
  act(() => {
    clients.forEach((client) => client.clear());
  });
  cleanup();
  clients.length = 0;
});

describe("BookingScreen pricing and slot identity", () => {
  it("keeps the base price distinct from the final server estimate", async () => {
    const selectedSlot = makeSlot();
    mockListAvailability.mockResolvedValue([selectedSlot]);
    renderBooking({
      provider_user_id: "provider-1",
      service_type_key: "in_person_visit",
      doctor_name: "Doctor",
      slot: selectedSlot,
      initialSlotId: "slot-1",
    });

    await waitFor(() =>
      expect(screen.getAllByText("۱۰٬۰۰۰ تومان").length).toBeGreaterThan(0),
    );
    expect(screen.getAllByText("۹٬۰۰۰ تومان").length).toBeGreaterThan(0);
    expect(screen.queryByText("۸٬۰۰۰ تومان")).toBeNull();
    expect(
      screen.getByText("مبلغ تخمینی قبل از ثبت نوبت:"),
    ).toBeTruthy();
  });

  it("does not fall back to a stale snapshot or another slot for a broken edit target", async () => {
    const otherSlot = makeSlot({
      slot_id: "other-slot",
      starts_at: "2026-12-31T10:00:00.000Z",
      ends_at: "2026-12-31T10:30:00.000Z",
    });
    mockListAvailability.mockResolvedValue([otherSlot]);
    const brokenBooking = makeBooking({
      booking_id: "bk-broken",
      slot_id: "missing-slot",
      starts_at: null,
      ends_at: null,
      slot_starts_at: null,
      slot_ends_at: null,
      slot_modality: null,
      slot: null,
      pricing_snapshot: {
        starts_at: "2020-01-01T10:00:00.000Z",
        ends_at: "2020-01-01T10:45:00.000Z",
      },
    });
    renderBooking({
      booking: brokenBooking,
      bookingId: "bk-broken",
      provider_user_id: "provider-1",
      service_type_key: "in_person_visit",
      doctor_name: "Doctor",
    });

    const button = await screen.findByRole("button", {
      name: "ثبت تغییرات و پیگیری نوبت",
    });
    await waitFor(() =>
      expect(button.props.accessibilityState.disabled).toBe(true),
    );
    fireEvent.press(button);
    expect(mockReschedule).not.toHaveBeenCalled();
    expect(mockCreateHold).not.toHaveBeenCalled();
    expect(screen.queryByText(/2020/)).toBeNull();
  });
});

describe("BookingScreen PR-C service box and slot label removals", () => {
  it("renders no service-type selector and falls back to the first backend service", async () => {
    mockGetProviderServices.mockResolvedValue([
      { service_type_key: "in_person_visit", title: "ویزیت حضوری" },
      { service_type_key: "online_video_consultation", title: "مشاوره آزمون" },
    ]);
    mockListAvailability.mockResolvedValue([makeSlot()]);
    renderBooking({
      provider_user_id: "provider-1",
      doctor_name: "Doctor",
    });

    await waitFor(() =>
      expect(mockListAvailability).toHaveBeenCalledWith("provider-1", {
        service_type_key: "in_person_visit",
      }),
    );
    expect(screen.queryByText("نوع خدمت")).toBeNull();
    expect(screen.queryByLabelText("انتخاب ویزیت حضوری")).toBeNull();
    expect(screen.queryByLabelText("انتخاب مشاوره آزمون")).toBeNull();
    expect(screen.queryByText("در حال دریافت خدمات مجاز…")).toBeNull();
    expect(screen.queryByText("خدمت انتخاب نشده")).toBeNull();
  });

  it("keeps a slim error card when the backend returns no services", async () => {
    mockGetProviderServices.mockResolvedValue([]);
    mockListAvailability.mockResolvedValue([]);
    renderBooking({
      provider_user_id: "provider-1",
      doctor_name: "Doctor",
    });

    expect(
      await screen.findByText("خدمتی برای این پزشک در دسترس نیست."),
    ).toBeTruthy();
    expect(screen.queryByText("نوع خدمت")).toBeNull();
  });

  it("keeps a slim error card when provider services fail to load", async () => {
    mockGetProviderServices.mockRejectedValue(new Error("network"));
    renderBooking({
      provider_user_id: "provider-1",
      doctor_name: "Doctor",
    });

    expect(
      await screen.findByText(
        "دریافت خدمات مجاز ممکن نشد؛ بدون خدمت تأییدشده نمی‌توان نوبت ثبت کرد.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("نوع خدمت")).toBeNull();
  });

  it("does not render the slot location title on slot cards", async () => {
    const slotWithLocation = makeSlot({
      location_title: "مطب دکتر تست‌نام",
      location_address: "تهران، خیابان تست",
    });
    mockListAvailability.mockResolvedValue([slotWithLocation]);
    renderBooking({
      provider_user_id: "provider-1",
      service_type_key: "in_person_visit",
      doctor_name: "Doctor",
      slot: slotWithLocation,
      initialSlotId: "slot-1",
    });

    await waitFor(() =>
      expect(screen.getAllByText("۹٬۰۰۰ تومان").length).toBeGreaterThan(0),
    );
    expect(screen.queryByText(/مطب دکتر تست‌نام/)).toBeNull();
  });

  it("still shows the unknown-location hint for in-person slots without location data", async () => {
    const slotWithoutLocation = makeSlot({
      location_title: null,
      location_address: null,
    });
    mockListAvailability.mockResolvedValue([slotWithoutLocation]);
    renderBooking({
      provider_user_id: "provider-1",
      service_type_key: "in_person_visit",
      doctor_name: "Doctor",
      slot: slotWithoutLocation,
      initialSlotId: "slot-1",
    });

    expect(await screen.findByText("محل مراجعه نامشخص")).toBeTruthy();
  });
});
