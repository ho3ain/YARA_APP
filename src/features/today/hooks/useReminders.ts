import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { reminderApi, ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useNetInfo } from "@react-native-community/netinfo";

import { v4 as uuidv4 } from "uuid";

import {
  onAppActive,
  reconcileLocalNotifications,
} from "@/src/app/offline/localNotifications";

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

export function useTodayReminders(patientId?: string, date?: string) {
  return useQuery({
    queryKey: reminderKeys.today(patientId, date),
    queryFn: async () => {
      const data = await reminderApi.getToday(patientId, date);
      // Try to reconcile local notifications based on newly fetched data
      // For a real production app, we would want to reconcile against all 7 future days as well
      try {
        await reconcileLocalNotifications(data);
      } catch (e) {
        if (__DEV__) {
          console.log("Local notifications issue", e);
        }
      }
      return data;
    },
  });
}

export function useReminderPerformance(patientId?: string, from?: string, to?: string) {
  return useQuery({
    queryKey: reminderKeys.performance(patientId, from, to),
    queryFn: () => reminderApi.getPerformance(patientId, from, to),
  });
}

export function useReminderStreak(patientId?: string) {
  return useQuery({
    queryKey: reminderKeys.streak(patientId),
    queryFn: () => reminderApi.getStreak(patientId),
  });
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
  const { isConnected } = useNetInfo();
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({ occurrenceId: id, action: "COMPLETE", payload: { reason }, idempotencyKey });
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
          occ.occurrence_id === id ? { ...occ, status: "COMPLETED" } : occ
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
      }
    },
  });
}

export function useSkipOccurrence(options: OccurrenceActionOptions = {}) {
  const queryClient = useQueryClient();
  const { isConnected } = useNetInfo();
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({ occurrenceId: id, action: "SKIP", payload: { reason }, idempotencyKey });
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
      }
    },
  });
}

export function useUpdateOccurrence() {
  const queryClient = useQueryClient();
  const { isConnected } = useNetInfo();
  const { addOperation } = useOfflineQueue();

  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: { override_time?: string; override_dose?: string; note?: string };
    }) => {
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({ occurrenceId: id, action: "UPDATE", payload, idempotencyKey });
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

  const query = useQuery({
    queryKey: reminderKeys.window(patientId),
    queryFn: async () => {
      const now = new Date();
      const to = new Date(now.getTime() + NOTIFICATION_WINDOW_DAYS * 24 * 60 * 60 * 1000);
      const data = await reminderApi.getOccurrenceRange(
        now.toISOString(),
        to.toISOString(),
        patientId,
      );
      try {
        await reconcileLocalNotifications(data);
      } catch {
        // Scheduling is best-effort on top of the domain state; the query
        // still succeeds so the window cache stays warm.
      }
      return data;
    },
    staleTime: WINDOW_STALE_MS,
    gcTime: 0,
  });

  useEffect(() => {
    return onAppActive(() => {
      void queryClient.invalidateQueries({ queryKey: reminderKeys.window(patientId) });
      void queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
    });
  }, [queryClient, patientId]);

  return query;
}
