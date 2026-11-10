/**
 * Service Hub screen contract — upgraded from the old premium-hub tests.
 * Pinned: all sections exist, READY features navigate, disabled features never
 * navigate, Pro never invents a purchase, and the owner-requested visual refinements remain intact.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import { ServiceHubScreen } from "./ServiceHubScreen";
import type { ServiceHubData } from "../hooks/useServiceHubData";

const mockOpen = jest.fn();

const mockData: ServiceHubData = {
  isPatient: true,
  isLoading: false,
  isError: false,
  isRefreshing: false,
  isCasesLoading: false,
  isCasesError: false,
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

const initialSubscription = mockData.subscription;
const initialEntitlements = mockData.entitlements;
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
  mockData.cases = [];
  mockData.subscription = initialSubscription;
  mockData.entitlements = initialEntitlements;
  mockData.isLoading = false;
  mockData.isError = false;
  mockData.isCasesLoading = false;
  mockData.isCasesError = false;
});

describe("Services home", () => {
  it("renders the seven sections in the requested order", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-title")).toHaveTextContent("خدمات");
    const ids = [
      "resume",
      "quick",
      "specialist",
      "recommendations",
      "pro",
      "advertisement",
      "activity",
    ].map((id) => `service-hub-${id}`);
    const visited: string[] = [];
    const walk = (node: ReturnType<typeof screen.toJSON>): void => {
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (!node || typeof node !== "object") return;
      if (typeof node.props.testID === "string")
        visited.push(node.props.testID);
      node.children?.forEach((child) => {
        if (typeof child !== "string") walk(child);
      });
    };
    walk(screen.toJSON());
    const positions = ids.map((id) => visited.indexOf(id));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(screen.queryByTestId("service-hub-all")).toBeNull();
  });

  it("has exactly six compact icon/label quick actions", () => {
    render(<ServiceHubScreen />);
    expect(screen.getAllByTestId(/^tile-/)).toHaveLength(6);
    fireEvent.press(screen.getByTestId("tile-quick_pharmacist_consultation"));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: "quick_pharmacist_consultation" }),
    );
  });

  it("keeps all services behind progressive disclosure and unready items disabled", () => {
    render(<ServiceHubScreen />);
    fireEvent.press(screen.getByTestId("service-hub-all-services-link"));
    for (const id of [
      "all_health_store",
      "doctor_booking",
      "pro_purchase_cta",
    ]) {
      const row = screen.getByTestId(`all-${id}`);
      expect(row.props.accessibilityState).toMatchObject({ disabled: true });
      expect(row.props.onPress).toBeUndefined();
    }
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it("uses the top All Services link to reveal the catalog", () => {
    render(<ServiceHubScreen />);
    fireEvent.press(screen.getByTestId("service-hub-all-services-link"));
    expect(screen.getByTestId("service-hub-all")).toBeTruthy();
    fireEvent.press(screen.getByTestId("service-hub-all-services-toggle"));
    expect(screen.queryByTestId("service-hub-all")).toBeNull();
  });

  it("shows an honest empty state instead of a fake active chat", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByText("از اینجا شروع کنیم")).toBeTruthy();
    fireEvent.press(screen.getByTestId("service-hub-resume-cta"));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pharmacist_new_request" }),
    );
  });

  it.each([
    "in_consultation",
    "awaiting_patient",
    "draft",
    "awaiting_payment",
    "awaiting_assignment",
  ])(
    "resumes %s at the existing case detail, never creating another case",
    (status) => {
      mockData.cases = [{ case_id: "real-case-id", status }];
      render(<ServiceHubScreen />);
      fireEvent.press(screen.getByTestId("service-hub-resume-cta"));
      expect(mockOpen).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "resume_case",
          destination: expect.objectContaining({
            params: { caseId: "real-case-id" },
          }),
        }),
      );
    },
  );

  it("does not display an empty resume state while loading", () => {
    mockData.isCasesLoading = true;
    render(<ServiceHubScreen />);
    expect(screen.queryByTestId("service-hub-resume-cta")).toBeNull();
    expect(screen.getByLabelText("در حال دریافت کارهای در جریان")).toBeTruthy();
  });

  it("offers retry instead of pretending failed case reads are empty", () => {
    mockData.isCasesError = true;
    render(<ServiceHubScreen />);
    expect(screen.getByText("دریافت کارهای در جریان ممکن نشد.")).toBeTruthy();
    fireEvent.press(screen.getByText("تلاش مجدد"));
    expect(mockData.refetchAll).toHaveBeenCalled();
    expect(screen.queryByTestId("service-hub-resume-cta")).toBeNull();
  });

  it("shows two specialist cards, but only the real pharmacist route is actionable", () => {
    render(<ServiceHubScreen />);
    const doctor = screen.getByTestId("service-hub-doctor");
    expect(doctor.props.accessibilityState).toEqual({ disabled: true });
    expect(doctor.props.onPress).toBeUndefined();
    fireEvent.press(screen.getByTestId("service-hub-pharmacist"));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pharmacist_new_request" }),
    );
  });

  it("has a horizontal RTL suggestion rail with real destinations", () => {
    render(<ServiceHubScreen />);
    const rail = screen.getByTestId("service-hub-suggestions-rail");
    expect(rail.props.horizontal).toBe(true);
    expect(screen.getAllByTestId(/^suggestion-/)).toHaveLength(3);
    fireEvent.press(screen.getByTestId("suggestion-care_shared_tasks"));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: "care_shared_tasks" }),
    );
    expect(screen.queryByTestId("recommendations-dismiss")).toBeNull();
    expect(screen.queryByTestId("recommendations-postpone")).toBeNull();
  });

  it("renders real Pro quota and opens management, not checkout", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByText("3 / 8")).toBeTruthy();
    expect(screen.getByText(/سهمیهٔ باقی‌مانده: 5/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("service-hub-pro-cta"));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pro_manage" }),
    );
    expect(screen.queryByText("خرید اشتراک")).toBeNull();
  });

  it("reuses profile groups and compact rows for personal access", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-personal-group")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("علاقه‌مندی‌ها"));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: "activity_favorites" }),
    );
  });

  it("supports the dark theme without losing sections or routes", () => {
    mockTheme = darkTheme;
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-resume")).toBeTruthy();
    expect(
      screen.getByTestId("service-hub-advertisement").props.onPress,
    ).toBeUndefined();
  });
});

describe("Services final visual refinements", () => {
  it("uses Today’s centred band and all three real header actions", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("wave-header-title")).toBeTruthy();
    expect(screen.queryByText("برای حال بهتر، کنار شما هستیم")).toBeNull();
    fireEvent.press(screen.getByTestId("services-wallet-button"));
    expect(mockOpen).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "quick_wallet" }),
    );
    fireEvent.press(screen.getByTestId("services-profile-button"));
    expect(mockOpen).toHaveBeenLastCalledWith(
      expect.objectContaining({
        id: "header_profile",
        destination: {
          kind: "route",
          route: "Tabs.Profile",
          params: { screen: "Account.Home" },
        },
      }),
    );
    fireEvent.press(screen.getByLabelText(/اعلان‌های خدمات/));
    expect(mockOpen).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "header_notifications" }),
    );
  });

  it("keeps the resume card as one accessible row with an inline Continue affordance", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-resume-cta")).toHaveStyle({
      flexDirection: "row-reverse",
    });
    expect(screen.getByText("ادامه")).toBeTruthy();
    expect(screen.queryByText("همراه سلامت شما")).toBeNull();
    expect(screen.queryByText("در جریان")).toBeNull();
  });

  it("removes quick-tile white shells, but keeps all six touch targets", () => {
    render(<ServiceHubScreen />);
    for (const tile of screen.getAllByTestId(/^tile-/)) {
      expect(tile).not.toHaveStyle({
        backgroundColor: lightTheme.colors.background.surface,
      });
      expect(tile).toHaveStyle({ width: "31%" });
    }
    expect(screen.getByTestId("service-hub-all-services-link")).toBeTruthy();
  });

  it("removes specialist/suggestion captions, eyebrows and dismissal controls", () => {
    render(<ServiceHubScreen />);
    for (const text of [
      "یک قدم نزدیک‌تر به مراقبت بهتر",
      "منتخب خدمات یارا؛ برای کشف راه‌های مراقبت",
      "مشاورهٔ دارویی",
      "برای شما و عزیزانتان",
      "آگاهی و سلامت",
      "فعلاً نه",
      "نمایش نده",
      "فضایی برای معرفی همراهان سلامت",
    ])
      expect(screen.queryByText(text)).toBeNull();
    expect(screen.getAllByTestId(/^suggestion-/)).toHaveLength(3);
  });

  it("makes Pro distinct and gives the active CTA a clear, real destination", () => {
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-pro")).toHaveStyle({
      backgroundColor: lightTheme.colors.accent.surface,
    });
    expect(screen.getByTestId("service-hub-pro-cta")).toHaveTextContent(
      "مدیریت مزایای من",
    );
    fireEvent.press(screen.getByTestId("service-hub-pro-cta"));
    expect(mockOpen).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "pro_manage" }),
    );
  });

  it("offers Pro discovery, not fake checkout, without an active membership", () => {
    mockData.subscription = null;
    mockData.entitlements = null;
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-pro-cta")).toHaveTextContent(
      "کشف امکانات یارا پرو",
    );
    expect(
      screen.getByText("خرید و تمدید پرداختی هنوز فعال نیست."),
    ).toBeTruthy();
    fireEvent.press(screen.getByTestId("service-hub-pro-cta"));
    expect(mockOpen).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "pro_benefits" }),
    );
  });

  it("keeps the final support button connected to the real help center", () => {
    render(<ServiceHubScreen />);
    fireEvent.press(screen.getByTestId("service-hub-support-button"));
    expect(mockOpen).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "quick_help_center" }),
    );
  });

  it("keeps Pro’s high-contrast semantic surface in dark mode", () => {
    mockTheme = darkTheme;
    render(<ServiceHubScreen />);
    expect(screen.getByTestId("service-hub-pro")).toHaveStyle({
      backgroundColor: darkTheme.colors.accent.surface,
    });
    expect(screen.getByTestId("service-hub-pro-cta")).toHaveStyle({
      backgroundColor: darkTheme.colors.accent.onSurface,
    });
  });
});
