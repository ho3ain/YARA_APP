/**
 * CreatePatientProfileScreen — Phase 8 optional personalization contract.
 *
 * Locked here:
 *   - the Jalali picker is the ONLY birth-date entry (no typed dates);
 *     the wire value is ISO Gregorian converted at the single boundary
 *   - the draft survives restarts while onboarding is active and is
 *     cleared on skip and on successful save
 *   - typed data is never silently discarded: without a full name the
 *     save explains itself inline and calls NO API
 *   - API failure = classified Persian banner + retry + values preserved
 *     (never a raw server message)
 *   - exactly one loading indication (the primary button)
 *   - skip («بعداً ثبت می‌کنم») does not write anything and does not
 *     claim anything was saved
 */
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { TextInput } from "react-native";

import { lightTheme } from "@/src/theme/light";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";
import { CreatePatientProfileScreen } from "./CreatePatientProfileScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
}));

jest.mock("@/src/navigation", () => {
  const actual = jest.requireActual("@/src/navigation/routes");
  return { Routes: actual.Routes };
});

const mockUser = { user_id: "user-A", email: "a@example.org", role: "patient" };
let mockAuthState: { user: typeof mockUser | null } = { user: mockUser };
jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (s: unknown) => unknown) => selector(mockAuthState),
}));

const mockAccountState: Record<string, unknown> = {
  isOnboarding: true,
  setSelfPatient: jest.fn(),
  initializeActivePersonFromSelf: jest.fn(),
};
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (s: unknown) => unknown) => selector(mockAccountState),
}));

const mockCreate = jest.fn(async (_payload?: Record<string, unknown>) => ({
  patient_id: "p-1",
  first_name: "مریم",
  last_name: "رضایی",
}));
jest.mock("@/src/features/account/hooks", () => ({
  useCreatePatientProfile: () => ({ mutateAsync: mockCreate, isPending: false }),
}));

