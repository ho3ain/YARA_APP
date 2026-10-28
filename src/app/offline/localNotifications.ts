// NOTE: `expo-notifications` is NOT imported statically here. Its main entry
// evaluates `DevicePushTokenAutoRegistration.fx`, whose module-scope
// `addPushTokenListener(...)` call THROWS in Expo Go (Android, SDK 53+).
// The module is loaded lazily via `loadNotificationsModule()` (see
// src/lib/settings/notificationsRuntime.ts) — never in Expo Go, always in a
// Development Build. See docs/TEMP_DISABLED_NOTIFICATIONS.md.
import { Platform, Linking, AppState } from "react-native";

import { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  CRITICAL_REMINDER_CHANNEL_ID,
  REMINDER_CHANNEL_ID,
  syncCriticalReminderChannel,
  syncReminderChannel,
} from "@/src/lib/settings/notificationChannel";
import {
  areLocalNotificationsActive,
  loadNotificationsModule,
} from "@/src/lib/settings/notificationsRuntime";

/**
 * Local (offline-capable) reminder notifications.
 *
 * Rewritten for two reasons. First, the handler returned `shouldShowAlert`, which
 * this SDK version no longer accepts, and passed a bare `Date` as a trigger —
 * i.e. the file did not typecheck, so its behaviour was whatever the old bundle
 * happened to contain.
 *
 * Second, and this is the part the settings screens depend on: a reminder is
 * posted through a *channel* on Android and through the notification content on
 * iOS, so the two user settings that concern reminders are applied here and
 * nowhere else can apply them:
 *
 *   - `hide_medication_name` — the drug name is removed from the title and the
 *     body, and the Android channel's lock-screen visibility becomes SECRET (which
 *     is also why the same flag is written to the channel, not just to payloads);
 *   - `reminder_style` + `reminder_sound` — mapped onto channel importance,
 *     vibration and sound by `syncReminderChannel`;
 *   - `repeat_interval_minutes` — an explicit repeating follow-up, scheduled
 *     *instead of* pretending the OS will re-fire a date trigger. It is cancelled
 *     as soon as the occurrence leaves PENDING/DUE, so a taken dose stops the
 *     nagging rather than leaving a timer that keeps going.
 */
// TEMPORARILY DISABLED (Expo Go) — the presentation handler only matters while
// local scheduling is active. With the runtime gate closed nothing is ever
// scheduled, so the registration is skipped too. Same code, just not reached;
// re-enable via src/lib/settings/notificationsRuntime.ts (see
// docs/TEMP_DISABLED_NOTIFICATIONS.md).
if (areLocalNotificationsActive()) {
  const Notifications = loadNotificationsModule();
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const state = useSettingsStore.getState();
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        // The sound choice is a device fact (which file the OS may play), so it
        // lives with the other local settings, not in the account row.
        shouldPlaySound: state.local.reminder_sound !== "none",
        // A loud style is the one case where the badge earns its keep: the user
        // asked for the intrusive presentation, so the icon count goes with it.
        shouldSetBadge: state.notifications.reminder_style !== "standard",
      };
    },
  });
}

const REMINDER_ID_PREFIX = "salamat-reminder-";
const identifierFor = (occurrenceId: string) => `${REMINDER_ID_PREFIX}${occurrenceId}`;
const nudgeIdentifierFor = (occurrenceId: string) => `${REMINDER_ID_PREFIX}nudge-${occurrenceId}`;
const isLocalOccurrenceNotification = (identifier: string) =>
  identifier.startsWith(`${REMINDER_ID_PREFIX}local-`) ||
  identifier.startsWith(`${REMINDER_ID_PREFIX}nudge-local-`);

/**
 * Per-medication critical opt-in, carried on the occurrence's reminder
 * metadata by both producers (server read model and the local-first view).
 * Anything other than an explicit true is a standard reminder.
 */
export function isCriticalReminderOccurrence(
  occurrence: ReminderOccurrence,
): boolean {
  return occurrence.reminder?.metadata?.critical_reminder_enabled === true;
}

