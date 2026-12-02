import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  symptomApi,
  CreateSymptomPlanDto,
  CreateSymptomLogDto,
  SymptomCatalogQuery,
} from "@/src/lib/api/endpoints/symptom";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { isDeterministicOfflineReplayFailure } from "@/src/app/offline/useOfflineSync";
import { useAuthStore } from "@/src/app/state/authStore";
import { useNetInfo } from "@react-native-community/netinfo";
import { reminderApi, ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

/** Catalog identity, kept stable so the picker and entry form share one cache. */
export const symptomKeys = {
  all: ["symptoms"] as const,
  catalogs: () => [...symptomKeys.all, "catalog"] as const,
  catalogList: (params: SymptomCatalogQuery) =>
    [
      ...symptomKeys.catalogs(),
      {
        q: params.q ?? "",
        categoryId: params.categoryId ?? null,
        limit: params.limit ?? null,
        offset: params.offset ?? null,
      },
    ] as const,
  categories: () => [...symptomKeys.all, "categories"] as const,
};

/**
 * Catalog categories with symptom counts.
 *
 * Categories are reference data backed by the seeded table; they are cached
 * for the session's editing window instead of being re-fetched per keystroke.
 */
export function useSymptomCategories() {
  return useQuery({
    queryKey: symptomKeys.categories(),
    queryFn: () => symptomApi.categories(),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Symptoms for the picker/entry form.
 *
 * Search, category filter and page size are all resolved on the backend, so a
 * 500-entry catalog never ships to the device unasked. `keepPreviousData`
 * prevents the list from collapsing to an empty state while the next query
 * resolves, which also keeps the user's scroll position stable.
 */
export function useSymptomCatalog(params: SymptomCatalogQuery = {}) {
  return useQuery({
    queryKey: symptomKeys.catalogList(params),
    queryFn: () => symptomApi.catalog(params),
    placeholderData: keepPreviousData,
  });
}

export function useSymptomPlans(patientId?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...symptomKeys.all, "plans", patientId],
    queryFn: () => symptomApi.listPlans(patientId),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateSymptomPlan() {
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
      idempotencyKey,
    }: {
      occurrenceId?: string;
      record: CreateSymptomLogDto;
      idempotencyKey: string;
    }): Promise<{ queued: boolean }> => {
      const enqueue = (): { queued: boolean } => {
        const alreadyQueued = useOfflineQueue
          .getState()
          .queue.some(
            (operation) =>
              operation.action === "LOG_SYMPTOM" &&
              operation.idempotencyKey === idempotencyKey,
          );
        if (!alreadyQueued) {
          addOperation({
            ownerUserId: useAuthStore.getState().user?.user_id,
            // A manual entry has no occurrence; the field is omitted entirely
            // rather than persisted as an explicit null.
            ...(occurrenceId ? { occurrenceId } : {}),
            action: "LOG_SYMPTOM",
            payload: { record },
            idempotencyKey,
          });
        }
        return { queued: true };
      };

      if (!isConnected) return enqueue();

      try {
        // Log first, then complete the occurrence. The same stable key makes
        // a retry after a lost response resolve to the original log on the
        // backend; the derived completion key is likewise stable.
        await symptomApi.logSymptom(record, idempotencyKey);
        if (occurrenceId) {
          await reminderApi.completeOccurrence(
            occurrenceId,
            undefined,
            idempotencyKey + "-complete",
          );
        }
        return { queued: false };
      } catch (error) {
        // A network/5xx failure may mean the log committed but its response
        // (or the occurrence completion) was lost. Durably queue the exact
        // record + key rather than asking the user to recreate the entry.
        // Deterministic 4xx verdicts stay visible in the form for correction.
        if (!isDeterministicOfflineReplayFailure(error)) {
          return enqueue();
        }
        throw error;
      }
    },
    onMutate: async ({ occurrenceId }) => {
      if (!occurrenceId) return { snapshot: undefined };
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
