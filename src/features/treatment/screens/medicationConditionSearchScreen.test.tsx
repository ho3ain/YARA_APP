import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { MedicationConditionSearchScreen } from "./MedicationConditionSearchScreen";
import { lightTheme as mockTheme } from "@/src/theme/light";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
const mockBack = jest.fn();
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: mockBack }) }));
jest.mock("../hooks/useMedications", () => ({ useMedicalConditions: (q: string) => ({ data: q ? [{ condition_id: "id-1", name: "سردرد" }] : [], isLoading: false, isError: false }) }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaView: require("react-native").View }));
beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); act(() => useMedicationWizardStore.getState().resetWizard()); });
afterEach(() => jest.useRealTimers());
it("searches the condition catalog and returns the selected real ID", () => {
  render(<MedicationConditionSearchScreen />);
  fireEvent.changeText(screen.getByPlaceholderText("جستجوی بیماری یا شرایط..."), "سر");
  act(() => { jest.advanceTimersByTime(400); });
  fireEvent.press(screen.getByLabelText("سردرد"));
  expect(useMedicationWizardStore.getState().draft.condition).toEqual({ state: "CATALOG", conditionId: "id-1", conditionName: "سردرد" });
  expect(mockBack).toHaveBeenCalledTimes(1);
});
it("allows an explicit custom condition without inventing a catalog ID", () => {
  render(<MedicationConditionSearchScreen />);
  fireEvent.changeText(screen.getByPlaceholderText("جستجوی بیماری یا شرایط..."), "علت شخصی");
  fireEvent.press(screen.getByText("ثبت علت نوشته‌شده"));
  expect(useMedicationWizardStore.getState().draft.condition).toEqual({ state: "OTHER", conditionCustom: "علت شخصی" });
  expect(mockBack).toHaveBeenCalledTimes(1);
});
