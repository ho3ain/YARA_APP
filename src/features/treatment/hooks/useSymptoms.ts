import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { symptomApi, CreateSymptomPlanDto, CreateSymptomLogDto } from "@/src/lib/api/endpoints/symptom";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import { useNetInfo } from "@react-native-community/netinfo";
import { v4 as uuidv4 } from "uuid";
import { reminderApi, ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

export const symptomKeys = {
  all: ["symptoms"] as const,
  catalogs: () => [...symptomKeys.all, "catalog"] as const,
  catalogSearch: (q: string) => [...symptomKeys.catalogs(), q] as const,
};

export function useSymptomCatalog(q?: string) {
  return useQuery({
    queryKey: symptomKeys.catalogSearch(q || ""),
    queryFn: () => (q ? symptomApi.searchCatalog(q) : symptomApi.catalog()),
  });
}

export function useCreateSymptomPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateSymptomPlanDto;
      idempotencyKey?: string;
    }) => symptomApi.createPlan(payload, idempotencyKey),
  });
}

export function useLogSymptom() {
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
      record: CreateSymptomLogDto;
    }) => {
      const idempotencyKey = uuidv4();
      if (!isConnected) {
        addOperation({
          ownerUserId: useAuthStore.getState().user?.user_id,
          occurrenceId,
          action: "LOG_SYMPTOM",
          payload: { record },
          idempotencyKey,
        });
        return;
      }
      
      // Strict Sync Machine for Symptom: Log -> then Complete. First Write Wins rule enforced on Backend
      await symptomApi.logSymptom(record, idempotencyKey);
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
