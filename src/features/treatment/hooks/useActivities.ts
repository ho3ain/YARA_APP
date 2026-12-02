import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { activityApi, CreateActivityPlanDto, LogActivityDto } from "@/src/lib/api/endpoints/activity";
import { reminderApi, ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import { useNetInfo } from "@react-native-community/netinfo";
import { v4 as uuidv4 } from "uuid";

export const activityKeys = {
  all: ["activities"] as const,
  templates: () => [...activityKeys.all, "templates"] as const,
  templateSearch: (q: string) => [...activityKeys.templates(), q] as const,
};

export function useActivityTemplates(q?: string) {
  return useQuery({
    queryKey: activityKeys.templateSearch(q || ""),
    queryFn: () => activityApi.templates(q),
  });
}

export function useActivityPlans(patientId?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...activityKeys.all, "plans", patientId],
    queryFn: () => activityApi.listPlans(patientId),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateActivityPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateActivityPlanDto;
      idempotencyKey?: string;
    }) => activityApi.createPlan(payload, idempotencyKey),
  });
}

export function useLogActivity() {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const { addOperation } = useOfflineQueue();

  const isConnected = !!netInfo.isConnected && !!netInfo.isInternetReachable;

  return useMutation({
    mutationFn: async ({
      occurrenceId,
      record,
    }: {
      occurrenceId: string;
      record: LogActivityDto;
    }) => {
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({
          ownerUserId: useAuthStore.getState().user?.user_id,
          occurrenceId,
          action: "LOG_ACTIVITY",
          payload: { record },
          idempotencyKey,
        });
        return;
      }
      
      // Strict Sync Machine: Fire Log -> then if OK -> Complete Occurrence
      await activityApi.logActivity(record, idempotencyKey);
      await reminderApi.completeOccurrence(occurrenceId, undefined, idempotencyKey + "-complete");
    },
    onMutate: async ({ occurrenceId }) => {
      await queryClient.cancelQueries({ queryKey: reminderKeys.todays() });
      const snapshot = queryClient.getQueriesData({ queryKey: reminderKeys.todays() });
      
      queryClient.setQueriesData({ queryKey: reminderKeys.todays() }, (old: any) => {
        if (!old) return old;
        return old.map((occ: ReminderOccurrence) => 
          occ.occurrence_id === occurrenceId ? { ...occ, status: "COMPLETED" } : occ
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
