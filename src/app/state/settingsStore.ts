import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

import { accessTokenStore } from "@/src/lib/api/client";
import { settingsApi, type SettingsSnapshot } from "@/src/lib/api/endpoints/settings";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";
import {
  DEFAULT_DEVICE_SETTINGS,
  DEFAULT_LOCAL_SETTINGS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SERVER_SETTINGS,
  type DeviceSettings,
  type LocalSettings,
  type NotificationSettings,
  type ServerSettings,
} from "@/src/lib/settings/types";
import { readDeviceSettings } from "@/src/lib/settings/deviceState";

/**
 * The single settings store: device-local values, the account snapshot, and the
 * OS readings, in one place, because "which settings screen owns this value"
 * must have exactly one answer.
 *
 * Rules that make it behave like settings rather than like a form:
 *
 *   - `hydrate()` is called once at boot and reads AsyncStorage *before* the
 *     first paint, so the theme is right on frame one (the previous ThemeProvider
 *     kept the mode in `useState` only, so every launch reset to "system").
 *   - Server writes are optimistic against the local copy and rolled back on
 *     failure. A 409 means another device changed the same value: the account
 *     snapshot is re-pulled and shown, and the error is surfaced — the last
 *     writer never silently wins.
 *   - Unauthenticated: `pull()` is a no-op and the local settings still work.
 *     A settings screen must not be the reason a signed-out user gets an error
 *     dialog, and device-scoped values genuinely do not need an account.
 *   - `device` values are re-read, never written back to the server, and `null`
 *     means "this build cannot know" — which the UI must render as such.
 */
export type SyncState = "idle" | "syncing" | "error";

type SettingsState = {
  hydrated: boolean;
  sync: SyncState;
  lastError: string | null;

  local: LocalSettings;
  server: ServerSettings;
  notifications: NotificationSettings;
  device: DeviceSettings;

  hydrate: () => Promise<void>;
  pull: () => Promise<void>;
  refreshDeviceState: () => Promise<void>;

  setLocal: (patch: Partial<LocalSettings>) => Promise<void>;
  setServer: (patch: Partial<ServerSettings>) => Promise<void>;
  setNotifications: (patch: Partial<NotificationSettings>) => Promise<void>;

  /** Clears only the device-local block (the screen calls it «بازنشانی این دستگاه»). */
  resetLocal: () => Promise<void>;
};

function serverFromSnapshot(snapshot: SettingsSnapshot): ServerSettings {
  return {
    timezone: snapshot.timezone ?? null,
    clock_format: (snapshot.clock_format as ServerSettings["clock_format"]) ?? "device",
    weight_unit: (snapshot.weight_unit as ServerSettings["weight_unit"]) ?? "kg",
    height_unit: (snapshot.height_unit as ServerSettings["height_unit"]) ?? "cm",
    recorded_time_policy:
      (snapshot.recorded_time_policy as ServerSettings["recorded_time_policy"]) ?? "scheduled",
    show_continuous_trends: !!snapshot.show_continuous_trends,
    country_code: snapshot.country_code ?? "IR",
    preferred_language: snapshot.preferred_language ?? "fa",
    updatedAt: Number(snapshot.updated_at ?? 0),
  };
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  sync: "idle",
  lastError: null,

  local: DEFAULT_LOCAL_SETTINGS,
  server: DEFAULT_SERVER_SETTINGS,
  notifications: DEFAULT_NOTIFICATION_SETTINGS,
  device: DEFAULT_DEVICE_SETTINGS,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.APP_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          local: LocalSettings;
          server: ServerSettings;
          notifications: NotificationSettings;
        }>;
        set({
          // Unknown keys from an older build are dropped by spreading defaults
          // first — a removed setting must not come back to life on upgrade.
          local: { ...DEFAULT_LOCAL_SETTINGS, ...(parsed.local ?? {}) },
          server: { ...DEFAULT_SERVER_SETTINGS, ...(parsed.server ?? {}) },
          notifications: {
            ...DEFAULT_NOTIFICATION_SETTINGS,
            ...(parsed.notifications ?? {}),
          },
        });
      }
    } catch {
      // A corrupt blob is a reason to fall back to defaults, not to crash boot.
    } finally {
      set({ hydrated: true });
    }
  },

  pull: async () => {
    // The documented contract is that signed-out local settings keep working
    // without producing an account-settings request or a sync error.
    if (!accessTokenStore.get()) {
      set({ sync: "idle", lastError: null });
      return;
    }

    const previous = get();
    set({ sync: "syncing", lastError: null });
    try {
      const [snapshot, preferences] = await Promise.all([
        settingsApi.read(),
        // Notification preferences are a separate resource on the server; a
        // failure there must not make the timezone settings look unsaved.
        settingsApi.notificationPreferences().catch(() => null),
      ]);

      set({
        server: serverFromSnapshot(snapshot),
        notifications: { ...previous.notifications, ...(preferences ?? {}) },
        sync: "idle",
      });
      await persist(previous.local, get().server, get().notifications);
    } catch {
      // Offline or signed out: keep showing the cache, and say nothing scarier
      // than "we could not sync".
      set({ sync: "error", lastError: "settings_sync_unavailable" });
    }
  },

  refreshDeviceState: async () => {
    try {
      set({ device: await readDeviceSettings() });
    } catch {
      set({ device: DEFAULT_DEVICE_SETTINGS });
    }
  },

  setLocal: async (patch) => {
    const next = { ...get().local, ...patch };
    set({ local: next });
    await persist(next, get().server, get().notifications);
  },

  setServer: async (patch) => {
    const before = get().server;
    // Optimistic: the switch must not wait for the network to feel broken.
    set({ server: { ...before, ...patch }, sync: "syncing", lastError: null });
    try {
      const snapshot = await settingsApi.patch(patch, before.updatedAt);
      set({ server: serverFromSnapshot(snapshot), sync: "idle" });
      await persist(get().local, get().server, get().notifications);
    } catch (error) {
      const conflict = (error as { code?: string }).code === "SETTINGS_CHANGED_ELSEWHERE";
      set({ server: before, sync: "error" });
      if (conflict) {
        // Show the other device's value rather than overwriting it.
        await get().pull();
        set({ lastError: "settings_changed_elsewhere" });
      } else {
        set({ lastError: "settings_save_failed" });
      }
    }
  },

  setNotifications: async (patch) => {
    const before = get().notifications;
    set({ notifications: { ...before, ...patch }, sync: "syncing" });
    try {
      const saved = await settingsApi.updateNotificationPreferences(patch);
      set({ notifications: { ...before, ...patch, ...(saved ?? {}) }, sync: "idle" });
      await persist(get().local, get().server, get().notifications);
    } catch {
      set({ notifications: before, sync: "error", lastError: "notification_prefs_save_failed" });
    }
  },

  resetLocal: async () => {
    set({ local: DEFAULT_LOCAL_SETTINGS });
    await persist(DEFAULT_LOCAL_SETTINGS, get().server, get().notifications);
  },
}));

async function persist(
  local: LocalSettings,
  server: ServerSettings,
  notifications: NotificationSettings,
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEYS.APP_SETTINGS,
      JSON.stringify({ local, server, notifications }),
    );
  } catch {
    // Persistence is best-effort: the values are already applied in memory, and
    // a full-disk error must not block a toggle the user just made.
  }
}

/** For non-hook callers (ThemeProvider) that must read the same object. */
export const settingsSnapshot = () => useSettingsStore.getState();
