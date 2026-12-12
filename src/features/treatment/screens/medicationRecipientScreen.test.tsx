import React from "react";
import { fireEvent, render as rtlRender, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MedicationRecipientScreen } from "./MedicationRecipientScreen";
import { Routes } from "@/src/navigation/routes";

const mockNavigate = jest.fn(); const mockBack = jest.fn(); const mockSetParams = jest.fn();
const mockStart = jest.fn(); const mockSetRecipient = jest.fn();
let mockAccount: { selfPatient: any; activePerson: any };
let mockRoute: any;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => require("@/src/theme/light").lightTheme }));
jest.mock("@/src/app/state/accountStore", () => ({ useAccountStore: (selector: (state: any) => unknown) => selector(mockAccount) }));
jest.mock("@/src/features/reminder/state/medicationWizardStore", () => ({ useMedicationWizardStore: () => ({ startWizard: mockStart, setRecipient: mockSetRecipient }) }));
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => ({ navigate: mockNavigate, goBack: mockBack, setParams: mockSetParams }), useRoute: () => mockRoute };
});
jest.mock("@/src/components/ui/AppIcon", () => {
  const ReactLocal = require("react"); const { Text } = require("react-native");
  return { AppIcon: ({ name }: { name: string }) => ReactLocal.createElement(Text, { testID: `icon-${name}` }) };
});

function render(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  return rtlRender(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAccount = { selfPatient: { patient_id: "patient-real", first_name: "سارا", last_name: "محمدی", profile_picture_url: "https://example.test/avatar.png" },
    activePerson: { id: "patient-real", type: "self", displayName: "سارا محمدی", permissions: [] } };
  mockRoute = { params: { medicationId: "med-1", medicationName: "استامینوفن", isCustom: false } };
});

describe("medication recipient selection", () => {
  it("shows the shared title/back and the real self name and avatar without a subtitle", () => {
    const { UNSAFE_getAllByType, queryByText } = render(<MedicationRecipientScreen />);
    expect(screen.getByText("انتخاب دریافت کننده")).toBeTruthy();
    expect(screen.getByLabelText("سارا محمدی (خودم)").props.accessibilityState.checked).toBe(true);
    expect(queryByText("من")).toBeNull();
    const images = UNSAFE_getAllByType(require("react-native").Image);
    expect(images.some((image) => image.props.source?.uri === "https://example.test/avatar.png")).toBe(true);
    fireEvent.press(screen.getByLabelText("بازگشت")); expect(mockBack).toHaveBeenCalledTimes(1);
  });
  it("translates the self UUID to the existing self choice without changing the wizard payload", () => {
    render(<MedicationRecipientScreen />);
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ medicationId: "med-1", medicationName: "استامینوفن", isCustom: false }));
    expect(mockSetRecipient).toHaveBeenCalledWith({ patientId: undefined, name: "سارا محمدی", isSelf: true });
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Reminder.Frequency);
  });
  it("does not silently select self for a different active person", () => {
    mockAccount.activePerson = { id: "other-patient", type: "patient", displayName: "فرد دیگر", permissions: [] };
    render(<MedicationRecipientScreen />);
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockStart).not.toHaveBeenCalled();
    expect(screen.getByLabelText("سارا محمدی (خودم)").props.accessibilityState.checked).toBe(false);
  });
  it("retains adding and selecting a returned recipient", () => {
    mockRoute.params.newRecipient = { id: "other", name: "مریم", subtitle: "فرد تحت مراقبت", avatarColor: "#7358E8", isMe: false };
    render(<MedicationRecipientScreen />);
    expect(screen.getByLabelText(/مریم/).props.accessibilityState.checked).toBe(true);
    expect(screen.getByText("فرد تحت مراقبت")).toBeTruthy();
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockSetRecipient).toHaveBeenCalledWith({ patientId: "other", name: "مریم", isSelf: false });
  });
});