function channelIdForOccurrence(occurrence: ReminderOccurrence): string {
  return isCriticalReminderOccurrence(occurrence)
    ? CRITICAL_REMINDER_CHANNEL_ID
    : REMINDER_CHANNEL_ID;
}

/**
 * The data payload every armed reminder carries. Beyond deep-linking, the
 * plan/local identities let reconciliation recognise (and, for local-first
 * passes, replace) exactly one medication plan's notifications, and the
 * critical flag is part of the drift check — toggling critical must re-arm
 * a future dose even when its fire instant does not move.
 */
function notificationDataForOccurrence(occurrence: ReminderOccurrence) {
  const metadata = occurrence.reminder?.metadata ?? {};
  return {
    entity_type: "medication",
    occurrence_id: occurrence.occurrence_id,
    deep_link: `salamat://today/reminder/${occurrence.occurrence_id}`,
    medication_plan_id:
      occurrence.reminder?.entity_id ??
      (typeof metadata.medication_plan_id === "string"
        ? metadata.medication_plan_id
        : undefined),
    local_reminder_id:
      typeof metadata.local_reminder_id === "string"
        ? metadata.local_reminder_id
        : undefined,
    critical_reminder_enabled: isCriticalReminderOccurrence(occurrence),
  };
}

/** Title/body for one occurrence, honouring the privacy setting. */
export function buildReminderContent(occurrence: ReminderOccurrence, hideName: boolean) {
  const medicationName = occurrence.reminder?.entity?.custom_name ?? null;

  if (hideName || !medicationName) {
    return {
      title: "یادآور",
      body: "یک یادآور برای شما زمان‌بندی شده است. برای دیدن جزئیات برنامه را باز کنید.",
    };
  }

  return {
    title: medicationName,
    body: "زمان مصرف یادآور دارویی شما فرا رسیده است.",
  };
}

export async function scheduleLocalNotificationForOccurrence(occurrence: ReminderOccurrence) {
  // TEMPORARILY DISABLED (Expo Go) — no local reminder is scheduled while the
  // runtime gate is closed. Early no-op; the full logic below is untouched.
  if (!areLocalNotificationsActive()) return;

  const Notifications = loadNotificationsModule();
  const settings = useSettingsStore.getState();
  const dateStr = occurrence.override_time || occurrence.due_at;
  const triggerDate = new Date(dateStr);

  if (Number.isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) {
    return;
  }

  const critical = isCriticalReminderOccurrence(occurrence);
  if (Platform.OS === "android") {
    if (critical) {
      await syncCriticalReminderChannel(
        settings.notifications,
        settings.local.reminder_sound,
      );
    } else {
      await syncReminderChannel(settings.notifications, settings.local.reminder_sound);
    }
  }

  const content = buildReminderContent(occurrence, settings.notifications.hide_medication_name);

  await Notifications.scheduleNotificationAsync({
    content: {
      ...content,
      // iOS: request the time-sensitive interruption level for a critical
      // medication. This is a request, not a guarantee — without the
      // entitlement in a rebuilt binary, or with the user's Focus settings
      // denying it, iOS presents it as a standard notification.
      ...(critical ? { interruptionLevel: "timeSensitive" as const } : null),
      data: notificationDataForOccurrence(occurrence),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      // `channelId` is the only Android-specific field that still matters here:
      // without it the OS picks the default channel and the user's sound,
      // importance and lock-screen settings for reminders are bypassed.
      ...(Platform.OS === "android"
        ? { channelId: channelIdForOccurrence(occurrence) }
        : null),
    },
    identifier: identifierFor(occurrence.occurrence_id),
  });

  await syncRepeatingNudge(occurrence, triggerDate);
}

/**
 * The follow-up nudge. A time-interval trigger repeats every N seconds until it
 * is cancelled, which is exactly the requested behaviour — so it is created only
 * while the occurrence is still pending, and `reconcile` below is what removes it.
 */
