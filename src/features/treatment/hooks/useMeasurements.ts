import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { measurementApi, CreateMeasurementPlanDto, CreateMeasurementRecordDto } from "@/src/lib/api/endpoints/measurement";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import { useNetInfo } from "@react-native-community/netinfo";
import { v4 as uuidv4 } from "uuid";
import { reminderApi, ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

export const measurementKeys = {
  all: ["measurements"] as const,
  catalogs: () => [...measurementKeys.all, "catalog"] as const,
  catalogSearch: (q: string) => [...measurementKeys.catalogs(), q] as const,
};

export function useMeasurementCatalog(q: string) {
  return useQuery({
    queryKey: measurementKeys.catalogSearch(q),
    queryFn: () => (q ? measurementApi.searchCatalog(q) : measurementApi.catalog()),
  });
}

export function useMeasurementPlans(patientId?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...measurementKeys.all, "plans", patientId],
    queryFn: () => measurementApi.listPlans(patientId),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateMeasurementPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      patientId,
      payload,
      idempotencyKey,
    }: {
      patientId?: string;
      payload: CreateMeasurementPlanDto;
      idempotencyKey?: string;
    }) => measurementApi.createPlan(patientId, payload, idempotencyKey),
  });
}

export function useLogMeasurement() {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();
  const { addOperation } = useOfflineQueue();

  const isConnected = !!netInfo.isConnected && !!netInfo.isInternetReachable;

  return useMutation({
    mutationFn: async ({
      occurrenceId,
      patientId,
      record,
    }: {
      occurrenceId: string;
      patientId?: string;
      record: CreateMeasurementRecordDto;
    }) => {
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({
          ownerUserId: useAuthStore.getState().user?.user_id,
          occurrenceId,
          action: "LOG_MEASUREMENT",
          payload: { patientId, record },
          idempotencyKey,
        });
        return;
      }
      await measurementApi.createRecord(patientId, record, idempotencyKey);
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
