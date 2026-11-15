// NOTE: `expo-notifications` is NOT imported statically here. Its main entry
// evaluates `DevicePushTokenAutoRegistration.fx`, whose module-scope
// `addPushTokenListener(...)` call THROWS in Expo Go (Android, SDK 53+).
// The module is loaded lazily via `loadNotificationsModule()` (see
// src/lib/settings/notificationsRuntime.ts) — never in Expo Go, always in a
// Development Build. See docs/TEMP_DISABLED_NOTIFICATIONS.md.
import { Platform, Linking, AppState } from "react-native";

import * as SecureStore from "expo-secure-store";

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
const snoozeIdentifierFor = (occurrenceId: string) =>
  `${REMINDER_ID_PREFIX}snooze-${occurrenceId}`;
const unattendedRetryIdentifierFor = (occurrenceId: string) =>
  `${REMINDER_ID_PREFIX}retry-${occurrenceId}`;
const isLocalOccurrenceNotification = (identifier: string) =>
  identifier.startsWith(`${REMINDER_ID_PREFIX}local-`) ||
  identifier.startsWith(`${REMINDER_ID_PREFIX}nudge-local-`) ||
  identifier.startsWith(`${REMINDER_ID_PREFIX}snooze-local-`) ||
  identifier.startsWith(`${REMINDER_ID_PREFIX}retry-local-`);

export const SYMPTOM_NOTIFICATION_CATEGORY_ID = "salamat-symptom-reminder";
export const SYMPTOM_SNOOZE_ACTION_ID = "salamat-symptom-snooze-5m";
export const SYMPTOM_DISMISS_ACTION_ID = "salamat-symptom-dismiss-occurrence";
export const SYMPTOM_SNOOZE_MINUTES = 5;
/**
 * Symptom reminders get at most ONE pre-armed follow-up, five minutes after
 * the primary fire. It is a one-shot request, not the medication repeating
 * nudge: completing, dismissing, snoozing or opening the entry cancels it,
 * and nothing re-arms it after it fires.
 */
export const MAX_SYMPTOM_UNATTENDED_RETRIES = 1;
const SYMPTOM_ACTION_FINGERPRINT_KEY =
  "salamat-symptom-notification-action-v1";
const DEFAULT_NOTIFICATION_ACTION_IDENTIFIER =
  "expo.modules.notifications.actions.DEFAULT";

type SymptomNotificationKind = "primary" | "snooze" | "unattended_retry";

export function isSymptomReminderOccurrence(
  occurrence: ReminderOccurrence,
): boolean {
  return occurrence.reminder?.entity_type === "symptom_plan";
}

function reminderMetadata(occurrence: ReminderOccurrence): Record<string, any> {
  return (
    occurrence.reminder?.metadata ??
    occurrence.reminder?.schedule_config?.metadata ??
    {}
  );
}

function isPendingOccurrence(occurrence: ReminderOccurrence): boolean {
  const status = String(occurrence.status).toUpperCase();
  return status === "PENDING" || status === "DUE";
}

function symptomDeepLink(occurrence: ReminderOccurrence): string {
  const params: string[] = [];
  if (occurrence.patient_id) {
    params.push(`patientId=${encodeURIComponent(occurrence.patient_id)}`);
  }
  if (occurrence.reminder?.entity_id) {
    params.push(
      `planId=${encodeURIComponent(occurrence.reminder.entity_id)}`,
    );
  }
  const query = params.length ? `?${params.join("&")}` : "";
  return `salamat://today/symptom/${encodeURIComponent(
    occurrence.occurrence_id,
  )}${query}`;
}

let symptomCategoryRegistration: Promise<void> | null = null;

/**
 * Register the two explicit symptom actions. Registration is idempotent in
 * Expo and is memoized here so every reconcile pass does not rewrite the
 * same category. Both actions intentionally keep the app in the background;
 * opening the entry remains the default notification tap.
 */
