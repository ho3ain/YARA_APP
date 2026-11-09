/**
 * SupportScreen — the premium Support tab home.
 *
 * Pinned owner decisions: a centred title with NO subtitle; two editorial
 * role cards (one image + one text, doctor honestly badged «به زودی»); four
 * square activity buttons wired to REAL mounted routes; a settings-style
 * «خدمات بیشتر» group with «مشاوره» moved here, «پشتیبانی» opening the full
 * help center and «فروشگاه» disabled with «به زودی». No entitlement summary
 * and no stale «وضعیت اعتبارها در دسترس نیست» state on this page.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { SupportScreen } from "./SupportScreen";

const mockRefNavigate = jest.fn();
let mockIsConnected = { current: true };
let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
    getCurrentRoute: () => undefined,
    addListener: () => () => {},
  }),
  useNavigation: () => ({
    navigate: jest.fn(),
    getState: () => ({ index: 0 }),
  }),
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockIsConnected.current,
    isInternetReachable: mockIsConnected.current,
  }),
}));

function signIn(role: "patient" | "caregiver") {
  useAccountStore.setState({
    accountInfo: {
      userId: role === "patient" ? "u-1" : "u-2",
      email: role === "patient" ? "sara@example.com" : "max@example.com",
      role,
    },
  });
}

function renderScreen() {
  return render(<SupportScreen />);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockIsConnected = { current: true };
  signIn("patient");
});

describe("Support hub — header", () => {
  it("shows a centred «پشتیبانی» title and NO subtitle", () => {
    renderScreen();

    // Header title + the «پشتیبانی» service row.
    expect(screen.getAllByText("پشتیبانی").length).toBeGreaterThanOrEqual(2);
    expect(
      screen.queryByText("هر سوالی دارید، از همینجا شروع کنید."),
    ).toBeNull();
    expect(screen.queryByText("مرکز کمک و ارتباط")).toBeNull();
  });

  it("never renders the old entitlement gateway or its stale error copy", () => {
    renderScreen();

    expect(screen.queryByTestId("consultation-gateway-card")).toBeNull();
    expect(screen.queryByTestId("consultation-gateway-cta")).toBeNull();
    expect(screen.queryByText("مشاوره و خدمات")).toBeNull();
  });
});

describe("Support hub — row 1: editorial role cards", () => {
  it("renders exactly two role cards with one image and one text each", () => {
    renderScreen();

    expect(screen.getByTestId("support-role-pharmacist")).toBeTruthy();
    expect(screen.getByTestId("support-role-doctor")).toBeTruthy();
    expect(screen.getByText("داروساز")).toBeTruthy();
    expect(screen.getByText("پزشک")).toBeTruthy();
    // Doctor consultation is structure-ready but disabled by owner decision.
    // Doctor card badge + disabled store row badge.
    expect(screen.getAllByText("به زودی").length).toBeGreaterThanOrEqual(2);
  });
});

describe("Support hub — row 2: activity tiles", () => {
  it("shows the four activity titles under «فعالیتها»", () => {
    renderScreen();

    expect(screen.getByText("فعالیتها")).toBeTruthy();
    expect(screen.getByText("گفتگوهای من")).toBeTruthy();
    expect(screen.getByText("درخواست‌های من")).toBeTruthy();
    expect(screen.getByText("همراهان من")).toBeTruthy();
    expect(screen.getByText("علاقه\u200cمندیها")).toBeTruthy();
  });

  it("routes every tile to a REAL mounted destination", () => {
    renderScreen();

    fireEvent.press(screen.getByTestId("support-activity-conversations"));
    expect(mockRefNavigate).toHaveBeenCalledWith(
      Routes.Support.Tickets,
      undefined,
    );

    fireEvent.press(screen.getByTestId("support-activity-requests"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Consultation, {
      screen: Routes.Consultation.Cases,
    });

    fireEvent.press(screen.getByTestId("support-activity-companions"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.CareNetwork, {
      screen: Routes.CareNetwork.Home,
    });

    fireEvent.press(screen.getByTestId("support-activity-favorites"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Content, {
      screen: Routes.Content.Saved,
    });
  });
});

describe("Support hub — row 3: خدمات بیشتر", () => {
  it("shows the settings-style service group with three rows", () => {
    renderScreen();

    expect(screen.getByText("خدمات بیشتر")).toBeTruthy();
    expect(screen.getByTestId("support-service-consultation")).toBeTruthy();
    expect(screen.getByTestId("support-service-help")).toBeTruthy();
    expect(screen.getByTestId("support-service-store")).toBeTruthy();
  });

  it("moves «مشاوره» here and opens the consultation stack", () => {
    renderScreen();

    fireEvent.press(screen.getByTestId("support-service-consultation"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Consultation, {
      screen: Routes.Consultation.Home,
    });
  });

  it("«پشتیبانی» opens the full help center", () => {
    renderScreen();

    fireEvent.press(screen.getByTestId("support-service-help"));
    expect(mockRefNavigate).toHaveBeenCalledWith(
      Routes.Support.Center,
      undefined,
    );
  });

  it("«فروشگاه» is disabled, badged «به زودی» and never navigates", () => {
    renderScreen();

    const row = screen.getByTestId("support-service-store");
    expect(row.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(row);
    expect(mockRefNavigate).not.toHaveBeenCalled();
  });

  it("consultation stays patient-only with an honest reason", () => {
    signIn("caregiver");
    renderScreen();

    const row = screen.getByTestId("support-service-consultation");
    expect(row.props.accessibilityState).toMatchObject({ disabled: true });
    expect(
      screen.getByText("این بخش با حساب بیمار در دسترس است."),
    ).toBeTruthy();
  });
});

describe("Support hub — offline", () => {
  it("shows a slim offline note without blocking the hub", () => {
    mockIsConnected = { current: false };
    renderScreen();

    expect(
      screen.getByText("آفلاین هستید؛ بخشهای آنلاین پس از اتصال در دسترساند."),
    ).toBeTruthy();
    expect(screen.getByTestId("support-role-pharmacist")).toBeTruthy();
  });
});
