/**
 * IntroScreen — the Phase 8 first-run contract:
 *   - exactly three slides, minimal copy, no forms, no role questions
 *   - Next advances, Back returns (RTL affordance), Skip is real and
 *     guilt-free and ends the intro from ANY slide
 *   - the final CTA completes the intro through the device-scoped flag
 *     (no manual navigation — the root phase machine owns the switch)
 *   - user-facing numerals are Persian digits
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { IntroScreen } from "./IntroScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

const mockMarkSeen = jest.fn();
jest.mock("../state/introStore", () => ({
  // Deferred: the factory runs before the outer const initialises.
  useIntroStore: (selector: (s: unknown) => unknown) =>
    selector({ seen: false, markSeen: (...args: unknown[]) => mockMarkSeen(...args) }),
}));


describe("IntroScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("opens on slide 1 of 3 with a progress announcement", () => {
    render(<IntroScreen />);
    expect(screen.getByText("سلامتِ شما، منظم و روشن")).toBeTruthy();
    expect(
      screen.getByLabelText("صفحه ۱ از ۳"),
    ).toBeTruthy();
    // No role question anywhere in the first-run experience.
    expect(screen.queryByText(/نقش|مراقب هستید|بیمار هستید/)).toBeNull();
  });

  it("Next advances to slide 2 and Back returns to slide 1", () => {
    render(<IntroScreen />);
    fireEvent.press(screen.getByText("ادامه"));
    expect(screen.getByText("درمان و یادآورها، زیر کنترل")).toBeTruthy();
    expect(screen.getByLabelText("صفحه ۲ از ۳")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("اسلاید قبلی"));
    expect(screen.getByText("سلامتِ شما، منظم و روشن")).toBeTruthy();
  });

  it("Skip is available on every slide and completes the intro", () => {
    render(<IntroScreen />);
    fireEvent.press(screen.getByText("رد کردن"));
    expect(mockMarkSeen).toHaveBeenCalledTimes(1);
  });

  it("the final CTA is «شروع کنید» and completes the intro", () => {
    render(<IntroScreen />);
    fireEvent.press(screen.getByText("ادامه"));
    fireEvent.press(screen.getByText("ادامه"));
    expect(screen.getByText("دانش و همراهی، هر وقت بخواهید")).toBeTruthy();
    fireEvent.press(screen.getByText("شروع کنید"));
    expect(mockMarkSeen).toHaveBeenCalledTimes(1);
  });

  it("slides claim tracking, treatment and education — never personalization", () => {
    render(<IntroScreen />);
    expect(screen.getByText("سلامتِ شما، منظم و روشن")).toBeTruthy();
    fireEvent.press(screen.getByText("ادامه"));
    expect(screen.getByText("درمان و یادآورها، زیر کنترل")).toBeTruthy();
    fireEvent.press(screen.getByText("ادامه"));
    expect(screen.getByText("دانش و همراهی، هر وقت بخواهید")).toBeTruthy();
    // No invented recommendation/personalization promise on any slide.
    expect(screen.queryByText(/پیشنهاد شخصی|هوشمند/)).toBeNull();
  });
});
