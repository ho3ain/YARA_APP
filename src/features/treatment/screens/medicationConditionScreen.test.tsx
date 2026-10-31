import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { MedicationConditionScreen } from "./MedicationConditionScreen";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import { Routes } from "@/src/navigation/routes";
const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate, goBack: mockBack }) }));
jest.mock("../hooks/useMedications", () => ({ useCatalogMedicationIndications: (_id?: string) => ({ data: [{ condition_id: "id-1", name: "سردرد" }, { condition_id: "id-2", name: "میگرن" }], isLoading: false, isError: false }) }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaView: require("react-native").View }));
beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); mockTheme = lightTheme; act(() => { useMedicationWizardStore.getState().resetWizard(); useMedicationWizardStore.getState().startWizard({ medicationId: "m1", medicationName: "دارو", isCustom: false }); }); });
afterEach(() => jest.useRealTimers());
it("starts disabled, offers skip and does not invent a condition", () => {
  render(<MedicationConditionScreen />);
  expect(screen.getByText("علت مصرف دارو")).toBeTruthy();
  fireEvent.press(screen.getByText("افزودن"));
  expect(mockNavigate).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText("رد کردن"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Reminder.MedicationReview);
  expect(useMedicationWizardStore.getState().draft.condition).toEqual({ state: "PREFER_NOT_TO_SAY" });
});
it("shows medication indications without a search field and keeps a selected condition", () => {
  const rendered = render(<MedicationConditionScreen />);
  expect(screen.queryByPlaceholderText("جستجوی بیماری یا شرایط...")).toBeNull();
  expect(screen.getByTestId("condition-image-slot", { includeHiddenElements: true })).toBeTruthy();
  fireEvent.press(screen.getByLabelText("سردرد"));
  expect(screen.getByLabelText("سردرد").props.accessibilityState.checked).toBe(true);
  fireEvent.press(screen.getByText("افزودن"));
  expect(useMedicationWizardStore.getState().draft.condition).toMatchObject({ state: "CATALOG", conditionId: "id-1", conditionName: "سردرد" });
  rendered.unmount(); render(<MedicationConditionScreen />);
  expect(screen.getByLabelText("سردرد").props.accessibilityState.checked).toBe(true);
});
it("opens a separate search screen and preserves skip semantics in dark mode", () => {
  mockTheme = darkTheme;
  render(<MedicationConditionScreen />);
  fireEvent.press(screen.getByLabelText("سایر"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MedicationConditionSearch);
  fireEvent.press(screen.getByLabelText("رد کردن"));
  expect(useMedicationWizardStore.getState().draft.condition).toEqual({ state: "PREFER_NOT_TO_SAY" });
});
it("skipping an edit restores the previously saved condition", () => {
  act(() => {
    const state = useMedicationWizardStore.getState();
    state.loadDraftForLocalReminder("saved", { ...state.draft, condition: { state: "OTHER", conditionCustom: "ثبت‌شده" } });
  });
  render(<MedicationConditionScreen />);
  fireEvent.press(screen.getByLabelText("سردرد"));
  fireEvent.press(screen.getByLabelText("رد کردن"));
  expect(useMedicationWizardStore.getState().draft.condition).toEqual({ state: "OTHER", conditionCustom: "ثبت‌شده" });
});
