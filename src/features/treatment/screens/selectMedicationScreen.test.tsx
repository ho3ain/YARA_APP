import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { Routes } from "@/src/navigation/routes";
import { SelectMedicationScreen } from "./SelectMedicationScreen";
import { MedicationSearchItem } from "../components/MedicationSearchItem";

const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockTheme = lightTheme;
let mockState: { data?: { items: typeof mockItems }; isLoading: boolean; isError: boolean };
const mockItems = [
  { medication_id: "a", name: "استامینوفن", dosage_form: "TABLET", strength: "500 mg", generic_name: "ACETAMINOPHEN" },
  { medication_id: "b", name: "زینک", dosage_form: "OINTMENT", strength: "10%", generic_name: "ZINC OXIDE" },
];
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockBack }),
  useRoute: () => ({ params: {} }),
}));
jest.mock("../hooks/useMedications", () => ({ useMedicationCatalog: () => mockState }));
jest.mock("@/src/components/ui/AppIcon", () => {
  const R = require("react"); const { Text } = require("react-native");
  return { AppIcon: ({ name }: { name: string }) => R.createElement(Text, { testID: `icon-${name}` }) };
});

beforeEach(() => {
  jest.useFakeTimers(); mockNavigate.mockClear(); mockBack.mockClear(); mockTheme = lightTheme;
  mockState = { data: { items: mockItems }, isLoading: false, isError: false };
});
afterEach(() => jest.useRealTimers());
function search(text: string) {
  fireEvent.changeText(screen.getByPlaceholderText("نام دارو را جست‌وجو کنید"), text);
  act(() => jest.advanceTimersByTime(401));
}

describe("medication picker", () => {
  it("shows a back header, clears text via X, and never closes the page when clearing", () => {
    render(<SelectMedicationScreen />);
    expect(screen.getByText("انتخاب دارو")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("بازگشت")); expect(mockBack).toHaveBeenCalledTimes(1);
    search("استامینوفن");
    fireEvent.press(screen.getByLabelText("پاک کردن جستجو"));
    expect(screen.getByPlaceholderText("نام دارو را جست‌وجو کنید").props.value).toBe("");
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
  it("puts custom entry before results and preserves the actual selection payload", () => {
    const { toJSON } = render(<SelectMedicationScreen />);
    search("استامینوفن");
    const texts: string[] = [];
    const visit = (node: unknown): void => {
      if (typeof node === "string") texts.push(node);
      else if (Array.isArray(node)) node.forEach(visit);
      else if (node && typeof node === "object") visit((node as { children?: unknown }).children);
    };
    visit(toJSON());
    expect(texts.indexOf("ثبت با نام دلخواه")).toBeGreaterThanOrEqual(0);
    expect(texts.indexOf("ثبت با نام دلخواه")).toBeLessThan(texts.indexOf("استامینوفن · قرص · 500 mg"));
    fireEvent.press(screen.getByLabelText(/استامینوفن.*قرص.*500 mg/));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MedicationRecipient, { medicationId: "a", medicationName: "استامینوفن", isCustom: false, medicationUnitLabel: "قرص", medicationDosageForm: "TABLET" });
    fireEvent.press(screen.getByLabelText("ثبت با نام دلخواه"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MedicationRecipient, { medicationId: undefined, medicationName: "استامینوفن", isCustom: true });
  });
  it("offers the exact typed name when no results exist", () => {
    mockState = { data: { items: [] }, isLoading: false, isError: false };
    render(<SelectMedicationScreen />); search("نام ناشناخته");
    expect(screen.getByText("«نام ناشناخته» پیدا نشد")).toBeTruthy();
    expect(screen.getByTestId("medication-empty-illustration-slot", { includeHiddenElements: true })).toBeTruthy();
    fireEvent.press(screen.getByLabelText("ثبت با نام دلخواه"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MedicationRecipient, { medicationId: undefined, medicationName: "نام ناشناخته", isCustom: true });
  });
  it("does not claim not-found on a network error and keeps manual entry", () => {
    mockState = { isLoading: false, isError: true };
    render(<SelectMedicationScreen />); search("دارو");
    expect(screen.getByText(/خطایی در جست‌وجو/)).toBeTruthy();
    expect(screen.queryByText(/پیدا نشد/)).toBeNull();
    expect(screen.getByLabelText("ثبت با نام دلخواه")).toBeTruthy();
  });
  it("does not show stale no-results while the next query is being debounced", () => {
    mockState = { data: { items: [] }, isLoading: false, isError: false };
    render(<SelectMedicationScreen />); search("اول");
    fireEvent.changeText(screen.getByPlaceholderText("نام دارو را جست‌وجو کنید"), "دوم");
    expect(screen.queryByText("«اول» پیدا نشد")).toBeNull();
    expect(screen.queryByText("«دوم» پیدا نشد")).toBeNull();
  });
});

describe("catalogue rows", () => {
  it.each([lightTheme, darkTheme])("render accurate names, strength, form and alternating token surfaces", (theme) => {
    mockTheme = theme;
    const { getByText, getByLabelText, getByTestId } = render(<MedicationSearchItem item={mockItems[1]} searchQuery="" alternate onPress={() => {}} />);
    expect(getByText("زینک · پماد · 10%")).toBeTruthy();
    expect(getByText("ZINC OXIDE")).toBeTruthy();
    expect(getByTestId("icon-TubeLotion")).toBeTruthy();
    expect(getByTestId("icon-ChevronRight")).toBeTruthy();
    expect(StyleSheet.flatten(getByLabelText(/زینک/).props.style).backgroundColor).toBe(theme.colors.background.tinted);
  });
});
