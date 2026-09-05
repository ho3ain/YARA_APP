/**
 * The referral row on the settings hub.
 *
 * Two properties are worth a test file: the row must not exist without a real
 * deployment-provided link, and pressing it must hand the OS sheet exactly that
 * link — nothing else. A share button that shares an invented URL, or that
 * reports "thanks, your friend was invited" when the server records no such
 * thing, is the failure mode this guards against.
 */

import React from "react";
import { Share } from "react-native";
import { render, fireEvent, waitFor } from "@testing-library/react-native";

import { SettingsHubScreen } from "./screens/SettingsHubScreen";

const REFERRAL_URL = "https://yara.health/invite/kavousi";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: jest.fn(),
    reset: jest.fn(),
    getCurrentRoute: () => undefined,
    addListener: () => () => undefined,
  }),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() }),
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  SchedulableTriggerInputTypes: { DATE: "date", TIME_INTERVAL: "timeInterval" },
  AndroidImportance: { HIGH: 6, MAX: 7 },
  AndroidNotificationVisibility: { PUBLIC: 1, SECRET: 3 },
}));

jest.mock("@/src/lib/api/endpoints/settings", () => ({
  settingsApi: {
    read: jest.fn(async () => ({
      timezone: null,
      clock_format: "device",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      updated_at: 1,
    })),
    patch: jest.fn(async (body: unknown) => ({ ...(body as object), updated_at: 2 })),
    notificationPreferences: jest.fn(async () => ({})),
    updateNotificationPreferences: jest.fn(async (body: unknown) => body),
    exportStatus: jest.fn(async () => ({
      identity: "account",
      used: 0,
      limit: 3,
      remaining: 3,
      allowed: true,
      reason: "ok",
      retry_after: null,
      requires_registration: false,
    })),
    consents: jest.fn(async () => []),
  },
}));

function renderHub() {
  return render(<SettingsHubScreen />);
}

describe("referral row on the settings hub", () => {
  const shareSpy = jest.fn(async (_payload: { message: string }) => ({ action: "sharedAction" }));
  const originalUrl = process.env.EXPO_PUBLIC_REFERRAL_URL;

  beforeEach(() => {
    shareSpy.mockClear();
    (Share as unknown as { share: unknown }).share = shareSpy;
  });

  afterAll(() => {
    if (originalUrl === undefined) {
      delete process.env.EXPO_PUBLIC_REFERRAL_URL;
    } else {
      process.env.EXPO_PUBLIC_REFERRAL_URL = originalUrl;
    }
  });

  it("is absent when the build provides no link", () => {
    delete process.env.EXPO_PUBLIC_REFERRAL_URL;
    const { queryByText, getByText } = renderHub();
    expect(queryByText("معرفی YARA به یک دوست")).toBeNull();
    // …while the rest of the hub still renders.
    expect(getByText("حساب و امنیت")).toBeTruthy();
  });

  it("is absent when the configured value is not an absolute URL", () => {
    process.env.EXPO_PUBLIC_REFERRAL_URL = "yara://invite/kavousi";
    const { queryByText, getByText } = renderHub();
    expect(queryByText("معرفی YARA به یک دوست")).toBeNull();
    expect(getByText("حساب و امنیت")).toBeTruthy();
  });

  it("shares exactly the configured link and claims nothing else", async () => {
    process.env.EXPO_PUBLIC_REFERRAL_URL = REFERRAL_URL;
    const view = renderHub();
    const row = await waitFor(() => view.getByText("معرفی YARA به یک دوست"));

    fireEvent(row, "onPress");

    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
    const [payload] = shareSpy.mock.calls[0];
    expect(payload.message).toContain(REFERRAL_URL);
    expect(payload.message).toMatch(/^«.*» را به یک دوست معرفی کنید: /);
    // No "success" toast and no attribution claim — the server records nothing
    // about who invited whom, and the hub's «تلاش‌های ناموفق» row is no place to
    // imply one, so these look for an announced result, not for a substring.
    expect(view.queryByText("ثبت شد")).toBeNull();
    expect(view.queryByText(/موفق شد|معرفی شما ثبت شد/)).toBeNull();
  });
});
