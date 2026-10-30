/**
 * Time picker ⇄ Medication Wizard (step 4) integration.
 *
 * The wizard owns `draft.times: string[]` (canonical `"HH:mm"`) and validates it
 * with `isValidTimeHHmm`, so the dialog has to hand back exactly that format —
 * one of the reasons the old 12-hour model broke this screen.
 */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import { MedicationWizardDetailsScreen } from "./MedicationWizardDetailsScreen";

const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  setParams: jest.fn(),
  canGoBack: () => true,
};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: undefined }),
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: () => undefined,
    reset: () => undefined,
    getCurrentRoute: () => undefined,
  }),
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

function seed(overrides: { frequencyMode?: "onceDaily" | "twiceDaily"; times?: string[] }) {
  act(() => {
    const store = useMedicationWizardStore.getState();
    store.resetWizard();
    store.startWizard({
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    });
    store.setRecipient({ patientId: undefined, name: "من", isSelf: true });
    store.setFrequencyMode(overrides.frequencyMode ?? "twiceDaily");
    store.setStartDate("2026-09-01");
    store.setTimes(overrides.times ?? ["09:00", "21:00"]);
  });
}

const times = () => useMedicationWizardStore.getState().draft.times;

describe("editing a dose time", () => {
  it("writes a 24-hour Persian-picked time back into the draft", () => {
    seed({ times: ["09:00", "21:00"] });
    render(<MedicationWizardDetailsScreen />);

    expect(screen.getByText("۰۹:۰۰")).toBeTruthy();
    expect(screen.getByText("۲۱:۰۰")).toBeTruthy();

    fireEvent.press(screen.getByLabelText(/دوز ۲: ۲۱:۰۰/));
    fireEvent.press(screen.getByLabelText("ساعت ۲۲"));
    fireEvent.press(screen.getByLabelText("دقیقهٔ ۱۵"));
    fireEvent.press(screen.getByLabelText("تأیید ساعت"));

    expect(times()).toEqual(["09:00", "22:15"]);
    // The draft is now still valid for step 4, so "ادامه" stays enabled.
    expect(screen.getByText("ادامه")).toBeTruthy();
  });

  it("leaves the draft untouched when the dialog is cancelled", () => {
    seed({ times: ["09:00", "21:00"] });
    render(<MedicationWizardDetailsScreen />);

    fireEvent.press(screen.getByLabelText(/دوز ۱: ۰۹:۰۰/));
    fireEvent.press(screen.getByLabelText("ساعت ۱۳"));
    fireEvent.press(screen.getByLabelText("لغو"));

    expect(times()).toEqual(["09:00", "21:00"]);
  });

  it("keeps an inner-ring (12–23) hour as is", () => {
    seed({ frequencyMode: "onceDaily", times: ["08:00"] });
    render(<MedicationWizardDetailsScreen />);

    fireEvent.press(screen.getByLabelText(/ساعت هر روز: ۰۸:۰۰/));
    fireEvent.press(screen.getByLabelText("ساعت ۲۳"));
    fireEvent.press(screen.getByLabelText("دقیقهٔ ۳۰"));
    fireEvent.press(screen.getByLabelText("تأیید ساعت"));

    expect(times()).toEqual(["23:30"]);
    expect(useMedicationWizardStore.getState().draft.times[0]).toMatch(/^\d{2}:\d{2}$/);
  });

  it("survives a theme switch while open", () => {
    seed({ frequencyMode: "onceDaily", times: ["08:00"] });
    const view = render(<MedicationWizardDetailsScreen />);
    fireEvent.press(screen.getByLabelText(/ساعت هر روز: ۰۸:۰۰/));
    act(() => {
      mockCurrentTheme = darkTheme;
    });
    view.rerender(<MedicationWizardDetailsScreen />);
    expect(screen.getByLabelText("ساعت ۸")).toBeTruthy();
    act(() => {
      mockCurrentTheme = lightTheme;
    });
  });
});
