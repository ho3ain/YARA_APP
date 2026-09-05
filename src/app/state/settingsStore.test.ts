import { act } from "@testing-library/react-native";

import { settingsApi } from "@/src/lib/api/endpoints/settings";
import { useSettingsStore } from "./settingsStore";

jest.mock("@/src/lib/api/endpoints/settings", () => ({
  settingsApi: {
    read: jest.fn(),
    patch: jest.fn(),
    notificationPreferences: jest.fn(),
    updateNotificationPreferences: jest.fn(),
  },
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

const mockedApi = settingsApi as unknown as {
  read: jest.Mock;
  patch: jest.Mock;
  notificationPreferences: jest.Mock;
};

describe("settingsStore", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Every method the store may call needs an implementation, otherwise an
    // `undefined` return breaks `Promise.all` composition in a way the real
    // axios client never can.
    (settingsApi.notificationPreferences as jest.Mock).mockResolvedValue({});
    (settingsApi.read as jest.Mock).mockResolvedValue({
      timezone: null,
      clock_format: "device",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      updated_at: 100,
    });
    useSettingsStore.setState({
      hydrated: true,
      sync: "idle",
      lastError: null,
      server: {
        timezone: null,
        clock_format: "device",
        weight_unit: "kg",
        height_unit: "cm",
        recorded_time_policy: "scheduled",
        show_continuous_trends: false,
        updatedAt: 100,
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
    });
  });

  it("applies the account snapshot on pull, including the version stamp", async () => {
    mockedApi.read.mockResolvedValueOnce({
      timezone: "Asia/Tehran",
      clock_format: "24h",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "actual",
      show_continuous_trends: true,
      updated_at: 200,
    });
    mockedApi.notificationPreferences.mockResolvedValueOnce({ push_enabled: false });

    await act(async () => {
      await useSettingsStore.getState().pull();
    });

    const state = useSettingsStore.getState();
    expect(state.server.timezone).toBe("Asia/Tehran");
    expect(state.server.clock_format).toBe("24h");
    expect(state.server.updatedAt).toBe(200);
    expect(state.notifications.push_enabled).toBe(false);
    expect(state.sync).toBe("idle");
  });

  it("writes only the changed key and echoes the version stamp", async () => {
    mockedApi.patch.mockResolvedValueOnce({
      timezone: "UTC",
      clock_format: "device",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      updated_at: 300,
    });

    await act(async () => {
      await useSettingsStore.getState().setServer({ timezone: "UTC" });
    });

    expect(mockedApi.patch).toHaveBeenCalledWith({ timezone: "UTC" }, 100);
    expect(useSettingsStore.getState().server.updatedAt).toBe(300);
  });

  it("rolls back on a failed write instead of showing a value that was never stored", async () => {
    mockedApi.patch.mockImplementationOnce(async () => {
      throw new Error("network down");
    });

    await act(async () => {
      await useSettingsStore.getState().setServer({ clock_format: "12h" });
    });

    const state = useSettingsStore.getState();
    expect(state.server.clock_format).toBe("device");
    expect(state.sync).toBe("error");
    expect(state.lastError).toBe("settings_save_failed");
  });

  it("on a conflict, re-pulls the account values rather than overwriting them", async () => {
    const conflict = Object.assign(new Error("conflict"), {
      code: "SETTINGS_CHANGED_ELSEWHERE",
    });
    // A rejected *mock* is created eagerly, which an unhandled-rejection check
    // attributes to the test line; throwing from the implementation keeps the
    // rejection tied to the call the store actually makes.
    mockedApi.patch.mockImplementationOnce(async () => {
      throw conflict;
    });
    mockedApi.read.mockResolvedValueOnce({
      timezone: "Asia/Dubai",
      clock_format: "12h",
      weight_unit: "lb",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      updated_at: 400,
    });
    mockedApi.notificationPreferences.mockResolvedValueOnce(null);

    await act(async () => {
      await useSettingsStore.getState().setServer({ timezone: "UTC" });
    });

    const state = useSettingsStore.getState();
    // The other device's value wins visibly; the user is told, not left guessing.
    expect(state.server.timezone).toBe("Asia/Dubai");
    expect(state.lastError).toBe("settings_changed_elsewhere");
    expect(mockedApi.read).toHaveBeenCalled();
  });

  it("keeps working offline by leaving the cache in place", async () => {
    // Rejection *at call time* (not a pre-rejected promise), so nothing is left
    // unhandled while `pull()` composes its parallel reads.
    mockedApi.read.mockImplementationOnce(async () => {
      throw new Error("no network");
    });

    await act(async () => {
      await useSettingsStore.getState().pull();
    });

    expect(useSettingsStore.getState().sync).toBe("error");
    expect(useSettingsStore.getState().lastError).toBe("settings_sync_unavailable");
    expect(useSettingsStore.getState().server.clock_format).toBe("device");
  });
});
