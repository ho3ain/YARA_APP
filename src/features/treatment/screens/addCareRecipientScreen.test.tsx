import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AddCareRecipientScreen } from "./AddCareRecipientScreen";
import { Routes } from "@/src/navigation/routes";
import { CARE_AVATAR_IDS, CARE_AVATAR_LABELS } from "../avatar/careAvatar";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";

const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => ({ navigate: mockNavigate, goBack: mockBack }), useRoute: () => ({ params: { medicationId: "m1", medicationName: "دارو", isCustom: false, medicationUnit: "tablet", medicationUnitLabel: "قرص" } }) };
});
jest.mock("@/src/components/ui/Sheet", () => {
  const ReactLocal = require("react");
  const { View, Pressable } = require("react-native");
  return { Sheet: ({ visible, onClose, children }: any) => visible ? ReactLocal.createElement(View, { testID: "sheet" }, ReactLocal.createElement(Pressable, { accessibilityLabel: "بستن شیت", onPress: onClose }), children) : null };
});
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }), SafeAreaView: require("react-native").View };
});

beforeEach(() => { jest.clearAllMocks(); mockTheme = lightTheme; });

describe("care recipient creation", () => {
  it("offers twelve labelled distinct choices, immediately updates the draft, and carries it without API work", () => {
    render(<AddCareRecipientScreen />);
    expect(screen.getByText("افزودن فرد تحت مراقبت")).toBeTruthy();
    CARE_AVATAR_IDS.forEach((id) => expect(screen.getByLabelText(CARE_AVATAR_LABELS[id])).toBeTruthy());
    expect(screen.queryByText("تأیید")).toBeNull();
    expect(screen.queryByText("انصراف")).toBeNull();
    fireEvent.press(screen.getByLabelText("گربه"));
    expect(screen.getByLabelText("گربه").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("یاسی ملایم"));
    expect(mockNavigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("بستن شیت"));
    fireEvent.changeText(screen.getByLabelText("نام مستعار"), "  مریم  ");
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MedicationRecipient, expect.objectContaining({
      medicationUnit: "tablet", medicationUnitLabel: "قرص",
      newRecipient: expect.objectContaining({ name: "مریم", avatarPersona: "cat", avatarColor: lightTheme.colors.avatar.lavender }),
    }));
  });
  it("keeps a selection after dismissal and reopening, allows back, and blocks blank names", () => {
    render(<AddCareRecipientScreen />);
    fireEvent.press(screen.getByLabelText("نوزاد"));
    fireEvent.press(screen.getByLabelText("بستن شیت"));
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNavigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("انتخاب آواتار"));
    expect(screen.getByLabelText("نوزاد").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("بازگشت"));
    expect(mockBack).toHaveBeenCalled();
  });
  it("renders the picker under the dark theme", () => {
    mockTheme = darkTheme;
    render(<AddCareRecipientScreen />);
    expect(screen.getByLabelText("خرگوش")).toBeTruthy();
  });
});
