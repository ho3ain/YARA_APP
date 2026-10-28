import {
  buildReminderContent,
  cancelAllLocalReminderNotifications,
  installNotificationTapRouting,
  reconcileLocalNotifications,
  scheduleLocalNotificationForOccurrence,
} from "@/src/app/offline/localNotifications";
import {
  REMINDER_CHANNEL_ID,
  syncReminderChannel,
} from "./notificationChannel";

import type { NotificationSettings } from "./types";

/**
 * Notification settings → native call, as far as a JS test can reach.
 *
 * What is verified here is the part the app owns and can get wrong: which
 * channel object is handed to Android (importance, sound, lock-screen
 * visibility), what text a reminder carries, whether a nudge is scheduled and
 * when it is cancelled, and that a stale occurrence is not scheduled at all.
 * Whether the OS then delivers the notification is not verifiable in this
 * environment and is not claimed anywhere — the UI says "depends on the device".
 */
const mockChannelCalls: Array<{ id: string; config: Record<string, unknown> }> = [];
const mockScheduled: Array<{ identifier: string; trigger: Record<string, unknown>; content: Record<string, unknown> }> = [];
const mockCancelled: string[] = [];
let mockAlreadyScheduled: {
  identifier: string;
  trigger?: Record<string, unknown>;
  content?: Record<string, unknown>;
}[] = [];

const mockResponseListeners: ((response: unknown) => void)[] = [];
let mockLastResponse: unknown = null;

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn((listener: (response: unknown) => void) => {
    mockResponseListeners.push(listener);
    return { remove: jest.fn() };
  }),
  getLastNotificationResponseAsync: jest.fn(async () => mockLastResponse),
  setBadgeCountAsync: jest.fn(async () => undefined),
  getNotificationCategoriesAsync: jest.fn(async () => []),
  setNotificationChannelAsync: jest.fn(async (id: string, config: Record<string, unknown>) => {
    mockChannelCalls.push({ id, config });
  }),
  scheduleNotificationAsync: jest.fn(async (request: { identifier?: string; trigger?: Record<string, unknown>; content?: Record<string, unknown> }) => {
    mockScheduled.push({
      identifier: request.identifier ?? "",
      trigger: request.trigger ?? {},
      content: request.content ?? {},
    });
    return request.identifier ?? "id";
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockCancelled.push(id);
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => mockAlreadyScheduled),
  AndroidNotificationVisibility: { PUBLIC: 1, SECRET: -1000, PRIVATE: 0 },
  SchedulableTriggerInputTypes: { DATE: "date", TIME_INTERVAL: "timeInterval" },
  AndroidImportance: { MIN: 0, LOW: 1, DEFAULT: 3, HIGH: 4, MAX: 5 },
  getPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
}));

import { Platform } from "react-native";

// The modules under test branch on `Platform.OS`, and the channel fields they
// write are Android-only. Mutating the shared Platform object (rather than
// mocking `react-native`) keeps the rest of the RN preset intact.
Object.defineProperty(Platform, "OS", { value: "android", configurable: true });


let mockState = {
  notifications: {
    reminder_style: "standard",
    hide_medication_name: false,
    repeat_interval_minutes: null,
  },
  local: { reminder_sound: "default" },
} as never;

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: { getState: () => mockState },
}));

const occurrence = (overrides: Record<string, unknown> = {}) =>
  ({
    occurrence_id: "o1",
    reminder_id: "r1",
    patient_id: "p1",
    due_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    status: "PENDING",
    reminder: { entity: { custom_name: "لوزارتان ۵۰" } },
    ...overrides,
  }) as never;

function settings(patch: Partial<NotificationSettings>): NotificationSettings {
  return {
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
    ...patch,
  } as NotificationSettings;
}

beforeEach(() => {
  mockResponseListeners.length = 0;
  mockLastResponse = null;
  mockChannelCalls.length = 0;
  mockScheduled.length = 0;
  mockCancelled.length = 0;
  mockAlreadyScheduled = [];
  mockState = {
    notifications: settings({}),
    local: { reminder_sound: "default" },
  } as never;
});

describe("reminder channel", () => {
  it("gives the channel the style and the privacy rule", async () => {
    await syncReminderChannel(
      settings({ reminder_style: "fullscreen", hide_medication_name: true }),
      "default",
    );
    const channel = mockChannelCalls[0]!;
    expect(channel.id).toBe(REMINDER_CHANNEL_ID);
    expect(channel.config.importance).toBe(5); // MAX — heads-up and bypasses DND
    expect(channel.config.lockscreenVisibility).toBe(-1000); // SECRET
    expect(channel.config.sound).toBe("default");
  });

  it("silences the channel without faking a sound file", async () => {
    await syncReminderChannel(settings({ reminder_style: "standard" }), "none");
    const config = mockChannelCalls[0]!.config;
    expect(config.sound).toBeNull();
    expect(config.vibrationPattern).toEqual([]);
    expect(config.enableVibrate).toBe(false);
  });

  it("keeps the reminder text visible on the lock screen when names are not hidden", async () => {
    await syncReminderChannel(settings({ hide_medication_name: false }), "default");
    expect(mockChannelCalls[0]!.config.lockscreenVisibility).toBe(1); // PUBLIC
  });
});

