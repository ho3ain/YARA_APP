import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SalamatError } from "@/src/lib/api/errors";
import { ProviderRegistrationScreen } from "./ProviderRegistrationScreen";
import { providerRegistrationApi, type ProviderApplication } from "./providerRegistrationApi";

jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: ({ children }: { children: React.ReactNode }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockUser = { user_id: "owner", role: "doctor" };
jest.mock("@/src/app/state/authStore", () => ({ useAuthStore: (select: (s: unknown) => unknown) => select({ user: mockUser }) }));
jest.mock("expo-camera", () => ({ CameraView: "CameraView", useCameraPermissions: () => [{ granted: false }, jest.fn()] }));
jest.mock("./providerRegistrationApi", () => ({
  ...jest.requireActual("./providerRegistrationApi"),
  providerRegistrationApi: { initialize: jest.fn(), read: jest.fn(), save: jest.fn(), submit: jest.fn(), upload: jest.fn() },
}));
const api = jest.mocked(providerRegistrationApi);
function snapshot(state = "DRAFT", version = 0): ProviderApplication {
  return { application_id: "app", provider_type: "doctor", state, version, revision: 0, approved_revision: null, eligibility_status: "pending", draft: { first_name: "نام آزمایشی", last_name: "آزمایشی", license_number: "TEST", claims: [] }, reviews: [] };
}
async function ready(state = "DRAFT") {
  api.initialize.mockResolvedValue(snapshot(state)); api.read.mockResolvedValue(snapshot(state));
  const result = render(<ProviderRegistrationScreen />);
  await screen.findByDisplayValue("نام آزمایشی");
  return result;
}
beforeEach(() => {
  jest.clearAllMocks(); mockUser = { user_id: "owner", role: "doctor" };
});
it("loads the actual owner draft and saves its server CAS version without authority flags", async () => {
  await ready();
  fireEvent.changeText(screen.getByLabelText("نام"), "اصلاح آزمایشی");
  api.save.mockResolvedValue({ ...snapshot("DRAFT", 1), draft: { ...snapshot().draft, first_name: "اصلاح آزمایشی" } });
  fireEvent.press(screen.getByText("ذخیره پیش‌نویس در سرور"));
  await waitFor(() => expect(api.save).toHaveBeenCalledWith(0, { ...snapshot().draft, first_name: "اصلاح آزمایشی" }));
  await screen.findByText("پیش‌نویس در سرور ذخیره شد.");
  expect(api.submit).not.toHaveBeenCalled();
});
it("locks an uncertain conflict, retains input and never automatically replays a save", async () => {
  await ready(); api.save.mockRejectedValue(new SalamatError("CONFLICT", "STALE", 409));
  fireEvent.changeText(screen.getByLabelText("نام"), "نسخه محلی");
  fireEvent.press(screen.getByText("ذخیره پیش‌نویس در سرور"));
  await screen.findByText(/نسخه پرونده تغییر کرده است/);
  expect(screen.getByDisplayValue("نسخه محلی")).toBeTruthy();
  fireEvent.press(screen.getByText("ذخیره پیش‌نویس در سرور"));
  expect(api.save).toHaveBeenCalledTimes(1);
});
it("shows correction reasons and explicitly submits the saved CAS revision after confirmation", async () => {
  api.initialize.mockResolvedValue(snapshot("NEEDS_CORRECTION", 4));
  api.read.mockResolvedValue({ ...snapshot("NEEDS_CORRECTION", 4), reviews: [{ review_id: "review", revision: 1, new_state: "NEEDS_CORRECTION", reason: "تصویر ناخواناست", created_at: "2026-11-09" }] });
  api.submit.mockResolvedValue(snapshot("SUBMITTED", 5));
  const alert = jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => { buttons?.find((b) => b.text === "ارسال")?.onPress?.(); });
  render(<ProviderRegistrationScreen />);
  await screen.findByDisplayValue("نام آزمایشی");
  fireEvent.press(screen.getByText("بازبینی و وضعیت"));
  expect(screen.getByText("تصویر ناخواناست")).toBeTruthy();
  fireEvent.press(screen.getByText("ارسال مجدد برای بررسی"));
  await waitFor(() => expect(api.submit).toHaveBeenCalledWith(4));
  alert.mockRestore();
});
it("does not permit editing a submitted application", async () => {
  await ready("SUBMITTED");
  expect(screen.getByLabelText("نام").props.editable).toBe(false);
  fireEvent.press(screen.getByText("ذخیره پیش‌نویس در سرور"));
  expect(api.save).not.toHaveBeenCalled();
});
it("unmounts private drafts on account switch and ignores a stale in-flight owner response", async () => {
  let resolveOld!: (value: ProviderApplication) => void;
  api.initialize.mockResolvedValue(snapshot());
  api.read.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
  const view = render(<ProviderRegistrationScreen />);
  await waitFor(() => expect(api.read).toHaveBeenCalledTimes(1));
  mockUser = { user_id: "next", role: "pharmacist" };
  api.read.mockResolvedValue({ ...snapshot(), draft: { ...snapshot().draft, first_name: "حساب بعدی" } });
  view.rerender(<ProviderRegistrationScreen />);
  await screen.findByDisplayValue("حساب بعدی");
  await act(async () => { resolveOld(snapshot()); });
  expect(screen.queryByDisplayValue("نام آزمایشی")).toBeNull();
});
it("does not initialize professional registration for a patient account", () => {
  mockUser = { user_id: "patient", role: "patient" };
  render(<ProviderRegistrationScreen />);
  expect(screen.getByText(/این بخش فقط/)).toBeTruthy();
  expect(api.initialize).not.toHaveBeenCalled();
});
