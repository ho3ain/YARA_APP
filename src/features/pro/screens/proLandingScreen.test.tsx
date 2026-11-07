/**
 * The Pro landing page, as the Profile hub reaches it.
 *
 * The page must hold three things and nothing else: what Pro is, the account's
 * real entitlement state, and the fact that this build sells nothing. The last
 * one is the important assertion — the test fails the moment someone adds a
 * price, a «پرداخت» button or a fake expiry to this screen.
 */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { ProLandingScreen } from "./ProLandingScreen";
import { useProStore } from "../state/proStore";

const mockGoBack = jest.fn();
let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockRefNavigate = jest.fn();
jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: (...args: unknown[]) => mockRefNavigate(...args), goBack: jest.fn() },
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: () => mockGoBack(),
    setOptions: jest.fn(),
    getState: () => ({ index: 1 }),
  }),
}));

describe("the Pro landing page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTheme = lightTheme;
    useProStore.getState().clearEntitlement();
  });

  it("says what Pro is, and that nothing can be bought here", () => {
    render(<ProLandingScreen />);

    expect(screen.getByText("یارا پرو")).toBeTruthy();
    expect(screen.getByText(/لایهٔ افزودهٔ یارا/)).toBeTruthy();
    expect(screen.getByText("خرید اشتراک در این نسخه فعال نیست")).toBeTruthy();
    // One paragraph, both sentences: the second tells the reader this page is the
    // place the purchase path will appear, so nothing is hidden in a settings menu.
    expect(screen.getByText(/امکان خرید یا تمدید پرداختی وجود ندارد/)).toBeTruthy();
  });

  it("renders navigation actions only — and none is a purchase", () => {
    render(<ProLandingScreen />);

    // Both actions are navigation: a bridge to the REAL plans screen and the
    // way back. Neither may promise a payment the owner has not configured.
    expect(screen.getByTestId("pro-open-real-plans")).toBeTruthy();
    fireEvent.press(screen.getByTestId("pro-open-real-plans"));
    expect(mockRefNavigate).toHaveBeenCalledWith("Root.Consultation", {
      screen: "Consultation.Plans",
    });
    expect(screen.getAllByText("بازگشت به حساب کاربری")).toHaveLength(1);
    const rendered = JSON.stringify(screen.toJSON());
    for (const forbidden of ["قیمت", "پرداخت کنید", "تهیه اشتراک", "تومان"]) {
      expect(rendered).not.toContain(forbidden);
    }

    fireEvent.press(screen.getByText("بازگشت به حساب کاربری"));
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it("shows the real state of the entitlement, not a made-up one", async () => {
    render(<ProLandingScreen />);

    // Unconfigured: the honest phrase, and no date fields to invent.
    expect(screen.getByText("تجربهٔ کامل‌تر با یارا پرو")).toBeTruthy();
    expect(screen.queryByText("اعتبار تا")).toBeNull();

    useProStore.getState().setEntitlement({
      status: "active",
      plan: "پایهٔ سالانه",
      current_period_end: "2026-08-30",
      renews_at: null,
    });
    await waitFor(() => expect(screen.getByText("اشتراک Pro فعال است")).toBeTruthy());

    // A real plan changes what the page *says*: the "nothing to buy" notice is
    // gone and the reported date appears.
    expect(screen.queryByText("خرید اشتراک در این نسخه فعال نیست")).toBeNull();
    expect(screen.getByText("اعتبار تا")).toBeTruthy();
    // A field the provider did not report is not filled in with a placeholder.
    expect(screen.queryByText("تمدید بعدی")).toBeNull();

    // ...but it never invents an action for that plan: the page's one button is
    // still the way out, and the hub's pitch is gone.
    expect(screen.getByText("بازگشت به حساب کاربری")).toBeTruthy();
    expect(screen.queryByText("مشاهده امکانات Pro")).toBeNull();
  });

  it("says the same sentence as the hub card", () => {
    // One model, two surfaces: the copy on the page must be the sentence the
    // Profile card shows, or the two drift apart the first time Pro changes. The
    // card's CTA («مدیریت اشتراک») belongs to the card, so the page keeps its
    // own single action — the way back.
    useProStore.getState().setEntitlement({
      status: "expired",
      plan: "پایهٔ ماهانه",
      current_period_end: "2026-07-01",
      renews_at: null,
    });
    render(<ProLandingScreen />);

    expect(screen.getByText("اشتراک Pro منقضی شده است")).toBeTruthy();
    expect(screen.getByText("طرح پیشین: پایهٔ ماهانه")).toBeTruthy();
    expect(screen.queryByText("تمدید اشتراک")).toBeNull();
    expect(screen.getByText("بازگشت به حساب کاربری")).toBeTruthy();
  });

  it("frames the benefit list as design intent, not as an owned entitlement", () => {
    render(<ProLandingScreen />);

    // The lead line lives here, on the page with room for a sentence. It says
    // what Pro is being built around — never that this account owns it.
    expect(screen.getByText("Pro روی این سه محور طراحی می‌شود:")).toBeTruthy();
    expect(screen.getByText("بینش بیشتر دربارهٔ روند درمان")).toBeTruthy();
    // And the page still sells nothing: no price, no checkout verb.
    for (const forbidden of ["قیمت", "تومان", "پرداخت کنید", "تهیه اشتراک"]) {
      expect(JSON.stringify(screen.toJSON())).not.toContain(forbidden);
    }
  });

  it("stops pitching once there is a plan to report", () => {
    useProStore.getState().setEntitlement({
      status: "active",
      plan: "پایهٔ سالانه",
      current_period_end: "2026-08-30",
      renews_at: "2027-08-30",
    });
    render(<ProLandingScreen />);

    expect(screen.getByText("اعتبار تا")).toBeTruthy();
    // A paying account is not shown a pitch or a benefit list.
    expect(screen.queryByText("Pro روی این سه محور طراحی می‌شود:")).toBeNull();
    expect(screen.queryByText("بینش بیشتر دربارهٔ روند درمان")).toBeNull();
  });
});
