import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { InjectionSiteMap } from "./InjectionSiteMap";
import { usePatientInjectionHistoryStore } from "../state/patientInjectionHistoryStore";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("InjectionSiteMap Component", () => {
  beforeEach(() => {
    usePatientInjectionHistoryStore.getState().resetForTests();
  });

  it("renders front view with tabs and rotation guide legend", () => {
    render(<InjectionSiteMap />);
    expect(screen.getByText("نمای روبرو (جلو)")).toBeTruthy();
    expect(screen.getByText("نمای پشت")).toBeTruthy();
    expect(screen.getByText("راهنمای سابقه محل تزریق:")).toBeTruthy();
  });

  it("switches between front view and back view", () => {
    render(<InjectionSiteMap />);
    fireEvent.press(screen.getByLabelText("نمای پشت"));
    expect(screen.getByText("نمای پشت")).toBeTruthy();
  });

  it("shows details when a site is selected", () => {
    render(
      <InjectionSiteMap
        selectedSiteId="abdomen_right_upper"
        onSelectSite={jest.fn()}
      />,
    );
    expect(screen.getByText("شکم (بالا راست)")).toBeTruthy();
    expect(screen.getAllByText(/بدون سابقه/).length).toBeGreaterThan(0);
  });
});