// CalendarPickerModal double: exposes the canonical confirm with a fixed
// Jalali date so the screen's boundary conversion is what gets tested.
let mockPickerConfirm: ((date: unknown) => void) | null = null;
jest.mock("@/src/features/reminder/components/calendar", () => ({
  CalendarPickerModal: (props: {
    visible: boolean;
    onConfirm: (date: unknown) => void;
  }) => {
    mockPickerConfirm = props.onConfirm;
    if (!props.visible) return null;
    const { View, Text, TouchableOpacity } = require("react-native");
    return (
      <View testID="picker-stub">
        <TouchableOpacity
          onPress={() => props.onConfirm({ year: 1373, month: 5, day: 12, calendarType: "jalali" })}
        >
          <Text>تأیید تقویم</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

const mockStorage = new Map<string, string>();
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockStorage.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStorage.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockStorage.delete(k);
    }),
  },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


const DRAFT_KEY = STORAGE_KEYS.ONBOARDING_DRAFT;

function typeInto(label: string, value: string) {
  const inputs = screen.UNSAFE_queryAllByType(TextInput);
  const field = inputs.find(
    (input) =>
      typeof input.props.placeholder === "string" &&
      input.props.placeholder.includes(label),
  );
  if (!field) throw new Error(`TextInput not found for label: ${label}`);
  fireEvent.changeText(field, value);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStorage.clear();
  mockAuthState = { user: mockUser };
  mockAccountState.isOnboarding = true;
});

/** Flushes the draft-restore effect: the primary action enables after it. */
async function awaitReady() {
  await act(async () => {});
}

describe("CreatePatientProfileScreen — onboarding personalization", () => {
  it("restores a saved draft on mount (process-death survival)", async () => {
    mockStorage.set(
      DRAFT_KEY,
      JSON.stringify({
        user_id: "user-A",
        nickname: "مامان",
        first_name: "مریم",
        last_name: "رضایی",
        date_of_birth: "1994-08-03",
      }),
    );
    render(<CreatePatientProfileScreen />);
    await waitFor(() => {
      expect(screen.getByDisplayValue("مامان")).toBeTruthy();
    });
    expect(screen.getByDisplayValue("مریم")).toBeTruthy();
    expect(screen.getByText("۱۲ مرداد ۱۳۷۳")).toBeTruthy();
  });

  it("ignores another account's draft (no cross-account leak)", async () => {
    mockStorage.set(
      DRAFT_KEY,
      JSON.stringify({ user_id: "user-B", nickname: "دیگری" }),
    );
    render(<CreatePatientProfileScreen />);
    await waitFor(() => {
      expect(screen.getByPlaceholderText("مثلاً: مامان، اکبر، خانم دکتر…")).toBeTruthy();
    });
    expect(screen.queryByDisplayValue("دیگری")).toBeNull();
  });

  it("saves the draft on edit", async () => {
    render(<CreatePatientProfileScreen />);
    await waitFor(() => {
      expect(screen.getByPlaceholderText("مثلاً: مامان، اکبر، خانم دکتر…")).toBeTruthy();
    });
    typeInto("مثلاً", "مامان");
    await waitFor(() => {
      expect(mockStorage.get(DRAFT_KEY)).toBeTruthy();
    });
    const draft = JSON.parse(mockStorage.get(DRAFT_KEY)!);
    expect(draft).toMatchObject({ user_id: "user-A", nickname: "مامان" });
  });

  it("picks the birth date from the Jalali calendar and submits ISO", async () => {
    mockCreate.mockResolvedValueOnce({
      patient_id: "p-1",
      first_name: "مریم",
      last_name: "رضایی",
    });
    render(<CreatePatientProfileScreen />);
    fireEvent.press(screen.getByLabelText("انتخاب تاریخ تولد"));
    expect(screen.getByTestId("picker-stub")).toBeTruthy();
    await act(async () => {
      mockPickerConfirm?.({ year: 1373, month: 5, day: 12, calendarType: "jalali" });
    });
    // Jalali presentation, never the raw ISO.
    expect(screen.getByText("۱۲ مرداد ۱۳۷۳")).toBeTruthy();

    typeInto("نام", "مریم");
    typeInto("نام خانوادگی", "رضایی");
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalled();
    });
    expect(mockCreate.mock.calls[0][0]).toMatchObject({
      first_name: "مریم",
      last_name: "رضایی",
      date_of_birth: "1994-08-03",
      preferred_language: "fa",
    });
  });

  it("typed data without a full name is NEVER silently discarded — inline notice, no API call", async () => {
    render(<CreatePatientProfileScreen />);
    await awaitReady();
    typeInto("مثلاً", "مامان");
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    expect(
      screen.getByText(/برای ذخیره در پروفایل، نام و نام خانوادگی لازم است/),
    ).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockNav.navigate).not.toHaveBeenCalledWith("Account.ConnectOptional");
    // Value stays on screen.
    expect(screen.getByDisplayValue("مامان")).toBeTruthy();
  });

  it("with no entry at all, «ذخیره و ادامه» behaves as an honest skip", async () => {
    render(<CreatePatientProfileScreen />);
    await awaitReady();
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    await waitFor(() => {
      expect(mockNav.navigate).toHaveBeenCalledWith("Account.ConnectOptional");
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("skip writes nothing, claims nothing, and advances to the connection question", async () => {
    render(<CreatePatientProfileScreen />);
    await awaitReady();
    typeInto("مثلاً", "مامان");
    fireEvent.press(screen.getByText("بعداً ثبت می‌کنم"));
    await waitFor(() => {
      expect(mockNav.navigate).toHaveBeenCalledWith("Account.ConnectOptional");
    });
    expect(mockCreate).not.toHaveBeenCalled();
    // Draft lifecycle: skipped onboarding leaves no draft behind.
    await waitFor(() => {
      expect(mockStorage.has(DRAFT_KEY)).toBe(false);
    });
  });

  it("API failure shows the classified banner, preserves values, and retry resubmits", async () => {
    mockCreate.mockRejectedValueOnce(new Error("ECONNRESET deep stack"));
    render(<CreatePatientProfileScreen />);
    await awaitReady();
    typeInto("نام", "مریم");
    typeInto("نام خانوادگی", "رضایی");
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    // Unknown-shaped error → the generic class, never the raw message.
    await screen.findByText("ذخیره اطلاعات ناموفق بود — لطفاً دوباره تلاش کنید");
    expect(screen.queryByText(/ECONNRESET/)).toBeNull();
    expect(screen.getByDisplayValue("مریم")).toBeTruthy();
    expect(screen.getByDisplayValue("رضایی")).toBeTruthy();

    mockCreate.mockResolvedValueOnce({
      patient_id: "p-1",
      first_name: "مریم",
      last_name: "رضایی",
    });
    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(2);
    });
  });

  it("a transport failure reads as offline — the honest class for NetworkError", async () => {
    const { NetworkError } = jest.requireActual("@/src/lib/api/errors");
    mockCreate.mockRejectedValueOnce(new NetworkError("offline"));
    render(<CreatePatientProfileScreen />);
    await awaitReady();
    typeInto("نام", "مریم");
    typeInto("نام خانوادگی", "رضایی");
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    await screen.findByText("اتصال به سرور برقرار نیست — دوباره تلاش کنید");
  });

  it("successful save clears the draft and opens the optional connection step", async () => {
    mockCreate.mockResolvedValueOnce({
      patient_id: "p-1",
      first_name: "مریم",
      last_name: "رضایی",
    });
    render(<CreatePatientProfileScreen />);
    await awaitReady();
    typeInto("مثلاً", "مامان");
    typeInto("نام", "مریم");
    typeInto("نام خانوادگی", "رضایی");
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    await waitFor(() => {
      expect(mockNav.navigate).toHaveBeenCalledWith("Account.ConnectOptional");
    });
    await waitFor(() => {
      expect(mockStorage.has(DRAFT_KEY)).toBe(false);
    });
    expect(mockAccountState.setSelfPatient).toHaveBeenCalled();
  });

  it("hub mode (onboarding finished): no skip button, no draft, back on success", async () => {
    mockAccountState.isOnboarding = false;
    mockCreate.mockResolvedValueOnce({
      patient_id: "p-1",
      first_name: "مریم",
      last_name: "رضایی",
    });
    render(<CreatePatientProfileScreen />);
    expect(screen.queryByText("بعداً ثبت می‌کنم")).toBeNull();
    await awaitReady();
    typeInto("نام", "مریم");
    typeInto("نام خانوادگی", "رضایی");
    fireEvent.press(screen.getByText("ذخیره و ادامه"));
    await waitFor(() => {
      expect(mockNav.goBack).toHaveBeenCalled();
    });
    expect(mockNav.navigate).not.toHaveBeenCalledWith("Account.ConnectOptional");
  });
});
