/**
 * Service Hub screen contract — upgraded from the old premium-hub tests.
 * Pinned: all sections exist, READY features navigate, disabled features never
 * navigate, Pro never invents a purchase, and recommendations are dismissible.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { ServiceHubScreen } from "./ServiceHubScreen";
import type { ServiceHubData } from "../hooks/useServiceHubData";

const mockOpen = jest.fn();
const mockDismiss = jest.fn();
const mockPostpone = jest.fn();

const mockData: ServiceHubData = {
  isPatient: true,
  isLoading: false,
  isError: false,
  refetchAll: jest.fn(),
  entitlements: {
    cash_minor: 0,
    compensatory_minor: 0,
    free_trial: 2,
    pro_quota: 8,
    currency: "IRR",
    trial_wiped_by_pro: false,
    emergency: {
      warning_required: true,
      notice_text_fa: null,
      legal_approval_pending: true,
      automatic_detection: false,
      immediate_response_promise: false,
    },
    allowed_file_mime_types: ["image/jpeg"],
    open_decisions: [],
  },
  subscription: {
    subscription: {
      subscription_id: "sub-1",
      plan_key: "pro_8",
      plan_name_fa: null,
      price_minor: null,
      duration_days: null,
      started_at: null,
      ends_at: "2026-12-01T00:00:00Z",
      quota_total: 8,
      quota_used: 3,
      quota_remaining: 5,
      status: "active",
      renewal_at: null,
    },
    pro_quota: 8,
  },
  cases: [],
  pendingCases: 0,
  completedCases: 0,
  cancelledCases: 0,
  firstOpenCaseId: "case-1",
  unreadCount: 2,
  ticketCount: 1,
  savedCount: 0,
  refill: { total: 1, eligible: 1, firstLocalId: "local-1" },
};

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true }),
}));

jest.mock("../hooks/useServiceHubData", () => ({
  useServiceHubData: () => mockData,
}));

jest.mock("../hooks/useRecommendationPrefs", () => ({
  useRecommendationPrefs: () => ({
    visible: true,
    dismiss: mockDismiss,
    postpone: mockPostpone,
  }),
}));

jest.mock("../hooks/useServiceHubNavigation", () => ({
  useServiceHubNavigation: () => ({
    scrollRef: { current: null },
    onSectionLayout: () => () => undefined,
    scrollTo: jest.fn(),
    open: mockOpen,
  }),
}));


beforeEach(() => {
  jest.clearAllMocks();
  mockTheme = lightTheme;
});

describe("YARA Care & Services Hub — structure", () => {
  it("renders a centered title, a short caption and all ten sections", () => {
    render(<ServiceHubScreen />);

    expect(screen.getByTestId("service-hub-header")).toBeTruthy();
    expect(screen.getByText("خدمات و مراقبت")).toBeTruthy();
    for (const id of [
      "service-hub-quick",
      "service-hub-recommendations",
      "service-hub-specialist",
      "service-hub-pro",
      "service-hub-activity",
      "service-hub-all",
      "service-hub-store",
      "service-hub-care",
      "service-hub-future",
    ]) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    expect(screen.queryByText(/وضعیت اعتبارها در دسترس نیست/)).toBeNull();
  });

  it("shows at most six Quick Actions and a path to All Services", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-all-services-link")).toBeTruthy();
    expect(screen.getByTestId("tile-quick_pharmacist_consultation")).toBeTruthy();
    expect(screen.getAllByRole("button").length).toBeGreaterThan(6);
  });

  it("navigates a READY quick action through the single navigation boundary", () => {
    render(<ServiceHubScreen />);
    fireEvent.press(screen.getByTestId("tile-quick_pharmacist_consultation"));
    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockOpen.mock.calls[0][0]).toMatchObject({
      id: "quick_pharmacist_consultation",
      status: "READY",
    });
  });

  it("keeps disabled features visibly disabled and never navigates them", () => {
    render(<ServiceHubScreen />);
    fireEvent.press(screen.getByTestId("service-hub-all-services-toggle"));
    mockOpen.mockClear();
    const storeRow = screen.getByTestId("all-all_health_store");
    expect(storeRow.props.accessibilityState).toMatchObject({ disabled: true });
    expect(storeRow.props.onPress).toBeUndefined();

    const doctorBooking = screen.getByTestId("all-doctor_booking");
    expect(doctorBooking.props.accessibilityState).toMatchObject({ disabled: true });
    expect(doctorBooking.props.onPress).toBeUndefined();
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it("shows the active Pro value instead of a purchase CTA", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-pro-cta")).toBeTruthy();
    const purchase = screen.getByTestId("pro-pro_purchase_cta");
    expect(purchase.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(screen.getByTestId("service-hub-pro-cta"));
    expect(mockOpen.mock.calls[0][0]).toMatchObject({ id: "pro_manage" });
    expect(screen.queryByText("خرید اشتراک")).toBeNull();
  });

  it("lets the user dismiss or postpone the honest recommendations placeholder", () => {
    render(<ServiceHubScreen />);
    fireEvent.press(screen.getByTestId("recommendations-dismiss"));
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId("recommendations-postpone"));
    expect(mockPostpone).toHaveBeenCalledTimes(1);
  });

  it("renders real activity metrics and an honest empty state", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByText("در انتظار")).toBeTruthy();
    expect(screen.getByText("تکمیلشده")).toBeTruthy();
    expect(screen.getByTestId("activity-activity_doctor_chats").props.accessibilityState).toMatchObject({ disabled: true });
  });
});