async function syncRepeatingNudge(occurrence: ReminderOccurrence, firstDue: Date) {
  // Only ever reached from a gated call site (the module is already loaded by
  // then, so this is a cheap registry lookup).
  const Notifications = loadNotificationsModule();
  const interval = useSettingsStore.getState().notifications.repeat_interval_minutes;
  const identifier = nudgeIdentifierFor(occurrence.occurrence_id);

  if (!interval || interval < 5) {
    await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
    return;
  }

  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);

  const seconds = Math.max(interval * 60, firstDue.getTime() - Date.now() + 1000 > 0
    ? Math.ceil((firstDue.getTime() - Date.now() + 1000) / 1000) + interval * 60
    : interval * 60);

  await Notifications.scheduleNotificationAsync({
    content: {
      ...buildReminderContent(occurrence, useSettingsStore.getState().notifications.hide_medication_name),
      ...(isCriticalReminderOccurrence(occurrence)
        ? { interruptionLevel: "timeSensitive" as const }
        : null),
      data: notificationDataForOccurrence(occurrence),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: true,
      ...(Platform.OS === "android"
        ? { channelId: channelIdForOccurrence(occurrence) }
        : null),
    },
    identifier,
  });
}

/**
 * Cancel every reminder notification this app has armed on the device.
 * Logout uses this as a privacy boundary: durable local records stay
 * account-scoped in storage, but an already-armed OS notification could
 * otherwise keep firing (and potentially naming a medication) for an
 * account no longer signed in on a shared device. A later sign-in rebuilds
 * the schedule from the account's server + local records.
 */
export async function cancelAllLocalReminderNotifications(): Promise<void> {
  if (!areLocalNotificationsActive()) return;
  const Notifications = loadNotificationsModule();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of scheduled) {
    if (!item.identifier.startsWith(REMINDER_ID_PREFIX)) continue;
    await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(
      () => undefined,
    );
  }
}

export async function cancelLocalNotificationForOccurrence(occurrenceId: string) {
  // TEMPORARILY DISABLED (Expo Go) — nothing is scheduled while the runtime
  // gate is closed, so there is nothing to cancel.
  if (!areLocalNotificationsActive()) return;

  const Notifications = loadNotificationsModule();
  await Notifications.cancelScheduledNotificationAsync(identifierFor(occurrenceId)).catch(
    () => undefined,
  );
  await Notifications.cancelScheduledNotificationAsync(nudgeIdentifierFor(occurrenceId)).catch(
    () => undefined,
  );
}

/**
 * The trigger instant an occurrence is supposed to fire at, or null when it is
 * unparseable/past. One definition, used by both the scheduler and the
 * reconciliation drift check — never a second interpretation.
 */
function pendingTriggerDate(occurrence: ReminderOccurrence): Date | null {
  const date = new Date(occurrence.override_time || occurrence.due_at);
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return null;
  return date;
}

/**
 * The instant the OS currently holds for a scheduled reminder trigger, or null
 * when the SDK hands us a shape we cannot read (interval nudges, etc.). Drift
 * beyond DRIFT_TOLERANCE_MS means an edit moved the reminder and the OS still
 * holds the old time — the stale fire the user cannot explain.
 */
function scheduledTriggerInstant(trigger: unknown): Date | null {
  if (!trigger || typeof trigger !== "object") return null;
  const raw = (trigger as { date?: unknown }).date;
  const date =
    raw instanceof Date
      ? raw
      : typeof raw === "number"
        ? new Date(raw)
        : typeof raw === "string"
          ? new Date(raw)
          : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return date;
}

/**
 * Presentation drift: the OS-held request was armed with a different
 * critical presentation than the occurrence now wants (the user toggled the
 * per-medication opt-in after it was scheduled). The fire instant can be
 * identical while the channel/interruption level is stale, so the trigger
 * check alone would leave the old presentation in place. Legacy requests
 * armed before the data payload existed report `undefined` and are treated
 * as drifted exactly once, which upgrades them in place.
 */
