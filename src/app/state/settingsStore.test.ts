import { act } from "@testing-library/react-native";

import { accessTokenStore } from "@/src/lib/api/client";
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

beforeEach(() => {
  accessTokenStore.set("test-access-token");
});

afterAll(() => {
  accessTokenStore.clear();
});

describe("settingsStore", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    accessTokenStore.set("test-access-token");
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

  it("pull is a no-op without an access token", async () => {
    accessTokenStore.clear();
    useSettingsStore.setState({ sync: "error", lastError: "stale" });

    await act(async () => {
      await useSettingsStore.getState().pull();
    });

    expect(mockedApi.read).not.toHaveBeenCalled();
    expect(mockedApi.notificationPreferences).not.toHaveBeenCalled();
    expect(useSettingsStore.getState().sync).toBe("idle");
    expect(useSettingsStore.getState().lastError).toBeNull();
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

describe("settings flow: change → server → cold start", () => {
  // The rows the user can now reach in Preferences, tested the way the app uses
  // them: the change is sent, echoed by the server, cached on the device, and
  // read back after a restart.
  const storage = jest.requireMock("@react-native-async-storage/async-storage") as {
    default: { getItem: jest.Mock; setItem: jest.Mock };
  };

  function snapshotFromWrites(): { key: string; value: string } {
    const writes = storage.default.setItem.mock.calls;
    const last = writes[writes.length - 1];
    expect(last).toBeTruthy();
    return { key: String(last![0]), value: String(last![1]) };
  }

  it("sends a timezone, unit, language and catalog change to the server", async () => {
    mockedApi.patch.mockImplementationOnce(async (patch: Record<string, unknown>) => ({
      updated_at: "2026-09-05T10:00:00.000Z",
      timezone: patch.timezone,
      clock_format: "device",
      weight_unit: patch.weight_unit,
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: true,
      country_code: patch.country_code,
      preferred_language: patch.preferred_language,
    }));

    await act(async () => {
      await useSettingsStore.getState().setServer({
        timezone: "Europe/Berlin",
        weight_unit: "lb",
        country_code: "IR",
        preferred_language: "en",
      });
    });

    expect(mockedApi.patch).toHaveBeenCalledTimes(1);
    const sent = mockedApi.patch.mock.calls[0]![0] as Record<string, unknown>;
    expect(sent).toMatchObject({
      timezone: "Europe/Berlin",
      weight_unit: "lb",
      country_code: "IR",
      preferred_language: "en",
    });
    expect(useSettingsStore.getState().server.timezone).toBe("Europe/Berlin");
  });

  it("comes back from the cache after a cold start with the same choices", async () => {
    mockedApi.patch.mockImplementationOnce(async (patch: Record<string, unknown>) => ({
      updated_at: "2026-09-05T10:05:00.000Z",
      timezone: null,
      clock_format: "device",
      weight_unit: patch.weight_unit,
      height_unit: patch.height_unit,
      recorded_time_policy: "actual",
      show_continuous_trends: true,
      country_code: "IR",
      preferred_language: "fa",
    }));

    await act(async () => {
      await useSettingsStore.getState().setServer({
        weight_unit: "lb",
        height_unit: "ft_in",
        recorded_time_policy: "actual",
      });
    });

    const saved = snapshotFromWrites();
    storage.default.getItem.mockImplementationOnce(async (key: string) =>
      key === saved.key ? saved.value : null,
    );

    // A cold start is a fresh store reading the same cache the app wrote.
    useSettingsStore.setState({
      hydrated: false,
      server: {
        ...useSettingsStore.getState().server,
        weight_unit: "kg",
        height_unit: "cm",
        recorded_time_policy: "scheduled",
      },
    });
    await act(async () => {
      await useSettingsStore.getState().hydrate();
    });

    const server = useSettingsStore.getState().server;
    expect(server.weight_unit).toBe("lb");
    expect(server.height_unit).toBe("ft_in");
    expect(server.recorded_time_policy).toBe("actual");
  });

  it("keeps a notification preference and its channel in step", async () => {
    (settingsApi.updateNotificationPreferences as jest.Mock).mockImplementationOnce(
      async (patch: Record<string, unknown>) => patch,
    );

    await act(async () => {
      await useSettingsStore.getState().setNotifications({
        hide_medication_name: true,
      });
    });

    expect(settingsApi.updateNotificationPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ hide_medication_name: true }),
    );
    expect(useSettingsStore.getState().notifications.hide_medication_name).toBe(true);
  });
});
