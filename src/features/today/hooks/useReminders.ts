import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { reminderApi, type ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
export type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useNetInfo } from "@react-native-community/netinfo";
import type { SnoozeDurationMinutes } from "../components/ReminderSnoozeModal";

import { v4 as uuidv4 } from "uuid";

import {
  cancelLocalNotificationForOccurrence,
  onAppActive,
  reconcileLocalNotifications,
} from "@/src/app/offline/localNotifications";
import {
  useAccountStore,
  useHasServerPatientContext,
  withSelfPatientProfileLearning,
} from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  buildLocalMedicationOccurrences,
  buildLocalMedicationOccurrencesForDay,
  suppressStaleServerOccurrences,
} from "@/src/features/reminder/local/localMedicationOccurrenceView";
import {
  localNotificationSignature,
  reconcileLocalMedicationNotifications,
} from "@/src/features/reminder/local/localMedicationNotifications";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import {
  isLocalOccurrenceId,
  parseLocalOccurrenceId,
  type LocalMedicationReminderRecord,
} from "@/src/features/reminder/local/localMedicationReminder.types";
import {
  applyLocalInventoryConsumption,
  revertLocalInventoryConsumption,
  parseDoseQuantity,
} from "@/src/features/reminder/local/localMedicationManagement";
import { useTreatmentPlanStore } from "@/src/features/treatment/state/treatmentPlanStore";
import { useCustomMeasurementStore } from "@/src/features/treatment/state/customMeasurementStore";
import {
  buildLocalTreatmentPlanOccurrences,
  filterStaleTreatmentServerOccurrences,
} from "@/src/features/treatment/utils/treatmentOccurrences";

export const reminderKeys = {
  all: ["reminders"] as const,
  todays: () => [...reminderKeys.all, "today"] as const,
  window: (patientId?: string) => [...reminderKeys.all, "window", patientId] as const,
  today: (patientId?: string, date?: string) => [...reminderKeys.todays(), patientId, date] as const,
  performances: () => [...reminderKeys.all, "performance"] as const,
  performance: (patientId?: string, from?: string, to?: string) => [...reminderKeys.performances(), patientId, from, to] as const,
  streaks: () => [...reminderKeys.all, "streak"] as const,
  streak: (patientId?: string) => [...reminderKeys.streaks(), patientId] as const,
};