function heldPresentationDiffers(
  held: { content?: unknown; trigger?: unknown } | undefined,
  occurrence: ReminderOccurrence,
): boolean {
  if (!held) return true;
  const desiredCritical = isCriticalReminderOccurrence(occurrence);
  const content = held.content as
    | { data?: { critical_reminder_enabled?: unknown } }
    | undefined;
  if (content?.data?.critical_reminder_enabled !== desiredCritical) {
    return true;
  }
  if (Platform.OS === "android") {
    const trigger = held.trigger as { channelId?: unknown } | undefined;
    if (
      typeof trigger?.channelId === "string" &&
      trigger.channelId !== channelIdForOccurrence(occurrence)
    ) {
      return true;
    }
  }
  return false;
}

/** Anything within a minute is the same plan; beyond that it is a drift. */
const DRIFT_TOLERANCE_MS = 60_000;

/**
 * Conservative pending-request budget. iOS keeps at most 64 pending local
 * notifications per app; each occurrence may consume two requests (the dose
 * itself plus its repeating nudge), so reconciliation arms only the nearest
 * occurrences that fit and leaves headroom for non-reminder notifications.
 */
export const MAX_LOCAL_NOTIFICATION_REQUESTS = 60;

export interface ReconcileLocalNotificationsOptions {
  /**
   * True only when `occurrences` is the authoritative scheduling window
   * (the +7d sync). A partial list such as "today" must pass false: it may
   * arm/cancel the occurrences it lists, but must not sweep away tomorrow's
   * already-armed notifications merely because they are unlisted.
   */
  pruneUnlisted?: boolean;
  /**
   * Restrict the unlisted sweep to deterministic local-first occurrence
   * notifications. A local-only reconcile can cancel its own stale entries
   * without touching server-backed notifications it cannot see offline.
   */
  pruneOnlyLocalOccurrences?: boolean;
  /**
   * Medication plan ids whose previously armed (possibly server-occurrence)
   * notifications this pass is replacing. Armed requests carry their plan
   * id in the data payload, so a local-first edit can cancel exactly that
   * plan's stale server notifications offline instead of double-firing.
   * Requests armed before the payload existed cannot be recognised and are
   * left for the next authoritative window pass.
   */
  prunePlanIds?: string[];
}

function scheduledNotificationPlanId(item: {
  content?: unknown;
}): string | undefined {
  const content = item.content as
    | { data?: { medication_plan_id?: unknown } }
    | undefined;
  return typeof content?.data?.medication_plan_id === "string"
    ? content.data.medication_plan_id
    : undefined;
}

export type LocalNotificationAvailability =
  | "available"
  | "unavailable"
  | "permission_denied";

/**
 * Whether this build can actually schedule a local notification right now.
 * Returning a state (instead of throwing or silently no-opping) lets the
 * local reminder record persist an honest notification status.
 */
export async function getLocalNotificationAvailability(): Promise<LocalNotificationAvailability> {
  if (!areLocalNotificationsActive()) return "unavailable";
  try {
    const Notifications = loadNotificationsModule();
    if (typeof Notifications.getPermissionsAsync === "function") {
      const permissions = await Notifications.getPermissionsAsync();
      if (permissions.status !== "granted") return "permission_denied";
    }
    return "available";
  } catch {
    return "unavailable";
  }
}