describe("reminder content", () => {
  it("names the medication unless the account hides it", () => {
    expect(buildReminderContent(occurrence(), false).title).toContain("لوزارتان");
    const hidden = buildReminderContent(occurrence(), true);
    expect(JSON.stringify(hidden)).not.toContain("لوزارتان");
    expect(hidden.title).toBe("یادآور");
  });
});

describe("scheduling", () => {
  it("logout privacy sweep cancels only reminder notifications", async () => {
    mockAlreadyScheduled = [
      { identifier: "salamat-reminder-o1" },
      { identifier: "salamat-reminder-nudge-o1" },
      { identifier: "some-other-app-notification" },
    ];

    await cancelAllLocalReminderNotifications();

    expect(mockCancelled).toEqual([
      "salamat-reminder-o1",
      "salamat-reminder-nudge-o1",
    ]);
  });

  it("sweeps a nudge whose reminder is no longer coming", async () => {
    mockAlreadyScheduled = [{ identifier: "salamat-reminder-nudge-stale" }];
    await reconcileLocalNotifications([]);
    expect(mockCancelled).toContain("salamat-reminder-nudge-stale");
  });

  it("arms only the nearest 60 platform requests, regardless of input order", async () => {
    const many = Array.from({ length: 70 }, (_, i) =>
      occurrence({
        occurrence_id: `occ-${i}`,
        due_at: new Date(Date.now() + (i + 1) * 60 * 60 * 1000).toISOString(),
      }),
    ).reverse();

    await reconcileLocalNotifications(many);

    expect(mockScheduled).toHaveLength(60);
    const identifiers = mockScheduled.map((s) => s.identifier);
    expect(identifiers).toContain("salamat-reminder-occ-0");
    expect(identifiers).toContain("salamat-reminder-occ-59");
    expect(identifiers).not.toContain("salamat-reminder-occ-60");
  });

  it("a local-only pass reserves requests already held for server reminders", async () => {
    mockAlreadyScheduled = [
      ...Array.from({ length: 55 }, (_, i) => ({
        identifier: `salamat-reminder-server-${i}`,
      })),
      { identifier: "salamat-reminder-local-stale" },
    ];
    const local = Array.from({ length: 10 }, (_, i) =>
      occurrence({
        occurrence_id: `local-rec-${i}-1788240600000`,
        due_at: new Date(Date.now() + (i + 1) * 60 * 60 * 1000).toISOString(),
      }),
    );

    await reconcileLocalNotifications(local, {
      pruneUnlisted: true,
      pruneOnlyLocalOccurrences: true,
    });

    // 55 server requests survive, so only 5 of the 60-request budget remain.
    expect(mockScheduled).toHaveLength(5);
    expect(mockCancelled).not.toContain("salamat-reminder-server-0");
    expect(mockCancelled).toContain("salamat-reminder-local-stale");
  });

  it("a partial (Today) list must not prune future notifications", async () => {
    mockAlreadyScheduled = [{ identifier: "salamat-reminder-future-1" }];

    await reconcileLocalNotifications([occurrence()], {
      pruneUnlisted: false,
    });

    expect(mockCancelled).not.toContain("salamat-reminder-future-1");
  });

  it("does not schedule an instant that has already passed", async () => {
    await scheduleLocalNotificationForOccurrence(
      occurrence({ due_at: new Date(Date.now() - 60_000).toISOString() }),
    );
    expect(mockScheduled).toHaveLength(0);
  });

  it("schedules the reminder on the reminder channel, with a deep link", async () => {
    await scheduleLocalNotificationForOccurrence(occurrence());
    expect(mockScheduled).toHaveLength(1);
    const [first] = mockScheduled;
    expect(first!.trigger.type).toBe("date");
    expect(first!.trigger.channelId).toBe(REMINDER_CHANNEL_ID);
    expect(first!.content.data).toMatchObject({ occurrence_id: "o1" });
    expect(String((first!.content.data as Record<string, unknown>).deep_link)).toContain(
      "salamat://today/reminder/o1",
    );
  });

  it("adds a repeating nudge only when an interval is chosen", async () => {
    mockState = {
      notifications: settings({ repeat_interval_minutes: 15 }),
      local: { reminder_sound: "default" },
    } as never;
    await scheduleLocalNotificationForOccurrence(occurrence());
    expect(mockScheduled).toHaveLength(2);
    const nudge = mockScheduled[1]!;
    expect(nudge.trigger.type).toBe("timeInterval");
    expect(nudge.trigger.repeats).toBe(true);
    expect(Number(nudge.trigger.seconds)).toBeGreaterThanOrEqual(15 * 60);
  });

  it("cancels the nudge when the interval is turned off", async () => {
    mockState = {
      notifications: settings({ repeat_interval_minutes: null }),
      local: { reminder_sound: "default" },
    } as never;
    await scheduleLocalNotificationForOccurrence(occurrence());
    expect(mockCancelled).toContain("salamat-reminder-nudge-o1");
  });
});

