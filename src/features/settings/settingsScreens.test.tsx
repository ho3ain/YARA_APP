/**
 * The settings screens, on the two properties that separate a real settings area
 * from a form that looks like one: every row must write through to the thing that
 * reads it (AsyncStorage for device settings, the API for account settings, the
 * keystore for the PIN), and a row the app cannot honour must not pretend.
 *
 * The consent screen gets the sharpest assertion here: `essential` is rendered as
 * a locked row with no switch at all. A toggle that could not actually stop the
 * app from storing treatment data would be a control that lies.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import { accessTokenStore } from "@/src/lib/api/client";
import { settingsApi } from "@/src/lib/api/endpoints/settings";
import { parseConsentResponse } from "@/src/lib/api/endpoints/consentContract";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { usePinStore } from "@/src/app/state/pinStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { Screen } from "@/src/components/layout/Screen";

import { SettingsHubScreen } from "./screens/SettingsHubScreen";
import { AppearanceScreen } from "./screens/AppearanceScreen";
import { NotificationSettingsScreen } from "./screens/NotificationSettingsScreen";
import { SecuritySettingsScreen } from "./screens/SecuritySettingsScreen";
import { ConsentSettingsScreen } from "./screens/ConsentSettingsScreen";
import { PreferencesScreen } from "./screens/PreferencesScreen";
import { DataExportScreen } from "./screens/DataExportScreen";
import { HealthConnectScreen } from "./screens/HealthConnectScreen";

const mockNavigate = jest.fn((..._args: unknown[]) => undefined);
const mockGoBack = jest.fn();
let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  // The barrel that exports `Routes` also creates the container ref, so the mock
  // has to satisfy it — the real one is only used by imperative navigation.
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: jest.fn(),
    reset: jest.fn(),
    getCurrentRoute: () => undefined,
    addListener: () => () => undefined,
  }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockNavigate(...args),
    goBack: mockGoBack,
    setOptions: jest.fn(),
  }),
  // A jest.mock factory cannot close over the module-scope React import, so it
  // reads the real module through Jest itself.
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));

jest.mock("@/src/lib/settings/installPrincipal", () => ({ getInstallPrincipalHeaders: jest.fn(async () => null) }));

const mockAsyncSet = jest.fn(async (..._args: unknown[]) => undefined);
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: (...args: unknown[]) => mockAsyncSet(...args) },
}));

const mockSecureSet = jest.fn(async (..._args: unknown[]) => undefined);
const mockSecureGet = jest.fn(async (..._args: unknown[]) => null);
jest.mock("expo-secure-store", () => ({
  getItemAsync: (...args: unknown[]) => mockSecureGet(...args),
  setItemAsync: (...args: unknown[]) => mockSecureSet(...args),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const mockRequestNotificationPermission = jest.fn();
jest.mock("expo-notifications", () => ({
  requestPermissionsAsync: (...args: unknown[]) => mockRequestNotificationPermission(...args),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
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
      used: 1,
      limit: 3,
      remaining: 2,
      allowed: true,
      reason: "ok",
      retry_after: null,
      requires_registration: false,
    })),
    dataManifest: jest.fn(async () => ({ tables: [] })),
    healthConnectors: jest.fn(async () => ({ connectors: [] })),
    consents: jest.fn(async () => [
      {
        purpose: "essential",
        title: "لازم برای درمان",
        description: "ذخیرهٔ داده‌های موردنیاز برنامه",
        granted: true,
        user_controlled: false,
        policy_version: "v1.1",
        needs_reask: false,
        changed_at: null,
        document: null,
      },
      {
        purpose: "survey",
        title: "پرسش‌نامه‌ها و پیام‌های سفارشی",
        description: "ارسال پرسش‌نامه و پیام‌های غیرضروری",
        granted: false,
        user_controlled: true,
        policy_version: "v1.1",
        needs_reask: false,
        changed_at: null,
        document: { url: "https://example.test/consent", title: "متن رضایت" },
      },
    ]),
    updateConsents: jest.fn(async () => []),
    appLockState: jest.fn(async () => ({
      pin_enabled: false,
      pin_scheme: "local-hash-v1",
      biometric_enabled: false,
      pin_set_at: null,
      consecutive_failures: 0,
      locked_until: null,
      recovery_available: true,
    })),
    appLockEnable: jest.fn(async () => ({ pin_enabled: true })),
  },
}));

const api = settingsApi as unknown as Record<string, jest.Mock>;

afterEach(() => {
  accessTokenStore.clear();
});

function renderScreen(element: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      {element}
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  // These screens are only reachable in the authenticated area. Establish the
  // same in-memory access token the production bootstrap installs before the
  // account settings pull is allowed to run.
  accessTokenStore.set("settings-screen-test-token");
  mockTheme = lightTheme;
  useSettingsStore.setState({
    hydrated: true,
    sync: "idle",
    lastError: null,
    local: {
      themeMode: "system",
      yaraTheme: "classic",
      hapticsEnabled: true,
      reduceMotion: false,
      highContrast: false,
      largeTouchTargets: false,
      reminder_sound: "default",
    },
    notifications: {
      email_enabled: true,
      push_enabled: true,
      sms_enabled: false,
      category_product_news: true,
      category_health_tips: true,
      category_rewards: true,
      category_offers: true,
      hide_medication_name: false,
      reminder_style: "standard",
      repeat_interval_minutes: null,
    },
    server: {
      timezone: null,
      clock_format: "device",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      updatedAt: 1,
    },
    device: {
      notificationsGranted: true,
      exactAlarmsAllowed: null,
      batteryOptimisationIgnored: null,
      healthConnectorAvailable: false,
      biometricAvailable: false,
    },
  });
  usePinStore.setState({
    isPinEnabled: false,
    isUnlocked: true,
    secretMissing: false,
    failures: 0,
    lockedUntil: null,
    serverState: null,
    lastError: null,
  });
});

describe("shared header on every settings page", () => {
  it.each([
    ["تنظیمات", SettingsHubScreen],
    ["تم و ظاهر", AppearanceScreen],
    ["تنظیمات برنامه", PreferencesScreen],
    ["اعلان‌ها و یادآور‌ها", NotificationSettingsScreen],
    ["امنیت و ورود", SecuritySettingsScreen],
    ["حریم خصوصی و رضایت‌نامه‌ها", ConsentSettingsScreen],
    ["حساب و داده‌های من", DataExportScreen],
    ["اتصال‌های سلامت", HealthConnectScreen],
  ])("uses the medication header and a safe bottom inset for %s", async (title, Component) => {
    const view = renderScreen(<Component />);
    const header = screen.getByTestId("medication-selection-header");
    expect(within(header).getByRole("header")).toHaveTextContent(title);
    expect(view.UNSAFE_getByType(Screen).props.edges).toEqual(["top", "bottom", "left", "right"]);
    fireEvent.press(within(header).getByRole("button", { name: "بازگشت" }));
    expect(mockGoBack).toHaveBeenCalledTimes(1);
    // Let each screen's initial device/API read settle before it is unmounted.
    if (Component === ConsentSettingsScreen) await waitFor(() => expect(api.consents).toHaveBeenCalled());
    if (Component === HealthConnectScreen) await waitFor(() => expect(api.healthConnectors).toHaveBeenCalled());
  });
});

describe("SettingsHubScreen", () => {
  it("uses single-line destinations while retaining status as accessible context", async () => {
    renderScreen(<SettingsHubScreen />);

    expect(screen.getByText("تنظیمات")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText("حساب و داده‌های من").props.accessibilityHint).toBe("۲ خروجی باقی مانده است");
    });
    expect(screen.getByLabelText("امنیت و ورود").props.accessibilityHint).toBe("قفل برنامه خاموش است");
    expect(screen.queryByText("۲ خروجی")).toBeNull();
    expect(screen.queryByText("خاموش")).toBeNull();
    expect(screen.queryByText("روشن/تیره، حالت سالمندان، کنتراست و حرکت")).toBeNull();
    expect(screen.queryByText("کانال‌ها، دسته‌بندی‌ها، سبک و تکرار یادآور")).toBeNull();
  });

  it("routes every destination to the screen that owns it", async () => {
    renderScreen(<SettingsHubScreen />);
    await waitFor(() => expect(api.exportStatus).toHaveBeenCalled());

    const destinations = [
      ["تم و ظاهر", Routes.Settings.Appearance],
      ["تنظیمات برنامه", Routes.Settings.Preferences],
      ["اعلان‌ها و یادآور‌ها", Routes.Settings.Notifications],
      ["امنیت و ورود", Routes.Settings.Security],
      ["حساب و داده‌های من", Routes.Settings.Data],
      ["حریم خصوصی و رضایت‌نامه‌ها", Routes.Settings.Consents],
      ["اتصال‌های سلامت", Routes.Settings.Health],
    ] as const;
    for (const [label, route] of destinations) {
      fireEvent.press(screen.getByLabelText(label));
      expect(mockNavigate).toHaveBeenLastCalledWith(route);
    }
  });
});

describe("health-connection state on the compact hub", () => {
  it("keeps the unsupported state available to screen readers and opens its detail", async () => {
    renderScreen(<SettingsHubScreen />);
    await waitFor(() => expect(screen.getByLabelText("اتصال‌های سلامت").props.accessibilityHint).toBe("در این نسخه غیرفعال است"));
    expect(screen.queryByText("در این نسخه غیرفعال")).toBeNull();
    fireEvent.press(screen.getByLabelText("اتصال‌های سلامت"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Settings.Health);
  });

  it("clears the unsupported hint when a native health connector is available", async () => {
    const deviceState = jest.requireActual<typeof import("@/src/lib/settings/deviceState")>("@/src/lib/settings/deviceState");
    const probe = jest.spyOn(deviceState, "readDeviceSettings").mockResolvedValue({
      notificationsGranted: true,
      exactAlarmsAllowed: null,
      batteryOptimisationIgnored: null,
      healthConnectorAvailable: true,
      biometricAvailable: false,
    });
    try {
      renderScreen(<SettingsHubScreen />);
      await waitFor(() => expect(probe).toHaveBeenCalled(), { timeout: 8000 });
      await waitFor(() => expect(screen.getByLabelText("اتصال‌های سلامت").props.accessibilityHint).toBeUndefined(), { timeout: 8000 });
    } finally {
      probe.mockRestore();
    }
  });
});

describe("AppearanceScreen", () => {
  it("keeps its rows subtitle-free and its live preview non-interactive", () => {
    renderScreen(<AppearanceScreen />);
    expect(screen.queryByText("جلوها از انیمیشن‌ها و جابه‌جایی‌های نرم")).toBeNull();
    expect(screen.queryByText("متن‌های کم‌رنگ و خط‌های جداکننده پررنگ‌تر می‌شوند")).toBeNull();
    expect(screen.queryByText("ارتفاع ردیف‌ها و دکمه‌ها بیشتر می‌شود")).toBeNull();
    expect(screen.queryByRole("button", { name: "انجام شد" })).toBeNull();
    expect(screen.getByText("یادآور دارو — ساعت ۰۹:۰۰")).toBeTruthy();
  });

  it.each([
    ["کاهش حرکت‌های انیمیشنی", "reduceMotion"],
    ["کنتراست بالا", "highContrast"],
    ["هدف لمسی بزرگ‌تر", "largeTouchTargets"],
    ["لرزش (هپتیک)", "hapticsEnabled"],
  ] as const)("persists the actual on/off state for %s", async (label, key) => {
    renderScreen(<AppearanceScreen />);
    const before = useSettingsStore.getState().local[key];
    expect(screen.getByRole("switch", { name: label }).props.accessibilityState.checked).toBe(before);
    fireEvent.press(screen.getByRole("switch", { name: label }));
    await waitFor(() => expect(useSettingsStore.getState().local[key]).toBe(!before));
    expect(screen.getByRole("switch", { name: label }).props.accessibilityState.checked).toBe(!before);
    expect(JSON.parse(String(mockAsyncSet.mock.calls.at(-1)?.[1])).local[key]).toBe(!before);
    fireEvent.press(screen.getByRole("switch", { name: label }));
    await waitFor(() => expect(useSettingsStore.getState().local[key]).toBe(before));
  });

  it("persists the chosen theme mode instead of keeping it in component state", async () => {
    renderScreen(<AppearanceScreen />);

    // The row opens a picker; the choice is made in the sheet. That two-step is
    // what the screen does on a phone, so the test does it too.
    fireEvent.press(screen.getByText("تم برنامه"));
    fireEvent.press(await screen.findByText("تیره", {}, { timeout: 3_000 }));

    await waitFor(() => {
      expect(useSettingsStore.getState().local.themeMode).toBe("dark");
    });
    // The write is the point: a theme that is only `useState` disappears on
    // restart, which is the bug this screen replaced.
    expect(mockAsyncSet).toHaveBeenCalled();
    const [, blob] = mockAsyncSet.mock.calls[0];
    expect(JSON.parse(String(blob)).local.themeMode).toBe("dark");
  });

  it("the senior preset turns on the accessibility changes it advertises", async () => {
    renderScreen(<AppearanceScreen />);

    fireEvent.press(screen.getByText("نوع نمایش (YARA)"));
    fireEvent.press(await screen.findByText("سالمندان", {}, { timeout: 3_000 }));

    await waitFor(() => {
      const local = useSettingsStore.getState().local;
      expect(local.yaraTheme).toBe("senior");
      expect(local.largeTouchTargets).toBe(true);
      expect(local.reduceMotion).toBe(true);
    });
  });
});

describe("NotificationSettingsScreen", () => {
  it("writes a category switch to the server, keyed by the column dispatch reads", async () => {
    renderScreen(<NotificationSettingsScreen />);

    fireEvent.press(screen.getByTestId("switch-category_offers"));

    await waitFor(() => {
      expect(api.updateNotificationPreferences).toHaveBeenCalledWith({
        category_offers: false,
      });
    });
  });

  it("keeps delivery limitations visible outside the compact rows", () => {
    renderScreen(<NotificationSettingsScreen />);
    expect(screen.getByText(/فرستندهٔ پیامک پیکربندی نشده است/)).toBeTruthy();
    expect(screen.getByText(/فایل صدای اختصاصی در این نسخه بسته‌بندی نشده است/)).toBeTruthy();
  });

  it("keeps an unreadable OS fact as state plus an action, never as a switch", () => {
    renderScreen(<NotificationSettingsScreen />);

    expect(screen.getAllByText("در این نسخه قابل خواندن نیست").length).toBeGreaterThan(0);
    expect(screen.getAllByText("تنظیمات دستگاه").length).toBeGreaterThan(0);
  });

  it.each([
    [{ granted: false, readable: true, canAsk: true }, "درخواست مجوز اعلان در این مرحله غیرفعال است"],
    [{ granted: false, readable: false, canAsk: false }, "وضعیت مجوز اعلان در این نسخه قابل بررسی نیست"],
  ])("explains the notification limitation without offering an OS permission request", async (permission, message) => {
    const channel = jest.requireActual<typeof import("@/src/lib/settings/notificationChannel")>("@/src/lib/settings/notificationChannel");
    const probe = jest.spyOn(channel, "readNotificationPermission").mockResolvedValue(permission);
    try {
      renderScreen(<NotificationSettingsScreen />);
      expect(await screen.findByText(new RegExp(message))).toBeTruthy();
      expect(screen.queryByText("اجازهٔ اعلان را بده")).toBeNull();
      expect(screen.queryByText("باز کردن تنظیمات برنامه")).toBeNull();
      expect(mockRequestNotificationPermission).not.toHaveBeenCalled();
    } finally {
      probe.mockRestore();
    }
  });
});

describe("SecuritySettingsScreen", () => {
  it("refuses a weak PIN before it can be stored anywhere", async () => {
    renderScreen(<SecuritySettingsScreen />);

    fireEvent.press(screen.getByTestId("switch-app-lock"));

    const inputs = screen.getAllByDisplayValue("");
    fireEvent.changeText(inputs[0], "1234");
    fireEvent.changeText(inputs[1], "1234");

    fireEvent.press(screen.getByText("فعال کردن"));

    await waitFor(() => {
      expect(screen.getByText(/خیلی رایج است/)).toBeTruthy();
    });
    expect(mockSecureSet).not.toHaveBeenCalled();
    expect(api.appLockEnable).not.toHaveBeenCalled();
  });

  it("stores only a hash, and records the enablement on the account", async () => {
    renderScreen(<SecuritySettingsScreen />);
    fireEvent.press(screen.getByTestId("switch-app-lock"));

    const inputs = screen.getAllByDisplayValue("");
    fireEvent.changeText(inputs[0], "4815");
    fireEvent.changeText(inputs[1], "4815");
    fireEvent.press(screen.getByText("فعال کردن"));

    await waitFor(() => {
      expect(mockSecureSet).toHaveBeenCalled();
      expect(api.appLockEnable).toHaveBeenCalled();
    });
    const [, envelope] = mockSecureSet.mock.calls[0];
    expect(String(envelope)).not.toContain("4815");
    expect(String(envelope).startsWith("v1$")).toBe(true);
  });

  it("shows biometric as unavailable instead of offering a switch that does nothing", () => {
    renderScreen(<SecuritySettingsScreen />);

    expect(screen.getByText("باز کردن با اثر انگشت")).toBeTruthy();
    // Disabled *and* explained: the row exists so the user learns why it does
    // nothing, instead of discovering it by tapping.
    expect(screen.getByText(/ماژول native نصب نشده است/)).toBeTruthy();
    const biometric = screen.getByRole("switch", { name: "باز کردن با اثر انگشت" });
    expect(biometric.props.accessibilityState.disabled).toBe(true);
    expect(biometric.props.accessibilityHint).toMatch(/ماژول native نصب نشده است/);
    expect(screen.getByTestId("switch-app-lock")).toBeTruthy();
  });
});

describe("ConsentSettingsScreen", () => {
  it("keeps a configured legal document as an accessible working link", async () => {
    const previous = process.env.EXPO_PUBLIC_TERMS_URL;
    process.env.EXPO_PUBLIC_TERMS_URL = "https://example.test/terms";
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    try {
      renderScreen(<ConsentSettingsScreen />);
      fireEvent.press(screen.getByRole("link", { name: "شرایط استفاده" }));
      expect(open).toHaveBeenCalledWith("https://example.test/terms");
      await waitFor(() => expect(api.consents).toHaveBeenCalled());
    } finally {
      open.mockRestore();
      if (previous === undefined) delete process.env.EXPO_PUBLIC_TERMS_URL;
      else process.env.EXPO_PUBLIC_TERMS_URL = previous;
    }
  });

  it("renders the real backend envelope after the API adapter unwraps it", async () => {
    api.consents.mockResolvedValueOnce(parseConsentResponse({ policy_version: "v1.1", consents: [
      { purpose: "essential", granted: true, user_controlled: false, policy_version: "v1.1", changed_at: null, source: null, needs_reask: false },
      { purpose: "survey", granted: false, user_controlled: true, policy_version: "v1.1", changed_at: null, source: null, needs_reask: false },
    ] }));
    renderScreen(<ConsentSettingsScreen />);
    await waitFor(() => expect(screen.getByText("نظرسنجی")).toBeTruthy());
    expect(screen.getByText("ضروری")).toBeTruthy();
    expect(screen.getByTestId("switch-consent-survey")).toBeTruthy();
  });

  it("shows a recoverable error when the consent response cannot be read", async () => {
    api.consents.mockRejectedValueOnce(new Error("bad response"));
    renderScreen(<ConsentSettingsScreen />);
    await waitFor(() => expect(screen.getByText(/دریافت وضعیت رضایت‌نامه‌ها ممکن نشد/)).toBeTruthy());
    expect(screen.getByText("بارگذاری دوباره")).toBeTruthy();
  });

  it("renders the granted-by-default essential purpose without a switch", async () => {
    renderScreen(<ConsentSettingsScreen />);

    await waitFor(() => {
      expect(screen.getByText("لازم برای درمان")).toBeTruthy();
    });
    expect(screen.getByText("همیشه لازم")).toBeTruthy();
    expect(screen.getByText("پرسش‌نامه‌ها و پیام‌های سفارشی")).toBeTruthy();
    expect(screen.getByText(/لازم برای درمان: ذخیرهٔ داده‌های موردنیاز برنامه/)).toBeTruthy();
    expect(screen.getByText(/پرسش‌نامه‌ها و پیام‌های سفارشی: ارسال پرسش‌نامه و پیام‌های غیرضروری/)).toBeTruthy();
    expect(screen.getByTestId("switch-consent-survey").props.accessibilityHint).toBe("ارسال پرسش‌نامه و پیام‌های غیرضروری");
  });

  it("sends the policy version the user was actually shown", async () => {
    renderScreen(<ConsentSettingsScreen />);

    await waitFor(() => expect(api.consents).toHaveBeenCalled());
    fireEvent.press(screen.getByTestId("switch-consent-survey"));

    await waitFor(() => {
      // One sparse change, carrying the version the row was rendered against — a
      // blind "consent = true" would let an outdated build record agreement to
      // text the user never saw.
      expect(api.updateConsents).toHaveBeenCalledWith([
        { purpose: "survey", granted: true, policy_version: "v1.1" },
      ]);
    });
  });
});

describe("rows that follow the account preference", () => {
  it("reflects the unit, catalog and language the account has", async () => {
    const read = (settingsApi as unknown as { read: jest.Mock }).read;
    read.mockResolvedValue({
      timezone: null,
      clock_format: "24h",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      country_code: "IR",
      preferred_language: "fa",
      updated_at: 1,
    });

    const metric = renderScreen(<PreferencesScreen />);
    await waitFor(() => expect(screen.getByText("واحد وزن")).toBeTruthy());
    expect(screen.getByText("کیلوگرم")).toBeTruthy();
    expect(screen.getByText("سانتی‌متر")).toBeTruthy();
    metric.unmount();

    // The same screen with an imperial account: API → store → row. A settings
    // row that keeps its old label after the account changes is the failure this
    // pins, so both the row and the store have to agree.
    read.mockResolvedValue({
      timezone: null,
      clock_format: "24h",
      weight_unit: "lb",
      height_unit: "ft_in",
      recorded_time_policy: "actual",
      show_continuous_trends: false,
      country_code: "IR",
      preferred_language: "en",
      updated_at: 2,
    });
    useSettingsStore.setState((state) => ({
      server: { ...state.server, weight_unit: "kg", height_unit: "cm" },
    }));
    renderScreen(<PreferencesScreen />);
    await waitFor(() => expect(screen.getByText("پوند")).toBeTruthy());
    expect(screen.getByText(/فوت/)).toBeTruthy();
    expect(useSettingsStore.getState().server.height_unit).toBe("ft_in");
    expect(screen.getByText("ایران")).toBeTruthy();
  });

  it("prints the version the build actually carries", async () => {
    const appJson = require("../../../app.json") as {
      expo: { version: string; name: string };
    };
    renderScreen(<ConsentSettingsScreen />);
    await waitFor(() => expect(screen.getByText("حریم خصوصی و رضایت‌نامه‌ها")).toBeTruthy());

    const digits = appJson.expo.version.replace(
      /\d/g,
      (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)],
    );
    expect(screen.getByText(`نسخه ${digits}`)).toBeTruthy();
    expect(appJson.expo.version).toBe("1.211.12");
  });
});