export function ensureSymptomNotificationCategory(): Promise<void> {
  if (!areLocalNotificationsActive()) return Promise.resolve();
  if (symptomCategoryRegistration) return symptomCategoryRegistration;

  const Notifications = loadNotificationsModule() as any;
  if (typeof Notifications.setNotificationCategoryAsync !== "function") {
    return Promise.resolve();
  }
  const registration: Promise<void> = Notifications.setNotificationCategoryAsync(
    SYMPTOM_NOTIFICATION_CATEGORY_ID,
    [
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
  )
    .then(() => undefined)
    .catch(() => undefined);
  symptomCategoryRegistration = registration;
  return registration;
}

/**
 * Per-medication critical opt-in, carried on the occurrence's reminder
 * metadata by both producers (server read model and the local-first view).
 * Anything other than an explicit true is a standard reminder.
 */
function occurrenceEntityType(occurrence: ReminderOccurrence): string {
  const entity = occurrence.reminder?.entity_type;
  if (entity === "activity_plan" || entity === "measurement_plan" || entity === "symptom_plan") return entity;
  return "medication";
}

export function isCriticalReminderOccurrence(
  occurrence: ReminderOccurrence,
): boolean {
  return occurrenceEntityType(occurrence) === "medication" && occurrence.reminder?.metadata?.critical_reminder_enabled === true;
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
function notificationDataForOccurrence(
  occurrence: ReminderOccurrence,
  kind: SymptomNotificationKind = "primary",
) {
  const metadata = reminderMetadata(occurrence);

  if (isSymptomReminderOccurrence(occurrence)) {
    return {
      entity_type: "symptom_plan",
      occurrence_id: occurrence.occurrence_id,
      patient_id: occurrence.patient_id,
      symptom_plan_id: occurrence.reminder?.entity_id,
      deep_link: symptomDeepLink(occurrence),
      notification_kind: kind,
      medication_plan_id: undefined,
      local_reminder_id:
        typeof metadata.local_reminder_id === "string"
          ? metadata.local_reminder_id
          : undefined,
      critical_reminder_enabled: false,
    };
  }

  const type = occurrenceEntityType(occurrence);
  return {
    entity_type: type,
    occurrence_id: occurrence.occurrence_id,
    patient_id: occurrence.patient_id || undefined,
    deep_link: `salamat://today/reminder/${encodeURIComponent(occurrence.occurrence_id)}${occurrence.patient_id ? `?patientId=${encodeURIComponent(occurrence.patient_id)}` : ""}`,
    medication_plan_id:
      type === "medication"
        ? occurrence.reminder?.entity_id ??
          (typeof metadata.medication_plan_id === "string" ? metadata.medication_plan_id : undefined)
        : undefined,
    local_reminder_id:
      typeof metadata.local_reminder_id === "string"
        ? metadata.local_reminder_id
        : undefined,
    critical_reminder_enabled: isCriticalReminderOccurrence(occurrence),
  };
}

/** Title/body for one occurrence, honouring the privacy setting. */
export function buildReminderContent(occurrence: ReminderOccurrence, hideName: boolean) {
  if (isSymptomReminderOccurrence(occurrence)) {
    // Never put symptom names on a lock screen. The backend metadata title
    // is a generic localized subject; the fallback is equally non-clinical.
    const metadata = reminderMetadata(occurrence);
    return {
      title:
        typeof metadata.title === "string" && metadata.title
          ? metadata.title
          : "یادآوری ثبت حال و علائم",
      body: "زمان ثبت حال و علائم فرارسیده است.",
    };
  }

  const type = occurrenceEntityType(occurrence);
  if (type === "measurement_plan" || type === "activity_plan") {
    return {
      title: type === "measurement_plan" ? "یادآوری اندازه‌گیری" : "یادآوری فعالیت",
      body: "زمان انجام برنامه فرا رسیده است. برای مشاهده جزئیات برنامه را باز کنید.",
    };
  }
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
  const isSymptom = isSymptomReminderOccurrence(occurrence);
  if (isSymptom) {
    await ensureSymptomNotificationCategory();
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      ...content,
      ...(isSymptom
        ? { categoryIdentifier: SYMPTOM_NOTIFICATION_CATEGORY_ID }
        : null),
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

  if (isSymptom) {
    // Symptoms deliberately do not inherit the medication repeating nudge.
    // Their policy is bounded: a single one-shot follow-up five minutes
    // later, replaced/cancelled by any explicit interaction below.
    await Notifications.cancelScheduledNotificationAsync(
      nudgeIdentifierFor(occurrence.occurrence_id),
    ).catch(() => undefined);
    await syncSymptomUnattendedRetry(occurrence, triggerDate);
  } else {
    await syncRepeatingNudge(occurrence, triggerDate);
  }
}

/** Arm (or replace) the single bounded symptom follow-up at primary + 5m. */
async function syncSymptomUnattendedRetry(
  occurrence: ReminderOccurrence,
  firstDue: Date,
) {
  const Notifications = loadNotificationsModule();
  const identifier = unattendedRetryIdentifierFor(occurrence.occurrence_id);
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(
    () => undefined,
  );

  const retryDate = new Date(
    firstDue.getTime() + SYMPTOM_SNOOZE_MINUTES * 60_000,
  );
  if (retryDate.getTime() <= Date.now()) return;

  await ensureSymptomNotificationCategory();
  await Notifications.scheduleNotificationAsync({
    content: {
      ...buildReminderContent(
        occurrence,
        useSettingsStore.getState().notifications.hide_medication_name,
      ),
      categoryIdentifier: SYMPTOM_NOTIFICATION_CATEGORY_ID,
      data: notificationDataForOccurrence(occurrence, "unattended_retry"),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: retryDate,
      ...(Platform.OS === "android"
        ? { channelId: channelIdForOccurrence(occurrence) }
        : null),
    },
    identifier,
  });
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
export function cancelAllLocalReminderNotifications(): Promise<void> {
  return serializeReconciliation(cancelAllLocalReminderNotificationsUnlocked);
}

async function cancelAllLocalReminderNotificationsUnlocked(): Promise<void> {
  if (!areLocalNotificationsActive()) return;
  const Notifications = loadNotificationsModule();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  let failed = false;
  for (const item of scheduled) {
    if (!item.identifier.startsWith(REMINDER_ID_PREFIX)) continue;
    try {
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
    } catch {
      // Continue sweeping the other requests, but never report a successful
      // privacy sweep if any known scheduled request could not be removed.
      failed = true;
    }
  }
  if (failed) throw new Error("reminder_notification_cancellation_failed");
}

export function cancelLocalNotificationForOccurrence(occurrenceId: string): Promise<void> {
  return serializeReconciliation(() => cancelLocalNotificationForOccurrenceUnlocked(occurrenceId));
}

async function cancelLocalNotificationForOccurrenceUnlocked(occurrenceId: string): Promise<void> {
  // TEMPORARILY DISABLED (Expo Go) — nothing is scheduled while the runtime
  // gate is closed, so there is nothing to cancel.
  if (!areLocalNotificationsActive()) return;

  const Notifications = loadNotificationsModule();
  for (const identifier of [
    identifierFor(occurrenceId),
    nudgeIdentifierFor(occurrenceId),
    snoozeIdentifierFor(occurrenceId),
    unattendedRetryIdentifierFor(occurrenceId),
  ]) {
    await Notifications.cancelScheduledNotificationAsync(identifier).catch(
      () => undefined,
    );
  }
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
    | {
        categoryIdentifier?: unknown;
        data?: {
          critical_reminder_enabled?: unknown;
          patient_id?: unknown;
          entity_type?: unknown;
          notification_kind?: unknown;
        };
      }
    | undefined;
  if (content?.data?.critical_reminder_enabled !== desiredCritical) {
    return true;
  }
  const type = occurrenceEntityType(occurrence);
  if (type === "medication" && (content?.data?.patient_id ?? null) !== (occurrence.patient_id || null)) return true;
  if ((type === "activity_plan" || type === "measurement_plan") && content?.data?.entity_type !== type) return true;
  if (isSymptomReminderOccurrence(occurrence)) {
    // A symptom request armed before the action category existed has the
    // right instant but no Snooze/Dismiss buttons and a medication payload.
    // That is presentation drift and must be re-armed once.
    if (
      content?.categoryIdentifier !== SYMPTOM_NOTIFICATION_CATEGORY_ID ||
      content.data?.entity_type !== "symptom_plan" ||
      content.data?.notification_kind !== "primary"
    ) {
      return true;
    }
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

function symptomAuxiliaryOccurrenceId(identifier: string): string | null {
  for (const prefix of [
    `${REMINDER_ID_PREFIX}snooze-`,
    `${REMINDER_ID_PREFIX}retry-`,
  ]) {
    if (identifier.startsWith(prefix)) {
      return identifier.slice(prefix.length) || null;
    }
  }
  return null;
}

/**
 * A just-fired symptom occurrence disappears from the future scheduling
 * window while its +5m snooze/retry is still legitimately armed. Preserve
 * only that near-future auxiliary request during an authoritative prune;
 * a far-future or unreadable auxiliary remains sweepable, and an occurrence
 * this pass explicitly lists as no longer pending always wins.
 */
function isNearFutureSymptomAuxiliary(
  item: { identifier: string; trigger?: unknown },
  terminalOccurrenceIds: ReadonlySet<string>,
): boolean {
  const occurrenceId = symptomAuxiliaryOccurrenceId(item.identifier);
  if (!occurrenceId || terminalOccurrenceIds.has(occurrenceId)) return false;
  const instant = scheduledTriggerInstant(item.trigger);
  if (!instant) return false;
  const now = Date.now();
  return (
    instant.getTime() > now &&
    instant.getTime() <=
      now + SYMPTOM_SNOOZE_MINUTES * 60_000 + DRIFT_TOLERANCE_MS
  );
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
      if ((permissions as any).status !== "granted") return "permission_denied";
    }
    return "available";
  } catch {
    return "unavailable";
  }
}

// Reconciliations read and mutate the same OS schedule. Serialize them so a
// stale, slower pass cannot finish after a later edit and re-arm old requests.
let reconciliationTail: Promise<void> = Promise.resolve();
function serializeReconciliation<T>(work: () => Promise<T>): Promise<T> {
  const operation = reconciliationTail.then(work);
  // A failed pass must not poison subsequent recovery/retry passes.
  reconciliationTail = operation.then(() => undefined, () => undefined);
  return operation;
}
export function reconcileLocalNotifications(
  occurrences: ReminderOccurrence[],
  options: ReconcileLocalNotificationsOptions = {},
): Promise<{ armedOccurrenceIds: string[] }> {
  return serializeReconciliation(() =>
    reconcileLocalNotificationsUnlocked(occurrences, options),
  );
}

async function reconcileLocalNotificationsUnlocked(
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
  const terminalListedOccurrenceIds = new Set(
    occurrences
      .filter((occurrence) => !isPendingOccurrence(occurrence))
      .map((occurrence) => occurrence.occurrence_id),
  );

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
      snoozeIdentifierFor(occurrence.occurrence_id),
      unattendedRetryIdentifierFor(occurrence.occurrence_id),
    ]),
  );
  const prunePlanIds = new Set(options.prunePlanIds ?? []);
  const reservedRequests = scheduled.filter((item) => {
    if (listedIdentifiers.has(item.identifier)) return false;
    if (!item.identifier.startsWith(REMINDER_ID_PREFIX)) return true;
    if (options.pruneUnlisted === false) return true;
    if (
      isNearFutureSymptomAuxiliary(item, terminalListedOccurrenceIds)
    ) {
      return true;
    }
    if (options.pruneOnlyLocalOccurrences !== true) return false;
    if (isLocalOccurrenceNotification(item.identifier)) return false;
    const planId = scheduledNotificationPlanId(item);
    return !(planId && prunePlanIds.has(planId));
  }).length;
  const availableRequests = Math.max(
    0,
    MAX_LOCAL_NOTIFICATION_REQUESTS - reservedRequests,
  );
  const seenOccurrenceIds = new Set<string>();
  const sortedCandidates = occurrences
    .filter((occurrence) => {
      if (seenOccurrenceIds.has(occurrence.occurrence_id)) return false;
      seenOccurrenceIds.add(occurrence.occurrence_id);
      return isPendingOccurrence(occurrence) && pendingTriggerDate(occurrence) !== null;
    })
    .sort(
      (a, b) =>
        (pendingTriggerDate(a)?.getTime() ?? 0) -
        (pendingTriggerDate(b)?.getTime() ?? 0),
    );
  const armingOrder: ReminderOccurrence[] = [];
  let remainingRequests = availableRequests;
  for (const occurrence of sortedCandidates) {
    // Symptom = primary + its one bounded retry. Medication keeps its
    // existing primary (+ optional repeating nudge) cost.
    const cost = isSymptomReminderOccurrence(occurrence)
      ? 1 + MAX_SYMPTOM_UNATTENDED_RETRIES
      : requestsPerOccurrence;
    if (cost > remainingRequests) continue;
    armingOrder.push(occurrence);
    remainingRequests -= cost;
  }
  const armingIds = new Set(armingOrder.map((o) => o.occurrence_id));

  for (const occurrence of occurrences) {
    const identifier = identifierFor(occurrence.occurrence_id);
    const nudge = nudgeIdentifierFor(occurrence.occurrence_id);
    const snooze = snoozeIdentifierFor(occurrence.occurrence_id);
    const retry = unattendedRetryIdentifierFor(occurrence.occurrence_id);
    const stillPending = isPendingOccurrence(occurrence);
    const isSymptom = isSymptomReminderOccurrence(occurrence);

    if (!stillPending) {
      // The original and every follow-up must go: a lone leftover nudge,
      // snooze or retry is the notification the user cannot explain and
      // cannot stop from the occurrence itself.
      if (
        scheduledIds.has(identifier) ||
        scheduledIds.has(nudge) ||
        scheduledIds.has(snooze) ||
        scheduledIds.has(retry)
      ) {
        await cancelLocalNotificationForOccurrenceUnlocked(occurrence.occurrence_id);
      }
      continue;
    }

    const triggerDate = pendingTriggerDate(occurrence);
    if (!triggerDate) {
      // The primary has fired/is due. Its symptom snooze or single retry
      // may still be legitimately armed a few minutes out; Today can see
      // this past-due pending row even though the future window cannot.
      if (isSymptom) {
        for (const auxiliaryId of [snooze, retry]) {
          const auxiliaryInstant = scheduledTriggerInstant(
            scheduledByIdentifier.get(auxiliaryId)?.trigger,
          );
          if (auxiliaryInstant && auxiliaryInstant.getTime() > Date.now()) {
            kept.add(auxiliaryId);
          }
        }
      }
      continue;
    }
    // Beyond the platform budget for this pass. With pruneUnlisted the sweep
    // below also removes any older OS entry for it; the next window arms it
    // when it is among the nearest remaining occurrences.
    if (!armingIds.has(occurrence.occurrence_id)) continue;

    kept.add(identifier);
    if (isSymptom) {
      kept.add(retry);
    } else {
      kept.add(nudge);
    }

    // Idempotent AND drift-correct: an identifier the OS already holds is left
    // alone ONLY while its fire instant still matches the occurrence. An
    // edited/rescheduled reminder must not keep firing at its old time.
    const heldInstant = scheduledTriggerInstant(scheduledByIdentifier.get(identifier)?.trigger);
    const drifted =
      !heldInstant ||
      Math.abs(heldInstant.getTime() - triggerDate.getTime()) > DRIFT_TOLERANCE_MS ||
      heldPresentationDiffers(scheduledByIdentifier.get(identifier), occurrence);

    if (drifted) {
      await cancelLocalNotificationForOccurrenceUnlocked(occurrence.occurrence_id);
      await scheduleLocalNotificationForOccurrence(occurrence);
    } else if (isSymptom) {
      // A correct primary with a missing/drifted bounded retry (app update,
      // partial OS state) gets exactly its one retry restored here.
      const expectedRetryTime =
        triggerDate.getTime() + SYMPTOM_SNOOZE_MINUTES * 60_000;
      const heldRetryInstant = scheduledTriggerInstant(
        scheduledByIdentifier.get(retry)?.trigger,
      );
      if (
        !heldRetryInstant ||
        Math.abs(heldRetryInstant.getTime() - expectedRetryTime) >
          DRIFT_TOLERANCE_MS
      ) {
        await syncSymptomUnattendedRetry(occurrence, triggerDate);
      }
    }
  }

  // A just-fired symptom occurrence may be absent from this future window
  // while its one snooze/retry is minutes away. Preserve only that bounded
  // near-future auxiliary; explicit terminal rows above have already won.
  for (const item of scheduled) {
    if (isNearFutureSymptomAuxiliary(item, terminalListedOccurrenceIds)) {
      kept.add(item.identifier);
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
        // This identifier came from the OS pending list. A failed prune is a
        // failed reconciliation, not an armed/clean state.
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  }

  return { armedOccurrenceIds: [...armingIds] };
}

interface NotificationResponseLike {
  actionIdentifier?: unknown;
  notification?: {
    date?: unknown;
    request?: {
      identifier?: unknown;
      content?: {
        title?: unknown;
        body?: unknown;
        categoryIdentifier?: unknown;
        data?: unknown;
      };
    };
  };
}

type SymptomNotificationPayload = Record<string, unknown> & {
  entity_type?: unknown;
  occurrence_id?: unknown;
  patient_id?: unknown;
  symptom_plan_id?: unknown;
  deep_link?: unknown;
};

export type SymptomNotificationDismissHandler = (args: {
  occurrenceId: string;
  payload: SymptomNotificationPayload;
}) => void | Promise<void>;

let registeredSymptomDismissHandler:
  | SymptomNotificationDismissHandler
  | undefined;

function symptomResponsePayload(
  response: NotificationResponseLike,
): SymptomNotificationPayload | null {
  const data = response.notification?.request?.content?.data;
  if (!data || typeof data !== "object") return null;
  const payload = data as SymptomNotificationPayload;
  const isSymptom =
    payload.entity_type === "symptom_plan" ||
    response.notification?.request?.content?.categoryIdentifier ===
      SYMPTOM_NOTIFICATION_CATEGORY_ID;
  if (!isSymptom || typeof payload.occurrence_id !== "string") return null;
  return payload.occurrence_id ? payload : null;
}

{}function symptomActionFingerprint(
  response: NotificationResponseLike,
  payload: SymptomNotificationPayload,
  actionIdentifier: string,
): string {
  const request = response.notification?.request;
  return JSON.stringify([
    payload.occurrence_id,
    typeof request?.identifier === "string" ? request.identifier : null,
    typeof response.notification?.date === "number" ||
    typeof response.notification?.date === "string"
      ? response.notification.date
      : null,
    actionIdentifier,
  ]);
}

async function hasHandledSymptomAction(
  fingerprint: string,
): Promise<boolean> {
  try {
    return (
      (await SecureStore.getItemAsync(SYMPTOM_ACTION_FINGERPRINT_KEY)) ===
      fingerprint
    );
  } catch {
    return false;
  }
}

async function markHandledSymptomAction(fingerprint: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(
      SYMPTOM_ACTION_FINGERPRINT_KEY,
      fingerprint,
    );
  } catch {
    // Deterministic notification/queue keys remain the second line of
    // defence when secure storage is unavailable.
  }
}

async function claimSymptomSnoozeResponse(fingerprint: string): Promise<boolean> {
  if (await hasHandledSymptomAction(fingerprint)) return false;
  await markHandledSymptomAction(fingerprint);
  return true;
}

async function dismissPresentedNotification(identifier: unknown): Promise<void> {
  if (typeof identifier !== "string" || !identifier) return;
  const Notifications = loadNotificationsModule() as any;
  if (typeof Notifications.dismissNotificationAsync === "function") {
    await Notifications.dismissNotificationAsync(identifier).catch(
      () => undefined,
    );
  }
}

/**
 * Handle the two explicit symptom notification actions.
 *
 * Snooze changes *only* this device's local notification timing: it cancels
 * the one unattended retry and arms one deterministic +5m request. It never
 * writes `override_time` and never touches the recurring plan. Dismiss is
 * delegated to the bootstrap-registered occurrence SKIP handler (the layer
 * that owns auth + the offline queue); it likewise affects only this
 * occurrence. Keeping that dependency injected preserves this module's
 * startup isolation — importing the queue here pulled `uuid`/SecureStore
 * into every notification consumer and test.
 */
export async function handleSymptomNotificationAction(
  response: NotificationResponseLike,
  onDismiss: SymptomNotificationDismissHandler | undefined =
    registeredSymptomDismissHandler,
): Promise<boolean> {
  const actionIdentifier =
    typeof response.actionIdentifier === "string"
      ? response.actionIdentifier
      : null;
  if (
    actionIdentifier !== SYMPTOM_SNOOZE_ACTION_ID &&
    actionIdentifier !== SYMPTOM_DISMISS_ACTION_ID
  ) {
    return false;
  }

  const payload = symptomResponsePayload(response);
  if (!payload) return true;
  const occurrenceId = payload.occurrence_id as string;
  const request = response.notification?.request;
  const Notifications = loadNotificationsModule();

  if (actionIdentifier === SYMPTOM_SNOOZE_ACTION_ID) {
    const claimed = await claimSymptomSnoozeResponse(
      symptomActionFingerprint(response, payload, actionIdentifier),
    );
    if (!claimed) return true;

    await ensureSymptomNotificationCategory();
    await Notifications.cancelScheduledNotificationAsync(
      unattendedRetryIdentifierFor(occurrenceId),
    ).catch(() => undefined);
    await Notifications.cancelScheduledNotificationAsync(
      snoozeIdentifierFor(occurrenceId),
    ).catch(() => undefined);

    const settings = useSettingsStore.getState();
    if (Platform.OS === "android") {
      await syncReminderChannel(
        settings.notifications,
        settings.local.reminder_sound,
      ).catch(() => undefined);
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title:
          typeof request?.content?.title === "string" && request.content.title
            ? request.content.title
            : "یادآوری ثبت حال و علائم",
        body:
          typeof request?.content?.body === "string" && request.content.body
            ? request.content.body
            : "زمان ثبت حال و علائم فرارسیده است.",
        categoryIdentifier: SYMPTOM_NOTIFICATION_CATEGORY_ID,
        data: { ...payload, notification_kind: "snooze" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + SYMPTOM_SNOOZE_MINUTES * 60_000),
        ...(Platform.OS === "android"
          ? { channelId: REMINDER_CHANNEL_ID }
          : null),
      },
      identifier: snoozeIdentifierFor(occurrenceId),
    });
    await dismissPresentedNotification(request?.identifier);
    return true;
  }

  const fingerprint = symptomActionFingerprint(
    response,
    payload,
    actionIdentifier,
  );
  if (!(await hasHandledSymptomAction(fingerprint))) {
    await onDismiss?.({ occurrenceId, payload });
  }
  await cancelLocalNotificationForOccurrence(occurrenceId);
  await markHandledSymptomAction(fingerprint);
  await dismissPresentedNotification(request?.identifier);
  return true;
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
export function installNotificationTapRouting(
  options: {
    onSymptomDismiss?: SymptomNotificationDismissHandler;
  } = {},
): () => void {
  // TEMPORARILY DISABLED (Expo Go) — no local notification can fire while the
  // runtime gate is closed, so there is nothing to route. The bootstrap keeps
  // its exact contract: a no-op uninstaller is returned.
  if (!areLocalNotificationsActive()) return () => undefined;

  registeredSymptomDismissHandler = options.onSymptomDismiss;
  const Notifications = loadNotificationsModule();
  void ensureSymptomNotificationCategory();
  let lastHandledAt = 0;

  const route = (data: unknown) => {
    if (!data || typeof data !== "object") return;
    const payload = data as SymptomNotificationPayload & {
      deep_link?: unknown;
      occurrence_id?: unknown;
    };
    let fallback: string | null = null;
    if (typeof payload.occurrence_id === "string" && payload.occurrence_id) {
      if (payload.entity_type === "symptom_plan") {
        const params: string[] = [];
        if (typeof payload.patient_id === "string") {
          params.push(`patientId=${encodeURIComponent(payload.patient_id)}`);
        }
        if (typeof payload.symptom_plan_id === "string") {
          params.push(
            `planId=${encodeURIComponent(payload.symptom_plan_id)}`,
          );
        }
        fallback = `salamat://today/symptom/${encodeURIComponent(
          payload.occurrence_id,
        )}${params.length ? `?${params.join("&")}` : ""}`;
      } else {
        fallback = `salamat://today/reminder/${payload.occurrence_id}`;
      }
    }
    const target =
      typeof payload.deep_link === "string" && payload.deep_link
        ? payload.deep_link
        : fallback;
    if (!target) return;
    void Linking.openURL(target).catch(() => undefined);
  };

  const handleResponse = (response: NotificationResponseLike) => {
    const actionIdentifier =
      typeof response.actionIdentifier === "string"
        ? response.actionIdentifier
        : null;
    if (
      actionIdentifier === SYMPTOM_SNOOZE_ACTION_ID ||
      actionIdentifier === SYMPTOM_DISMISS_ACTION_ID
    ) {
      void handleSymptomNotificationAction(response).catch(() => undefined);
      return;
    }
    // Unknown custom actions / OS swipe-dismiss responses are not a default
    // tap and must not route (or silently skip an occurrence).
    if (
      actionIdentifier &&
      actionIdentifier !== DEFAULT_NOTIFICATION_ACTION_IDENTIFIER
    ) {
      return;
    }

    // One tap, one route: the listener and the cold-start read can observe
    // the same response within the same instant on some SDK paths.
    const now = Date.now();
    if (now - lastHandledAt < 1_000) return;
    lastHandledAt = now;

    // Opening a symptom entry is interaction, so its pre-armed unattended
    // follow-up no longer has grounds to fire. A snooze, if one somehow
    // exists, was an explicit later request and is intentionally left.
    const symptomPayload = symptomResponsePayload(response);
    if (symptomPayload) {
      void Notifications.cancelScheduledNotificationAsync(
        unattendedRetryIdentifierFor(symptomPayload.occurrence_id as string),
      ).catch(() => undefined);
    }
    route(response.notification?.request?.content?.data);
  };

  const subscription = Notifications.addNotificationResponseReceivedListener(
    handleResponse as any,
  );

  void (Notifications as {
    getLastNotificationResponseAsync?: () => Promise<
      NotificationResponseLike | null
    >;
  })
    .getLastNotificationResponseAsync?.()
    .then((response) => {
      if (!response) return;
      handleResponse(response);
    })
    .catch(() => undefined);

  return () => {
    if (registeredSymptomDismissHandler === options.onSymptomDismiss) {
      registeredSymptomDismissHandler = undefined;
    }
    subscription.remove();
  };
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