describe("reconciliation on app start", () => {
  it("re-schedules what the OS no longer holds and drops stale rows", async () => {
    // An identifier the OS still holds for a reminder that is no longer in the
    // list — a plan deleted or completed elsewhere — must not keep firing.
    mockAlreadyScheduled = [{ identifier: "salamat-reminder-nudge-gone" }];
    await reconcileLocalNotifications([occurrence({ occurrence_id: "o2" })]);
    expect(mockScheduled.some((item) => item.identifier.includes("o2"))).toBe(true);
    expect(mockCancelled).toContain("salamat-reminder-nudge-gone");
  });
});

describe("drift-correct reconciliation (Prompt 14)", () => {
  it("re-arms a scheduled reminder whose time was edited — the OS must not fire the old time", async () => {
    const due = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const stale = due.getTime() - 3 * 60 * 60 * 1000; // the OLD schedule, 3h earlier
    mockAlreadyScheduled = [
      { identifier: "salamat-reminder-o1", trigger: { type: "date", date: stale } },
    ];
    await reconcileLocalNotifications([occurrence({ due_at: due.toISOString() })]);

    expect(mockCancelled).toContain("salamat-reminder-o1");
    expect(mockScheduled.some((item) => item.identifier === "salamat-reminder-o1")).toBe(true);
    const freshest = mockScheduled[mockScheduled.length - 1]!;
    expect(new Date(freshest.trigger.date as string | number).getTime()).toBeGreaterThan(stale);
  });

  it("leaves an already-correct schedule untouched — re-running reconcile is idempotent", async () => {
    const due = Date.now() + 2 * 60 * 60 * 1000;
    mockAlreadyScheduled = [
      {
        identifier: "salamat-reminder-o1",
        trigger: { type: "date", date: due },
        content: { data: { critical_reminder_enabled: false } },
      },
    ];
    await reconcileLocalNotifications([occurrence({ due_at: new Date(due).toISOString() })]);

    expect(mockScheduled).toHaveLength(0);
    expect(mockCancelled).toHaveLength(0);
  });

  it("upgrades a legacy request (armed before the critical flag existed) exactly once", async () => {
    const due = Date.now() + 2 * 60 * 60 * 1000;
    mockAlreadyScheduled = [
      { identifier: "salamat-reminder-o1", trigger: { type: "date", date: due } },
    ];
    await reconcileLocalNotifications([occurrence({ due_at: new Date(due).toISOString() })]);

    expect(mockCancelled).toContain("salamat-reminder-o1");
    expect(mockScheduled.some((item) => item.identifier === "salamat-reminder-o1")).toBe(true);
    const rearmed = mockScheduled.find((item) => item.identifier === "salamat-reminder-o1")!;
    expect(
      (rearmed.content.data as Record<string, unknown>).critical_reminder_enabled,
    ).toBe(false);
  });

  it("re-arms when the per-medication critical opt-in was toggled after arming", async () => {
    const due = Date.now() + 2 * 60 * 60 * 1000;
    mockAlreadyScheduled = [
      {
        identifier: "salamat-reminder-o1",
        trigger: { type: "date", date: due },
        content: { data: { critical_reminder_enabled: false } },
      },
    ];
    await reconcileLocalNotifications([
      occurrence({
        due_at: new Date(due).toISOString(),
        reminder: {
          entity: { custom_name: "لوزارتان ۵۰" },
          metadata: { critical_reminder_enabled: true },
        },
      }),
    ]);

    expect(mockCancelled).toContain("salamat-reminder-o1");
    const rearmed = mockScheduled.find((item) => item.identifier === "salamat-reminder-o1")!;
    expect(rearmed).toBeDefined();
    expect(
      (rearmed.content.data as Record<string, unknown>).critical_reminder_enabled,
    ).toBe(true);
  });
});

describe("notification tap routing (Prompt 14)", () => {
  const Linking = require("react-native").Linking;

  it("routes a tapped notification through its deep link", () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    try {
      installNotificationTapRouting();
      expect(mockResponseListeners).toHaveLength(1);

      mockResponseListeners[0]!({
        notification: {
          request: {
            content: {
              data: { deep_link: "salamat://today/reminder/o1", occurrence_id: "o1" },
            },
          },
        },
      });
      expect(openURL).toHaveBeenCalledWith("salamat://today/reminder/o1");
    } finally {
      openURL.mockRestore();
    }
  });

  it("the cold-start tap (the one that launched the app) is routed too", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    mockLastResponse = {
      notification: {
        request: {
          content: { data: { occurrence_id: "o9" } },
        },
      },
    };
    try {
      installNotificationTapRouting();
      await Promise.resolve(); // flush the getLastNotificationResponseAsync chain
      expect(openURL).toHaveBeenCalledWith("salamat://today/reminder/o9");
    } finally {
      openURL.mockRestore();
    }
  });

  it("a payload without any routing context is not pretended to be routed", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    try {
      installNotificationTapRouting();
      mockResponseListeners[0]!({
        notification: { request: { content: { data: { test: true } } } },
      });
      await Promise.resolve();
      expect(openURL).not.toHaveBeenCalled();
    } finally {
      openURL.mockRestore();
    }
  });
});
