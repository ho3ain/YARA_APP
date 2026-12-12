import React from "react";
import { fireEvent, render as rtlRender, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { ReminderRecipientScreen } from "./ReminderRecipientScreen";
const mockTheme = lightTheme;
const mockNavigate = jest.fn();
let mockAccount: any;
let mockRoute: any;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/app/state/accountStore", () => ({ useAccountStore: (selector: (s: any) => unknown) => selector(mockAccount) }));
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn(), setParams: jest.fn() }), useRoute: () => mockRoute };
});

function render(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  return rtlRender(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}
beforeEach(() => { mockNavigate.mockClear(); mockAccount = { selfPatient: { patient_id: "uuid", first_name: "سارا", last_name: "محمدی" }, activePerson: { id: "uuid", type: "self" } }; mockRoute = { params: { measurementDetails: { definitionId: "d", displayName: "وزن", unitCode: "kg" }, activityDetails: { displayName: "آب", customName: "آب" }, symptomDetails: { displayName: "حال", symptomId: "m" } } }; });
it.each([["measurement", "measurementDetails"], ["activity", "activityDetails"], ["mood", "symptomDetails"]] as const)("shares recipient design, resolves self and carries %s details", (flow, key) => {
  render(<ReminderRecipientScreen flow={flow} />);
  expect(screen.getByText("انتخاب دریافت کننده")).toBeTruthy();
  expect(screen.getByLabelText("سارا محمدی (خودم)").props.accessibilityState.checked).toBe(true);
  expect(screen.getByLabelText("پیشرفت ثبت یادآور")).toBeTruthy();
  fireEvent.press(screen.getByText("ادامه"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Reminder.Pattern, { targetType: flow, [key]: mockRoute.params[key], recipientId: "me", recipientName: "سارا محمدی" });
});
it("never replaces a different active patient with self", () => {
  mockAccount.activePerson = { id: "other", type: "patient" };
  render(<ReminderRecipientScreen flow="measurement" />);
  expect(screen.getByRole("button", { name: "ادامه" }).props.accessibilityState.disabled).toBe(true);
});
it("explains that a locally added recipient cannot yet be submitted to the server", () => {
  mockRoute.params.newRecipient = { id: "care-recipient-123", name: "مادر", avatarColor: "green", isMe: false };
  render(<ReminderRecipientScreen flow="activity" />);
  expect(screen.getByText(/فقط در این دستگاه ساخته شده/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "ادامه" }).props.accessibilityState.disabled).toBe(true);
});
it("starts the general mood flow without requiring a selected symptom", () => {
  mockRoute = { params: undefined };
  render(<ReminderRecipientScreen flow="mood" />);
  fireEvent.press(screen.getByText("ادامه"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Reminder.Pattern, { targetType: "mood", symptomDetails: undefined, recipientId: "me", recipientName: "سارا محمدی" });
});