export async function reconcileLocalNotifications(
  occurrences: ReminderOccurrence[],
  options: ReconcileLocalNotificationsOptions = {},
): Promise<{ armedOccurrenceIds: string[] }> {
  // TEMPORARILY DISABLED (Expo Go) — with scheduling bypassed there is no OS
  // schedule to reconcile against; the query data still flows to the UI.
  if (!areLocalNotificationsActive()) return { armedOccurrenceIds: [] };

  const Notifications = loadNotificationsModule();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const scheduledByIdentifier = new Map(scheduled.map((item) => [item.identifier, item]));
  const scheduledIds = new Set(scheduledByIdentifier.keys());
  const kept = new Set<string>();

  // Nearest-first selection within the OS request budget. Later occurrences
  // are picked up by the next foreground/window reconciliation as nearer
  // ones fire or are actioned.
  const nudgeInterval =
    useSettingsStore.getState().notifications.repeat_interval_minutes;
  const requestsPerOccurrence = nudgeInterval && nudgeInterval >= 5 ? 2 : 1;
  // A partial or local-only pass must not spend requests the OS is already
  // holding for notifications this pass may not prune. Reserve those first;
  // otherwise an offline local reconcile could silently push the combined
  // server + local set beyond the platform budget.
  const listedIdentifiers = new Set(
    occurrences.flatMap((occurrence) => [
      identifierFor(occurrence.occurrence_id),
      nudgeIdentifierFor(occurrence.occurrence_id),
    ]),
  );
  const prunePlanIds = new Set(options.prunePlanIds ?? []);
  const reservedRequests = scheduled.filter((item) => {
    if (listedIdentifiers.has(item.identifier)) return false;
    if (!item.identifier.startsWith(REMINDER_ID_PREFIX)) return true;
    if (options.pruneUnlisted === false) return true;
    if (options.pruneOnlyLocalOccurrences !== true) return false;
    if (isLocalOccurrenceNotification(item.identifier)) return false;
    const planId = scheduledNotificationPlanId(item);
    return !(planId && prunePlanIds.has(planId));
  }).length;
  const availableRequests = Math.max(
    0,
    MAX_LOCAL_NOTIFICATION_REQUESTS - reservedRequests,
  );
  const maxOccurrences = Math.floor(
    availableRequests / requestsPerOccurrence,
  );
  const seenOccurrenceIds = new Set<string>();
  const armingOrder = occurrences
    .filter((occurrence) => {
      if (seenOccurrenceIds.has(occurrence.occurrence_id)) return false;
      seenOccurrenceIds.add(occurrence.occurrence_id);
      const stillPending =
        occurrence.status === "PENDING" || occurrence.status === "DUE";
      return stillPending && pendingTriggerDate(occurrence) !== null;
    })
    .sort(
      (a, b) =>
        (pendingTriggerDate(a)?.getTime() ?? 0) -
        (pendingTriggerDate(b)?.getTime() ?? 0),
    )
    .slice(0, maxOccurrences);
  const armingIds = new Set(armingOrder.map((o) => o.occurrence_id));

  for (const occurrence of occurrences) {
    const identifier = identifierFor(occurrence.occurrence_id);
    const nudge = nudgeIdentifierFor(occurrence.occurrence_id);
    const stillPending = occurrence.status === "PENDING" || occurrence.status === "DUE";

    if (!stillPending) {
      // Both the original and the repeating follow-up must go: a lone leftover
      // nudge is the notification the user cannot explain and cannot stop.
      if (scheduledIds.has(identifier) || scheduledIds.has(nudge)) {
        await cancelLocalNotificationForOccurrence(occurrence.occurrence_id);
      }
      continue;
    }

    const triggerDate = pendingTriggerDate(occurrence);
    if (!triggerDate) continue;
    // Beyond the platform budget for this pass. With pruneUnlisted the sweep
    // below also removes any older OS entry for it; the next window arms it
    // when it is among the nearest remaining occurrences.
    if (!armingIds.has(occurrence.occurrence_id)) continue;

    kept.add(identifier);
    kept.add(nudge);

    // Idempotent AND drift-correct: an identifier the OS already holds is left
    // alone ONLY while its fire instant still matches the occurrence. An
    // edited/rescheduled reminder must not keep firing at its old time.
    const heldInstant = scheduledTriggerInstant(scheduledByIdentifier.get(identifier)?.trigger);
    const drifted =
      !heldInstant ||
      Math.abs(heldInstant.getTime() - triggerDate.getTime()) > DRIFT_TOLERANCE_MS ||
      heldPresentationDiffers(scheduledByIdentifier.get(identifier), occurrence);

    if (drifted) {
      await cancelLocalNotificationForOccurrence(occurrence.occurrence_id);
      await scheduleLocalNotificationForOccurrence(occurrence);
    }
  }

  // Anything the OS still holds for a reminder that is no longer pending has to
  // go, even when the occurrence itself is absent from the response: a plan
  // deleted overnight leaves a repeating nudge behind, and that is the one
  // notification the user can neither explain nor stop.
  if (options.pruneUnlisted !== false) {
    for (const item of scheduled) {
      if (options.pruneOnlyLocalOccurrences) {
        const planId = scheduledNotificationPlanId(item);
        const targetedPlan = planId ? prunePlanIds.has(planId) : false;
        if (!isLocalOccurrenceNotification(item.identifier) && !targetedPlan) {
          continue;
        }
      }
      if (item.identifier.startsWith(REMINDER_ID_PREFIX) && !kept.has(item.identifier)) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(
          () => undefined,
        );
      }
    }
  }

  return { armedOccurrenceIds: [...armingIds] };
}

