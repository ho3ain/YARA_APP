import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lightTheme } from "@/src/theme/light";
import { InjectionSiteMap } from "./InjectionSiteMap";
import { usePatientInjectionHistoryStore } from "../state/patientInjectionHistoryStore";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe("InjectionSiteMap Component", () => {
  beforeEach(() => {
    usePatientInjectionHistoryStore.getState().resetForTests();
  });

  it("renders front view with tabs and rotation guide legend", () => {
    renderWithQueryClient(<InjectionSiteMap />);
    expect(screen.getByText("نمای روبرو (جلو)")).toBeTruthy();
    expect(screen.getByText("نمای پشت")).toBeTruthy();
    expect(screen.getByText("راهنمای سابقه محل تزریق:")).toBeTruthy();
  });

  it("switches between front view and back view", () => {
    renderWithQueryClient(<InjectionSiteMap />);
    fireEvent.press(screen.getByLabelText("نمای پشت"));
    expect(screen.getByText("نمای پشت")).toBeTruthy();
  });

  it("shows details when a site is selected", () => {
    renderWithQueryClient(
      <InjectionSiteMap
        selectedSiteId="abdomen_right_upper"
        onSelectSite={jest.fn()}
      />,
    );
    expect(screen.getByText("شکم (بالا راست)")).toBeTruthy();
    expect(screen.getAllByText(/بدون سابقه/).length).toBeGreaterThan(0);
  });
});