function useVisibleLocalMedicationRecords(
  patientId?: string,
): LocalMedicationReminderRecord[] {
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const activePersonId = useAccountStore((state) => state.activePerson?.id);
  const records = useLocalMedicationReminderStore((state) => state.records);
  const hydrate = useLocalMedicationReminderStore((state) => state.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  return useMemo(
    () =>
      selectLocalMedicationReminders(
        records,
        ownerUserId,
        patientId ?? activePersonId,
      ),
    [records, ownerUserId, patientId, activePersonId],
  );
}

/**
 * An explicit patient id is itself the requested subject. Without one, the
 * backend resolves the actor's self Patient; once that profile is known to
 * be absent, server reminder reads are gated while durable local records
 * continue to render below.
 */
function useRequestedPatientContext(patientId?: string): boolean {
  const hasImplicitPatientContext = useHasServerPatientContext();
  return Boolean(patientId) || hasImplicitPatientContext;
}

function occurrenceMergeKey(occurrence: ReminderOccurrence): string {
  return `${occurrence.reminder?.entity_id ?? occurrence.reminder_id}|${Date.parse(occurrence.due_at)}`;
}

function occurrenceTitleTimeKey(occurrence: ReminderOccurrence): string {
  const candidates = [
    occurrence.reminder?.schedule_config?.metadata?.measurement_name,
    occurrence.reminder?.schedule_config?.metadata?.activity_name,
    occurrence.reminder?.schedule_config?.metadata?.symptom_name,
    occurrence.reminder?.schedule_config?.metadata?.medication_name,
    occurrence.reminder?.metadata?.measurement_name,
    occurrence.reminder?.metadata?.activity_name,
    occurrence.reminder?.metadata?.symptom_name,
    occurrence.reminder?.metadata?.medication_name,
    occurrence.reminder?.metadata?.displayName,
    occurrence.reminder?.metadata?.title,
    occurrence.reminder?.metadata?.custom_name,
    occurrence.reminder?.title,
    occurrence.reminder?.custom_name,
    occurrence.reminder?.entity?.name,
    occurrence.reminder?.entity?.custom_name,
    occurrence.reminder?.entity?.medication?.name,
  ];
  const title = (
    candidates.find((t) => typeof t === "string" && t.trim().length > 0) ?? ""
  )
    .trim()
    .toLowerCase();

  const dueMs = Date.parse(occurrence.due_at);
  const d = new Date(Number.isNaN(dueMs) ? 0 : dueMs);
  const timeSlot = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}-${d.getUTCHours()}:${d.getUTCMinutes()}`;
  return `${title}|${timeSlot}`;
}

export function normalizeOccurrence(occurrence: ReminderOccurrence): ReminderOccurrence {
  const rawStatus = (occurrence.status ?? "DUE").toUpperCase();
  const normalizedStatus =
    rawStatus === "COMPLETED" ||
    rawStatus === "SKIPPED" ||
    rawStatus === "MISSED" ||
    rawStatus === "CANCELLED" ||
    rawStatus === "PROCESSING"
      ? (rawStatus as ReminderOccurrence["status"])
      : "DUE";

  return {
    ...occurrence,
    status: normalizedStatus,
  };
}

function mergeOccurrences(
  server: ReminderOccurrence[],
  local: ReminderOccurrence[],
): ReminderOccurrence[] {
  const normServer = server.map(normalizeOccurrence);
  const normLocal = local.map(normalizeOccurrence);

  const localByIdKey = new Map(
    normLocal.map((occurrence) => [occurrenceMergeKey(occurrence), occurrence]),
  );
  const localByTitleTimeKey = new Map(
    normLocal.map((occurrence) => [
      occurrenceTitleTimeKey(occurrence),
      occurrence,
    ]),
  );

  const serverKeys = new Set<string>();
  for (const occurrence of normServer) {
    serverKeys.add(occurrenceMergeKey(occurrence));
    serverKeys.add(occurrenceTitleTimeKey(occurrence));
  }

  // A local twin of a server occurrence is this device's newest truth for
  // presentation metadata (e.g. a critical-reminder toggle that has not
  // synced yet). The server row keeps its identity/status — actions still
  // target the real occurrence — but its metadata is overlaid so Today and
  // the notification reconciler do not keep using the stale presentation.
  const mergedServer = normServer.map((occurrence) => {
    const twin =
      localByIdKey.get(occurrenceMergeKey(occurrence)) ||
      localByTitleTimeKey.get(occurrenceTitleTimeKey(occurrence));

    if (!twin?.reminder) return occurrence;
    return {
      ...occurrence,
      reminder: occurrence.reminder
        ? {
            ...occurrence.reminder,
            schedule_config:
              twin.reminder.schedule_config ??
              occurrence.reminder.schedule_config,
            metadata: {
              ...(occurrence.reminder.metadata ?? {}),
              ...(twin.reminder.metadata ?? {}),
            },
            entity: {
              ...(occurrence.reminder.entity ?? {}),
              ...(twin.reminder.entity ?? {}),
            },
          }
        : twin.reminder,
    };
  });

  const uniqueLocal = normLocal.filter(
    (occurrence) =>
      !serverKeys.has(occurrenceMergeKey(occurrence)) &&
      !serverKeys.has(occurrenceTitleTimeKey(occurrence)),
  );

  return [...mergedServer, ...uniqueLocal].sort(
    (a, b) => Date.parse(a.due_at) - Date.parse(b.due_at),
  );
}

async function applyLocalOccurrenceAction(
  id: string,
  status: "completed" | "skipped" | "edited",
  patch: { overrideTime?: string; overrideDose?: string; note?: string } = {},
): Promise<void> {
  const parsed = parseLocalOccurrenceId(id);
  if (!parsed) throw new Error("invalid local occurrence id");
  const store = useLocalMedicationReminderStore.getState();
  await store.hydrate();
  const ownerUserId = useAuthStore.getState().user?.user_id;
  const record = store.records.find(
    (item) =>
      item.localId === parsed.localId &&
      (!ownerUserId || !item.ownerUserId || item.ownerUserId === ownerUserId),
  ) ?? store.records.find((item) => item.localId === parsed.localId);

  if (record) {
    const dueKey = parsed.dueAt.toISOString();
    const existing = record.occurrenceActions[dueKey];

    if (status === "completed" && existing?.status !== "completed") {
      const doseQty = parseDoseQuantity(
        patch.overrideDose ?? record.submission?.schedule?.quantity_per_dose ?? "1",
      );
      await store.applyManagementUpdate(record.localId, (curr) =>
        applyLocalInventoryConsumption(curr, {
          quantity: doseQty,
          clientEventId: uuidv4(),
          reason: "مصرف دارو",
        }),
      );
    }

    await store.setOccurrenceAction(record.localId, dueKey, {
      status:
        status === "edited" && existing && existing.status !== "edited"
          ? existing.status
          : status,
      actionedAt: new Date().toISOString(),
      overrideTime: patch.overrideTime ?? existing?.overrideTime,
      overrideDose: patch.overrideDose ?? existing?.overrideDose,
      note: patch.note ?? existing?.note,
      syncState: "pending",
      serverOccurrenceId: existing?.serverOccurrenceId,
    });
    await cancelLocalNotificationForOccurrence(id).catch(() => undefined);
    const records = selectLocalMedicationReminders(
      useLocalMedicationReminderStore.getState().records,
      ownerUserId,
    );
    void reconcileLocalMedicationNotifications(records).catch(() => undefined);
    return;
  }

  // Check treatment plans
  const treatmentStore = useTreatmentPlanStore.getState();
  await treatmentStore.hydrate();
  const plan = treatmentStore.plans.find((p) => p.id === parsed.localId);
  if (plan) {
    const dueKey = parsed.dueAt.toISOString();
    await treatmentStore.setOccurrenceAction(plan.id, dueKey, {
      status,
      actionedAt: new Date().toISOString(),
      overrideTime: patch.overrideTime,
      overrideDose: patch.overrideDose,
      note: patch.note,
    });
    await cancelLocalNotificationForOccurrence(id).catch(() => undefined);
    return;
  }

  throw new Error("local reminder record not found");
}

async function applyLocalOccurrenceUndo(id: string): Promise<void> {
  const parsed = parseLocalOccurrenceId(id);
  if (!parsed) return;
  const store = useLocalMedicationReminderStore.getState();
  await store.hydrate();
  const ownerUserId = useAuthStore.getState().user?.user_id;
  const record = store.records.find(
    (item) =>
      item.localId === parsed.localId &&
      (!ownerUserId || !item.ownerUserId || item.ownerUserId === ownerUserId),
  ) ?? store.records.find((item) => item.localId === parsed.localId);

  if (record) {
    const dueKey = parsed.dueAt.toISOString();
    const existing = record.occurrenceActions[dueKey];
    if (existing?.status === "completed") {
      const doseQty = parseDoseQuantity(
        existing.overrideDose ?? record.submission?.schedule?.quantity_per_dose ?? "1",
      );
      await store.applyManagementUpdate(record.localId, (curr) =>
        revertLocalInventoryConsumption(curr, {
          quantity: doseQty,
          clientEventId: uuidv4(),
          reason: "لغو ثبت مصرف دارو",
        }),
      );
    }
    const nextActions = { ...record.occurrenceActions };
    delete nextActions[dueKey];
    await store.updateRecord(record.localId, (r) => ({
      ...r,
      occurrenceActions: nextActions,
      updatedAt: new Date().toISOString(),
    }));
    return;
  }

  const treatmentStore = useTreatmentPlanStore.getState();
  await treatmentStore.hydrate();
  const plan = treatmentStore.plans.find((p) => p.id === parsed.localId);
  if (plan) {
    const dueKey = parsed.dueAt.toISOString();
    await treatmentStore.clearOccurrenceAction(plan.id, dueKey);
  }
}

export function useTodayReminders(
  patientId?: string,
  date?: string,
  options?: { enabled?: boolean },
) {
  const localRecords = useVisibleLocalMedicationRecords(patientId);
  const hasPatientContext = useRequestedPatientContext(patientId);
  const treatmentPlans = useTreatmentPlanStore((s) => s.plans);
  const deletedPlanIds = useTreatmentPlanStore((s) => s.deletedPlanIds);
  const deletedPlanTitles = useTreatmentPlanStore((s) => s.deletedPlanTitles);
  const customMeasurements = useCustomMeasurementStore(
    (s) => s.customMeasurements,
  );

  const hydrateMedicationReminders = useLocalMedicationReminderStore(
    (s) => s.hydrate,
  );
  const hydrateTreatmentPlans = useTreatmentPlanStore((s) => s.hydrate);
  const hydrateCustomMeasurements = useCustomMeasurementStore(
    (s) => s.hydrate,
  );

  useEffect(() => {
    void hydrateMedicationReminders();
    void hydrateTreatmentPlans();
    void hydrateCustomMeasurements();
  }, [
    hydrateMedicationReminders,
    hydrateTreatmentPlans,
    hydrateCustomMeasurements,
  ]);

  const query = useQuery({
    queryKey: reminderKeys.today(patientId, date),
    queryFn: async () => {
      const data = await withSelfPatientProfileLearning(patientId, () =>
        reminderApi.getToday(patientId, date),
      );
      // Today is a partial list: it may arm/cancel today's rows, but it must
      // never prune the +7d window's future notifications as "unlisted".
      // useNotificationWindowSync owns the authoritative pruning pass.
      try {
        await reconcileLocalNotifications(
          filterStaleTreatmentServerOccurrences(
            suppressStaleServerOccurrences(data, localRecords),
            treatmentPlans,
            customMeasurements,
            deletedPlanIds,
            deletedPlanTitles,
          ),
          { pruneUnlisted: false },
        );
      } catch (e) {
        if (__DEV__) {
          console.log("Local notifications issue", e);
        }
      }
      return data;
    },
    enabled: hasPatientContext && (options?.enabled ?? true),
    staleTime: 30_000,
  });

  const day = useMemo(() => {
    return date ? new Date(`${date}T00:00:00`) : new Date();
  }, [date]);

  const localOccurrences = useMemo(() => {
    const medOccs = buildLocalMedicationOccurrencesForDay(localRecords, day);
    const visibleTreatmentPlans = treatmentPlans.filter(
      (p) =>
        !p.patientId ||
        !patientId ||
        p.patientId === patientId ||
        p.patientId === "me",
    );
    const planOccs = buildLocalTreatmentPlanOccurrences(
      visibleTreatmentPlans,
      day,
    );
    return [...medOccs, ...planOccs];
  }, [localRecords, treatmentPlans, patientId, day]);

  const data = useMemo(() => {
    const serverCleaned = filterStaleTreatmentServerOccurrences(
      suppressStaleServerOccurrences(query.data ?? [], localRecords),
      treatmentPlans,
      customMeasurements,
      deletedPlanIds,
      deletedPlanTitles,
    );
    return mergeOccurrences(serverCleaned, localOccurrences);
  }, [
    query.data,
    localOccurrences,
    localRecords,
    treatmentPlans,
    customMeasurements,
    deletedPlanIds,
    deletedPlanTitles,
  ]);

  // Manual refetch (pull-to-refresh / retry) bypasses React Query's
  // `enabled` gate by design. Patient context is not a caller preference:
  // once the self profile is known absent, a manual retry can only repeat
  // the same deterministic 404 while local Today rows are already rendered.
  const queryRefetch = query.refetch;
  const refetch = useCallback<typeof query.refetch>(
    (refetchOptions) => {
      if (!hasPatientContext) return Promise.resolve(query);
      return queryRefetch(refetchOptions);
    },
    [hasPatientContext, queryRefetch],
  );

  return { ...query, data, hasPatientContext, refetch };
}

export function useTodayPendingCount(patientId?: string): number {
  const { data: reminders = [] } = useTodayReminders(patientId);
  return useMemo(
    () => reminders.filter((r) => r.status !== "COMPLETED").length,
    [reminders],
  );
}

export function useReminderPerformance(
  patientId?: string,
  from?: string,
  to?: string,
  options: { enabled?: boolean } = {},
) {
  const hasPatientContext = useRequestedPatientContext(patientId);
  const query = useQuery({
    queryKey: reminderKeys.performance(patientId, from, to),
    queryFn: () =>
      withSelfPatientProfileLearning(patientId, () =>
        reminderApi.getPerformance(patientId, from, to),
      ),
    enabled: hasPatientContext && (options.enabled ?? true),
  });
  const refetch = useCallback<typeof query.refetch>(
    (refetchOptions) => {
      if (!hasPatientContext) return Promise.resolve(query);
      return query.refetch(refetchOptions);
    },
    [hasPatientContext, query],
  );
  return { ...query, refetch };
}

export function useReminderStreak(patientId?: string) {
  const hasPatientContext = useRequestedPatientContext(patientId);
  const query = useQuery({
    queryKey: reminderKeys.streak(patientId),
    queryFn: () =>
      withSelfPatientProfileLearning(patientId, () =>
        reminderApi.getStreak(patientId),
      ),
    enabled: hasPatientContext,
  });
  const refetch = useCallback<typeof query.refetch>(
    (refetchOptions) => {
      if (!hasPatientContext) return Promise.resolve(query);
      return query.refetch(refetchOptions);
    },
    [hasPatientContext, query],
  );

  // React Query reports a disabled query as pending. Expose the reason so
  // the Today header can render "unavailable" rather than an endless loading
  // state when the account intentionally has no patient subject yet.
  return { ...query, hasPatientContext, refetch };
}

/** What the row/screen needs to describe a failed optimistic action (UX-008). */
export type OccurrenceActionFailure = {
  occurrenceId: string;
  action: "COMPLETE" | "SKIP";
};

type OccurrenceActionOptions = {
  /**
   * Called AFTER the optimistic rollback. The optimistic architecture is kept
   * exactly as it was; this only makes the failure *visible* so the screen can
   * offer a recovery action instead of silently jumping the row back (UX-008).
   */
  onActionError?: (failure: OccurrenceActionFailure, error: unknown) => void;
};

export function useCompleteOccurrence(options: OccurrenceActionOptions = {}) {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const isConnected = netInfo.isConnected !== false;
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      if (isLocalOccurrenceId(id)) {
        await applyLocalOccurrenceAction(id, "completed", { note: reason });
        return;
      }
      const idempotencyKey = uuidv4();

      // Immediately deduct local inventory & cancel local notification for responsive feedback
      try {
        const store = useLocalMedicationReminderStore.getState();
        const serverOcc = queryClient
          .getQueryData<ReminderOccurrence[]>(reminderKeys.todays())
          ?.find((o) => o.occurrence_id === id);

        const entityId = serverOcc?.reminder?.entity_id ?? serverOcc?.reminder_id;
        const matchingRecord = store.records.find(
          (r) => r.localId === entityId || r.server?.planId === entityId,
        );
        if (matchingRecord) {
          const doseQty = parseDoseQuantity(
            serverOcc?.override_dose ??
              matchingRecord.submission?.schedule?.quantity_per_dose ??
              "1",
          );
          await store.applyManagementUpdate(matchingRecord.localId, (curr) =>
            applyLocalInventoryConsumption(curr, {
              quantity: doseQty,
              clientEventId: uuidv4(),
              reason: "مصرف دارو",
            }),
          );
        }
        await cancelLocalNotificationForOccurrence(id).catch(() => undefined);
      } catch {
        // Non-blocking side-effects
      }

      if (!isConnected) {
        addOperation({ ownerUserId: useAuthStore.getState().user?.user_id, occurrenceId: id, action: "COMPLETE", payload: { reason }, idempotencyKey });
        return;
      }
      return reminderApi.completeOccurrence(id, reason, idempotencyKey);
    },
    onMutate: async ({ id }) => {
      // Optimistic update logic
      await queryClient.cancelQueries({ queryKey: reminderKeys.todays() });
      const snapshot = queryClient.getQueriesData({ queryKey: reminderKeys.todays() });
      queryClient.setQueriesData({ queryKey: reminderKeys.todays() }, (old: any) => {
        if (!old) return old;
        return old.map((occ: ReminderOccurrence) => 
          occ.occurrence_id === id ? { ...occ, status: "COMPLETED" as const, actioned_at: new Date().toISOString() } : occ
        );
      });
      return { snapshot };
    },
    onError: (err, variables, context: any) => {
      if (context?.snapshot) {
        context.snapshot.forEach(([key, value]: any) => {
          queryClient.setQueryData(key, value);
        });
      }
      options.onActionError?.({ occurrenceId: variables.id, action: "COMPLETE" }, err);
    },
    onSettled: () => {
      if (isConnected) {
        queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
        queryClient.invalidateQueries({ queryKey: reminderKeys.streaks() });
        queryClient.invalidateQueries({ queryKey: reminderKeys.performances() });
        queryClient.invalidateQueries({ queryKey: ["progress"] });
      }
    },
  });
}

export function useSkipOccurrence(options: OccurrenceActionOptions = {}) {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const isConnected = netInfo.isConnected !== false;
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      if (isLocalOccurrenceId(id)) {
        await applyLocalOccurrenceAction(id, "skipped", { note: reason });
        return;
      }
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({ ownerUserId: useAuthStore.getState().user?.user_id, occurrenceId: id, action: "SKIP", payload: { reason }, idempotencyKey });
        return;
      }
      return reminderApi.skipOccurrence(id, reason, idempotencyKey);
    },
    onMutate: async ({ id }) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: reminderKeys.todays() });
      const snapshot = queryClient.getQueriesData({ queryKey: reminderKeys.todays() });
      queryClient.setQueriesData({ queryKey: reminderKeys.todays() }, (old: any) => {
        if (!old) return old;
        return old.map((occ: ReminderOccurrence) => 
          occ.occurrence_id === id ? { ...occ, status: "SKIPPED" } : occ
        );
      });
      return { snapshot };
    },
    onError: (err, variables, context: any) => {
      if (context?.snapshot) {
        context.snapshot.forEach(([key, value]: any) => {
          queryClient.setQueryData(key, value);
        });
      }
      options.onActionError?.({ occurrenceId: variables.id, action: "SKIP" }, err);
    },
    onSettled: () => {
      if (isConnected) {
        queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
        queryClient.invalidateQueries({ queryKey: reminderKeys.streaks() });
        queryClient.invalidateQueries({ queryKey: reminderKeys.performances() });
        queryClient.invalidateQueries({ queryKey: ["progress"] });
      }
    },
  });
}

export function useUpdateOccurrence() {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const isConnected = netInfo.isConnected !== false;
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: { override_time?: string; override_dose?: string; note?: string };
    }) => {
      if (isLocalOccurrenceId(id)) {
        await applyLocalOccurrenceAction(id, "edited", {
          overrideTime: payload.override_time,
          overrideDose: payload.override_dose,
          note: payload.note,
        });
        return;
      }
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({ ownerUserId: useAuthStore.getState().user?.user_id, occurrenceId: id, action: "UPDATE", payload, idempotencyKey });
        return;
      }
      return reminderApi.updateOccurrence(id, payload, idempotencyKey);
    },
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: reminderKeys.todays() });
      const snapshot = queryClient.getQueriesData({ queryKey: reminderKeys.todays() });
      queryClient.setQueriesData({ queryKey: reminderKeys.todays() }, (old: any) => {
        if (!old) return old;
        return old.map((occ: ReminderOccurrence) => 
          occ.occurrence_id === id ? { 
            ...occ, 
            override_time: payload.override_time ?? occ.override_time,
            override_dose: payload.override_dose ?? occ.override_dose,
            note: payload.note ?? occ.note
          } : occ
        );
      });
      return { snapshot };
    },
    onError: (err, variables, context: any) => {
      if (context?.snapshot) {
        context.snapshot.forEach(([key, value]: any) => {
          queryClient.setQueryData(key, value);
        });
      }
    },
    onSettled: () => {
      if (isConnected) {
        queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
        queryClient.invalidateQueries({ queryKey: ["progress"] });
      }
    },
  });
}

export function useSnoozeOccurrence() {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const isConnected = netInfo.isConnected !== false;
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({
      id,
      minutes,
      snoozeUntil: passedSnoozeUntil,
    }: {
      id: string;
      minutes: SnoozeDurationMinutes;
      snoozeUntil?: Date;
    }) => {
      const now = new Date();
      const snoozeUntil = passedSnoozeUntil ?? new Date(now.getTime() + minutes * 60 * 1000);
      const payload = {
        override_time: snoozeUntil.toISOString(),
        note: `به تعویق افتاده (${minutes} دقیقه)`,
      };

      if (isLocalOccurrenceId(id)) {
        await applyLocalOccurrenceAction(id, "edited", {
          overrideTime: payload.override_time,
          note: payload.note,
        });
        return;
      }

      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({
          ownerUserId: useAuthStore.getState().user?.user_id,
          occurrenceId: id,
          action: "UPDATE",
          payload,
          idempotencyKey,
        });
        return;
      }
      return reminderApi.updateOccurrence(id, payload, idempotencyKey);
    },
    onMutate: async ({ id, minutes }) => {
      const now = new Date();
      const snoozeUntil = new Date(now.getTime() + minutes * 60 * 1000);
      await queryClient.cancelQueries({ queryKey: reminderKeys.todays() });
      const snapshot = queryClient.getQueriesData({
        queryKey: reminderKeys.todays(),
      });
      queryClient.setQueriesData(
        { queryKey: reminderKeys.todays() },
        (old: any) => {
          if (!old) return old;
          return old.map((occ: ReminderOccurrence) =>
            occ.occurrence_id === id
              ? {
                  ...occ,
                  override_time: snoozeUntil.toISOString(),
                  note: `به تعویق افتاده (${minutes} دقیقه)`,
                }
              : occ,
          );
        },
      );
      return { snapshot };
    },
    onError: (err, variables, context: any) => {
      if (context?.snapshot) {
        context.snapshot.forEach(([key, value]: any) => {
          queryClient.setQueryData(key, value);
        });
      }
    },
    onSettled: () => {
      if (isConnected) {
        queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
      }
    },
  });
}

export function useUndoOccurrence() {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const isConnected = netInfo.isConnected !== false;
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      if (isLocalOccurrenceId(id)) {
        await applyLocalOccurrenceUndo(id);
        return;
      }
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({
          ownerUserId: useAuthStore.getState().user?.user_id,
          occurrenceId: id,
          action: "UNDO",
          payload: {},
          idempotencyKey,
        });
        return;
      }
      return reminderApi.undoOccurrence(id, idempotencyKey);
    },
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: reminderKeys.todays() });
      const snapshot = queryClient.getQueriesData({
        queryKey: reminderKeys.todays(),
      });
      queryClient.setQueriesData(
        { queryKey: reminderKeys.todays() },
        (old: any) => {
          if (!old) return old;
          return old.map((occ: ReminderOccurrence) =>
            occ.occurrence_id === id
              ? {
                  ...occ,
                  status: "DUE" as const,
                  actioned_at: null,
                  action_reason: null,
                }
              : occ,
          );
        },
      );
      return { snapshot };
    },
    onError: (err, variables, context: any) => {
      if (context?.snapshot) {
        context.snapshot.forEach(([key, value]: any) => {
          queryClient.setQueryData(key, value);
        });
      }
    },
    onSettled: () => {
      if (isConnected) {
        queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
        queryClient.invalidateQueries({ queryKey: reminderKeys.streaks() });
        queryClient.invalidateQueries({ queryKey: reminderKeys.performances() });
        queryClient.invalidateQueries({ queryKey: ["progress"] });
      }
    },
  });
}

export function useCreateReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: any; idempotencyKey?: string }) =>
      reminderApi.createReminder(payload, idempotencyKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderKeys.all });
    },
  });
}

/** How far ahead the local scheduler reconciles (contract-backed, see getOccurrenceRange). */
export const NOTIFICATION_WINDOW_DAYS = 7;

/** Re-reconcile at most this often on foreground edges — one bounded refetch. */
const WINDOW_STALE_MS = 60_000;

/**
 * The scheduling window behind the device-local notifications.
 *
 * Today alone would leave tomorrow's reminders unscheduled until tomorrow's
 * Today screen loads, so this hook reconciles against a now→+7d range from
 * GET /reminders/history (the backend generates future occurrences on demand)
 * and re-runs it whenever the app turns active — which is also the moment a
 * permission flipped in system settings or a timezone move becomes visible.
 * Every path lands in the SAME reconcile: deterministic identifiers make the
 * re-runs idempotent, and drifted triggers are re-armed (see
 * reconcileLocalNotifications).
 */
export function useNotificationWindowSync(patientId?: string) {
  const queryClient = useQueryClient();
  const hasPatientContext = useRequestedPatientContext(patientId);
  const localRecords = useVisibleLocalMedicationRecords(patientId);
  const localSignature = useMemo(
    () => localNotificationSignature(localRecords),
    [localRecords],
  );

  // Pre-sync reminders cannot wait for a successful server window fetch:
  // their local occurrences are reconciled on creation, edit, cancel,
  // restart (this effect after hydration) and every local action.
  useEffect(() => {
    if (localRecords.length === 0) return;
    void reconcileLocalMedicationNotifications(localRecords).catch(
      () => undefined,
    );
    // localSignature is the dependency of record: notification-state writes
    // caused by the reconcile itself must not retrigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSignature]);

  const query = useQuery({
    queryKey: reminderKeys.window(patientId),
    queryFn: async () => {
      const now = new Date();
      const to = new Date(now.getTime() + NOTIFICATION_WINDOW_DAYS * 24 * 60 * 60 * 1000);
      const data = await withSelfPatientProfileLearning(patientId, () =>
        reminderApi.getOccurrenceRange(
          now.toISOString(),
          to.toISOString(),
          patientId,
        ),
      );
      const merged = mergeOccurrences(
        suppressStaleServerOccurrences(data, localRecords),
        buildLocalMedicationOccurrences(localRecords, now, to, now),
      );
      try {
        await reconcileLocalNotifications(merged);
      } catch {
        // Scheduling is best-effort on top of the domain state; the query
        // still succeeds so the window cache stays warm.
      }
      return data;
    },
    enabled: hasPatientContext,
    staleTime: WINDOW_STALE_MS,
    gcTime: 0,
  });

  useEffect(() => {
    return onAppActive(() => {
      void queryClient.invalidateQueries({ queryKey: reminderKeys.window(patientId) });
      void queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
    });
  }, [queryClient, patientId]);

  const queryRefetch = query.refetch;
  const refetch = useCallback<typeof query.refetch>(
    (refetchOptions) => {
      if (!hasPatientContext) return Promise.resolve(query);
      return queryRefetch(refetchOptions);
    },
    [hasPatientContext, queryRefetch],
  );

  return { ...query, refetch };
}
