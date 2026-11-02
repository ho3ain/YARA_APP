import {
  SYMPTOM_DISMISS_ACTION_ID,
  SYMPTOM_NOTIFICATION_CATEGORY_ID,
  SYMPTOM_SNOOZE_ACTION_ID,
  buildReminderContent,
  cancelAllLocalReminderNotifications,
  handleSymptomNotificationAction,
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
const mockCategoryCalls: Array<{ id: string; actions: any[] }> = [];
const mockDismissedNotifications: string[] = [];
const mockSecureValues = new Map<string, string>();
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
  setNotificationCategoryAsync: jest.fn(async (id: string, actions: any[]) => {
    mockCategoryCalls.push({ id, actions });
  }),
  dismissNotificationAsync: jest.fn(async (id: string) => {
    mockDismissedNotifications.push(id);
  }),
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

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureValues.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureValues.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureValues.delete(key);
  }),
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
  mockCategoryCalls.length = 0;
  mockDismissedNotifications.length = 0;
  mockSecureValues.clear();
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

  it("reports a failed logout sweep while still attempting the remaining removals", async () => {
    mockAlreadyScheduled = [{ identifier: "salamat-reminder-first" }, { identifier: "salamat-reminder-second" }];
    const cancel = jest.requireMock("expo-notifications").cancelScheduledNotificationAsync as jest.Mock;
    cancel.mockRejectedValueOnce(new Error("native failure"));
    await expect(cancelAllLocalReminderNotifications()).rejects.toThrow("reminder_notification_cancellation_failed");
    expect(mockCancelled).toContain("salamat-reminder-second");
  });

  it("does not report a successful reconciliation when a stale OS request cannot be pruned", async () => {
    mockAlreadyScheduled = [{ identifier: "salamat-reminder-stale" }];
    const cancel = jest.requireMock("expo-notifications").cancelScheduledNotificationAsync as jest.Mock;
    cancel.mockRejectedValueOnce(new Error("native failure"));
    await expect(reconcileLocalNotifications([])).rejects.toThrow("native failure");
  });

  it("serializes overlapping reconciliations and the logout privacy sweep", async () => {
    const notifications = jest.requireMock("expo-notifications");
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => { release = resolve; });
    const getAll = notifications.getAllScheduledNotificationsAsync as jest.Mock;
    getAll.mockImplementationOnce(async () => { await blocked; return []; });
    getAll.mockImplementationOnce(async () => []);
    getAll.mockImplementationOnce(async () => mockScheduled);
    const initialCalls = getAll.mock.calls.length;
    const first = reconcileLocalNotifications([occurrence()]);
    const second = reconcileLocalNotifications([]);
    const logout = cancelAllLocalReminderNotifications();
    await Promise.resolve();
    expect(getAll.mock.calls.length - initialCalls).toBe(1);
    release();
    await Promise.all([first, second, logout]);
    expect(getAll.mock.calls.length - initialCalls).toBe(3);
    expect(mockScheduled.map((item) => item.identifier)).toContain("salamat-reminder-o1");
    expect(mockCancelled).toContain("salamat-reminder-o1");
  });

  it("continues to reconcile after an OS read error", async () => {
    const getAll = jest.requireMock("expo-notifications").getAllScheduledNotificationsAsync as jest.Mock;
    getAll.mockRejectedValueOnce(new Error("native failure"));
    await expect(reconcileLocalNotifications([])).rejects.toThrow("native failure");
    await expect(reconcileLocalNotifications([occurrence()])).resolves.toEqual({ armedOccurrenceIds: ["o1"] });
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

  it.each([10, 60, 100, 500])("caps %i future requests without duplicating identifiers", async (count) => {
    const many = Array.from({ length: count }, (_, i) => occurrence({ occurrence_id: `capacity-${i}`, due_at: new Date(Date.now() + (i + 1) * 60_000).toISOString() })).reverse();
    const result = await reconcileLocalNotifications(many);
    expect(result.armedOccurrenceIds).toHaveLength(Math.min(count, 60));
    expect(new Set(mockScheduled.map(item => item.identifier)).size).toBe(Math.min(count, 60));
    expect(mockScheduled).toHaveLength(Math.min(count, 60));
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
    expect(first!.content.data).toMatchObject({ occurrence_id: "o1", patient_id: "p1" });
    expect((first!.content.data as Record<string, unknown>).deep_link).toBe(
      "salamat://today/reminder/o1?patientId=p1",
    );
  });

  it.each(["measurement_plan", "activity_plan"])("keeps %s distinct from medication", async (entityType) => {
    await scheduleLocalNotificationForOccurrence(occurrence({ reminder: {
      entity_type: entityType, entity_id: "other-plan", entity: { custom_name: "private" },
      metadata: { critical_reminder_enabled: true },
    } }));
    const content = mockScheduled[0]!.content;
    expect(content.data).toMatchObject({ entity_type: entityType, occurrence_id: "o1" });
    expect((content.data as Record<string, unknown>).medication_plan_id).toBeUndefined();
    expect((content.data as Record<string, unknown>).critical_reminder_enabled).toBe(false);
    expect(JSON.stringify(content)).not.toContain("private");
    expect(String(content.body)).not.toContain("دارویی");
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

  it("arms a symptom reminder with actions and one bounded +5m retry, never the repeating nudge", async () => {
    mockState = {
      notifications: settings({ repeat_interval_minutes: 15 }),
      local: { reminder_sound: "default" },
    } as never;
    const due = new Date(Date.now() + 60 * 60 * 1000);
    const symptomOccurrence = occurrence({
      occurrence_id: "symptom-occ",
      due_at: due.toISOString(),
      reminder: {
        entity_type: "symptom_plan",
        entity_id: "plan-1",
        metadata: {
          title: "یادآوری ثبت علائم",
          symptoms: [{ id: "s1", name: "سردرد" }],
        },
      },
    });

    await scheduleLocalNotificationForOccurrence(symptomOccurrence);

    expect(mockScheduled).toHaveLength(2);
    const [primary, retry] = mockScheduled;
    expect(primary!.identifier).toBe("salamat-reminder-symptom-occ");
    expect(primary!.content.categoryIdentifier).toBe(
      SYMPTOM_NOTIFICATION_CATEGORY_ID,
    );
    expect(JSON.stringify(primary!.content)).not.toContain("سردرد");
    expect(primary!.content.data).toMatchObject({
      entity_type: "symptom_plan",
      occurrence_id: "symptom-occ",
      patient_id: "p1",
      symptom_plan_id: "plan-1",
      notification_kind: "primary",
      deep_link:
        "salamat://today/symptom/symptom-occ?patientId=p1&planId=plan-1",
    });

    expect(retry!.identifier).toBe("salamat-reminder-retry-symptom-occ");
    expect(retry!.trigger.type).toBe("date");
    expect(
      new Date(retry!.trigger.date as string | number).getTime() -
        due.getTime(),
    ).toBe(5 * 60 * 1000);
    expect(retry!.content.data).toMatchObject({
      notification_kind: "unattended_retry",
    });
    expect(
      mockScheduled.some((item) => item.trigger.repeats === true),
    ).toBe(false);
    expect(mockCancelled).toContain("salamat-reminder-nudge-symptom-occ");

    expect(mockCategoryCalls).toEqual([
      {
        id: SYMPTOM_NOTIFICATION_CATEGORY_ID,
        actions: [
          {
            identifier: SYMPTOM_SNOOZE_ACTION_ID,
            buttonTitle: "۵ دقیقه دیگر",
            options: { opensAppToForeground: false },
          },
          {
            identifier: SYMPTOM_DISMISS_ACTION_ID,
            buttonTitle: "رد این نوبت",
            options: { opensAppToForeground: false },
          },
        ],
      },
    ]);
  });

  it("does not prune a near-future symptom snooze just because its fired occurrence left the future window", async () => {
    mockAlreadyScheduled = [
      {
        identifier: "salamat-reminder-snooze-symptom-occ",
        trigger: { type: "date", date: Date.now() + 4 * 60 * 1000 },
      },
    ];

    await reconcileLocalNotifications([]);

    expect(mockCancelled).not.toContain(
      "salamat-reminder-snooze-symptom-occ",
    );
  });
});

describe("symptom notification actions", () => {
  const symptomPayload = {
    entity_type: "symptom_plan",
    occurrence_id: "symptom-occ",
    patient_id: "p1",
    symptom_plan_id: "plan-1",
    deep_link:
      "salamat://today/symptom/symptom-occ?patientId=p1&planId=plan-1",
    notification_kind: "primary",
  };
  const symptomResponse = (actionIdentifier: string) => ({
    actionIdentifier,
    notification: {
      date: 1_800_000_000_000,
      request: {
        identifier: "salamat-reminder-symptom-occ",
        content: {
          title: "یادآوری ثبت علائم",
          body: "زمان ثبت حال و علائم فرارسیده است.",
          categoryIdentifier: SYMPTOM_NOTIFICATION_CATEGORY_ID,
          data: { ...symptomPayload },
        },
      },
    },
  });

  it("snoozes exactly five minutes, replaces only the local follow-ups, and ignores the same response twice", async () => {
    const now = 1_800_000_100_000;
    const dateNow = jest.spyOn(Date, "now").mockReturnValue(now);
    const onDismiss = jest.fn(async () => undefined);
    try {
      const response = symptomResponse(SYMPTOM_SNOOZE_ACTION_ID);

      await expect(
        handleSymptomNotificationAction(response, onDismiss),
      ).resolves.toBe(true);

      expect(onDismiss).not.toHaveBeenCalled();
      expect(mockCancelled).toEqual([
        "salamat-reminder-retry-symptom-occ",
        "salamat-reminder-snooze-symptom-occ",
      ]);
      expect(mockScheduled).toHaveLength(1);
      const snooze = mockScheduled[0]!;
      expect(snooze.identifier).toBe(
        "salamat-reminder-snooze-symptom-occ",
      );
      expect(snooze.trigger.type).toBe("date");
      expect(
        new Date(snooze.trigger.date as string | number | Date).getTime(),
      ).toBe(now + 5 * 60 * 1000);
      expect(snooze.content.categoryIdentifier).toBe(
        SYMPTOM_NOTIFICATION_CATEGORY_ID,
      );
      expect(snooze.content.title).toBe("یادآوری ثبت علائم");
      expect(snooze.content.data).toMatchObject({
        ...symptomPayload,
        notification_kind: "snooze",
      });
      expect(mockDismissedNotifications).toEqual([
        "salamat-reminder-symptom-occ",
      ]);

      await expect(
        handleSymptomNotificationAction(response, onDismiss),
      ).resolves.toBe(true);
      expect(mockScheduled).toHaveLength(1);
      expect(mockCancelled).toHaveLength(2);
      expect(mockDismissedNotifications).toHaveLength(1);
      expect(onDismiss).not.toHaveBeenCalled();
    } finally {
      dateNow.mockRestore();
    }
  });

  it("dismiss delegates one occurrence SKIP, cancels all of its local requests, and does not enqueue the same response twice", async () => {
    const onDismiss = jest.fn(async () => undefined);
    const response = symptomResponse(SYMPTOM_DISMISS_ACTION_ID);

    await expect(
      handleSymptomNotificationAction(response, onDismiss),
    ).resolves.toBe(true);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith({
      occurrenceId: "symptom-occ",
      payload: symptomPayload,
    });
    expect(mockCancelled).toEqual([
      "salamat-reminder-symptom-occ",
      "salamat-reminder-nudge-symptom-occ",
      "salamat-reminder-snooze-symptom-occ",
      "salamat-reminder-retry-symptom-occ",
    ]);
    expect(mockScheduled).toHaveLength(0);
    expect(mockDismissedNotifications).toEqual([
      "salamat-reminder-symptom-occ",
    ]);

    await handleSymptomNotificationAction(response, onDismiss);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(mockScheduled).toHaveLength(0);
  });

  it("does not let a non-symptom or unknown action skip or snooze an occurrence", async () => {
    const onDismiss = jest.fn(async () => undefined);
    const medicationResponse = symptomResponse(SYMPTOM_DISMISS_ACTION_ID);
    const medicationContent = medicationResponse.notification.request
      .content as unknown as {
      categoryIdentifier?: unknown;
      data?: unknown;
    };
    medicationContent.categoryIdentifier = undefined;
    medicationContent.data = {
      entity_type: "medication",
      occurrence_id: "medication-occ",
    };

    await expect(
      handleSymptomNotificationAction(medicationResponse, onDismiss),
    ).resolves.toBe(true);
    await expect(
      handleSymptomNotificationAction(
        symptomResponse("some-other-action"),
        onDismiss,
      ),
    ).resolves.toBe(false);

    expect(onDismiss).not.toHaveBeenCalled();
    expect(mockScheduled).toHaveLength(0);
    expect(mockCancelled).toHaveLength(0);
    expect(mockDismissedNotifications).toHaveLength(0);
  });

  it("routes a symptom default tap to the entry and cancels only its unattended retry", async () => {
    const Linking = require("react-native").Linking;
    const openURL = jest
      .spyOn(Linking, "openURL")
      .mockResolvedValue(undefined);
    const onSymptomDismiss = jest.fn(async () => undefined);
    const uninstall = installNotificationTapRouting({ onSymptomDismiss });
    try {
      mockResponseListeners[0]!({
        ...symptomResponse(
          "expo.modules.notifications.actions.DEFAULT",
        ),
      });
      await Promise.resolve();

      expect(openURL).toHaveBeenCalledWith(symptomPayload.deep_link);
      expect(mockCancelled).toEqual([
        "salamat-reminder-retry-symptom-occ",
      ]);
      expect(onSymptomDismiss).not.toHaveBeenCalled();
      expect(mockScheduled).toHaveLength(0);
    } finally {
      uninstall();
      openURL.mockRestore();
    }
  });

  it("does not route an unknown custom action as if it were a tap", async () => {
    const Linking = require("react-native").Linking;
    const openURL = jest
      .spyOn(Linking, "openURL")
      .mockResolvedValue(undefined);
    const onSymptomDismiss = jest.fn(async () => undefined);
    const uninstall = installNotificationTapRouting({ onSymptomDismiss });
    try {
      mockResponseListeners[0]!(symptomResponse("unknown-action"));
      await Promise.resolve();

      expect(openURL).not.toHaveBeenCalled();
      expect(onSymptomDismiss).not.toHaveBeenCalled();
      expect(mockCancelled).toHaveLength(0);
      expect(mockScheduled).toHaveLength(0);
    } finally {
      uninstall();
      openURL.mockRestore();
    }
  });

  it("handles a cold-start symptom dismiss response through the registered queue handler", async () => {
    const onSymptomDismiss = jest.fn(async () => undefined);
    mockLastResponse = symptomResponse(SYMPTOM_DISMISS_ACTION_ID);
    const uninstall = installNotificationTapRouting({ onSymptomDismiss });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(onSymptomDismiss).toHaveBeenCalledTimes(1);
      expect(onSymptomDismiss).toHaveBeenCalledWith({
        occurrenceId: "symptom-occ",
        payload: symptomPayload,
      });
      expect(mockCancelled).toContain(
        "salamat-reminder-retry-symptom-occ",
      );
      expect(mockScheduled).toHaveLength(0);
    } finally {
      uninstall();
    }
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
        content: { data: { critical_reminder_enabled: false, patient_id: "p1" } },
      },
    ];
    await reconcileLocalNotifications([occurrence({ due_at: new Date(due).toISOString() })]);

    expect(mockScheduled).toHaveLength(0);
    expect(mockCancelled).toHaveLength(0);
  });

  it("re-arms an unchanged dose for the new patient after a local transfer", async () => {
    const due = Date.now() + 2 * 60 * 60 * 1000;
    mockAlreadyScheduled = [{
      identifier: "salamat-reminder-o1",
      trigger: { type: "date", date: due },
      content: { data: { critical_reminder_enabled: false, patient_id: "p1" } },
    }];
    await reconcileLocalNotifications([occurrence({ patient_id: "p2", due_at: new Date(due).toISOString() })]);
    expect(mockCancelled).toContain("salamat-reminder-o1");
    const rearmed = mockScheduled.find((item) => item.identifier === "salamat-reminder-o1")!;
    expect(rearmed.content.data).toMatchObject({ patient_id: "p2", deep_link: "salamat://today/reminder/o1?patientId=p2" });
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