/**
 * Notification tap → the deep link the payload carries.
 *
 * Both entry paths are installed: the listener covers taps while the app is
 * alive/backgrounded, the last-response read covers the cold start (the tap
 * that LAUNCHED the app arrives before any listener can exist). The payload's
 * `deep_link` is the route of record; a payload without it but with an
 * `occurrence_id` synthesizes the same route, and a payload with neither is
 * ignored — a generic open must not be pretended to be a routed one.
 *
 * `Linking.openURL` rides the app's EXISTING linking configuration
 * (`salamat://today/reminder/:occurrenceId`) — this module starts no second
 * navigation mechanism, and a stale/failed link resolves to the app simply
 * opening (never a crash, never a dead screen).
 */
export function installNotificationTapRouting(): () => void {
  // TEMPORARILY DISABLED (Expo Go) — no local notification can fire while the
  // runtime gate is closed, so there is nothing to route. The bootstrap keeps
  // its exact contract: a no-op uninstaller is returned.
  if (!areLocalNotificationsActive()) return () => undefined;

  const Notifications = loadNotificationsModule();
  let lastHandledAt = 0;

  const route = (data: unknown) => {
    if (!data || typeof data !== "object") return;
    const payload = data as { deep_link?: unknown; occurrence_id?: unknown };
    const target =
      typeof payload.deep_link === "string" && payload.deep_link
        ? payload.deep_link
        : typeof payload.occurrence_id === "string" && payload.occurrence_id
          ? `salamat://today/reminder/${payload.occurrence_id}`
          : null;
    if (!target) return;
    void Linking.openURL(target).catch(() => undefined);
  };

  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response: { notification?: { request?: { content?: { data?: unknown } } } }) => {
      // One tap, one route: the listener and the cold-start read can observe
      // the same response within the same instant on some SDK paths.
      const now = Date.now();
      if (now - lastHandledAt < 1_000) return;
      lastHandledAt = now;
      route(response?.notification?.request?.content?.data);
    },
  );

  void (Notifications as { getLastNotificationResponseAsync?: () => Promise<{ notification?: { request?: { content?: { data?: unknown } } } | null }> })
    .getLastNotificationResponseAsync?.()
    .then((response) => {
      if (!response) return;
      route(response.notification?.request?.content?.data);
    })
    .catch(() => undefined);

  return () => subscription.remove();
}

/**
 * Reconciliation must also run when the app comes back to the foreground: the
 * OS may have moved timezones, the user may have flipped the notification
 * permission in system settings, and edits from other devices only land when
 * the queries refetch. One AppState edge — `active` — drives all three through
 * the same reconcile path; the mounted hook owns the cadence.
 */
export function onAppActive(handler: () => void): () => void {
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") handler();
  });
  return () => subscription.remove();
}
