import {
  useQueries,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import {
  useHasServerPatientContext,
  withSelfPatientProfileLearning,
} from "@/src/app/state/accountStore";
import { medicationApi } from "@/src/lib/api/endpoints/medication";

export const medicationKeys = {
  all: ["medications"] as const,
  lists: () => [...medicationKeys.all, "list"] as const,
  list: (patientId?: string) => [...medicationKeys.lists(), patientId] as const,
  catalogs: () => [...medicationKeys.all, "catalog"] as const,
  catalogSearch: (q: string) => [...medicationKeys.catalogs(), q] as const,
  conditions: () => [...medicationKeys.all, "conditions"] as const,
  conditionSearch: (q: string) => [...medicationKeys.conditions(), q] as const,
  plans: (patientId?: string) =>
    [...medicationKeys.all, "plans", patientId] as const,
  inventories: (patientId?: string) =>
    [...medicationKeys.all, "inventory", patientId] as const,
  inventory: (patientId: string | undefined, patientMedicationId: string) =>
    [...medicationKeys.inventories(patientId), patientMedicationId] as const,
};

export function usePatientMedications(
  patientId?: string,
  options: { enabled?: boolean } = {},
) {
  const hasImplicitPatientContext = useHasServerPatientContext();
  const hasPatientContext = Boolean(patientId) || hasImplicitPatientContext;

  const query = useQuery({
    queryKey: medicationKeys.list(patientId),
    queryFn: () =>
      withSelfPatientProfileLearning(patientId, () =>
        medicationApi.listPatientMedications(patientId),
      ),
    // GET /medication/my without patient_id resolves the actor's self
    // Patient on the server. When onboarding was completed without that
    // optional profile, the local treatment list can render without asking
    // for a subject that is already known not to exist.
    enabled: hasPatientContext && (options.enabled ?? true),
  });

  // React Query intentionally lets refetch() bypass `enabled`; callers use
  // that for explicit post-sync refreshes of a locally answered route. The
  // patient-context gate is different: with a known-absent self profile and
  // no explicit subject, the same manual call can only reproduce
  // PATIENT_PROFILE_REQUIRED from GET /medication/my. Preserve the current
  // result instead of turning a successful local cancel into a server 404.
  const refetch = useCallback<typeof query.refetch>(
    (refetchOptions) => {
      if (!hasPatientContext) return Promise.resolve(query);
      return query.refetch(refetchOptions);
    },
    [hasPatientContext, query],
  );

  return { ...query, refetch, hasPatientContext };
}

export function useMedicationCatalog(q: string) {
  return useQuery({
    queryKey: medicationKeys.catalogSearch(q),
    queryFn: () => medicationApi.searchCatalog(q, 20),
    enabled: q.length > 0, // only search if there's a query
    staleTime: 60000,
  });
}

/** Server-curated indications only; custom medication names are never guessed. */
export function useCatalogMedicationIndications(medicationId?: string) {
  return useQuery({
    queryKey: [...medicationKeys.catalogs(), "indications", medicationId],
    queryFn: () => medicationApi.listCatalogIndications(medicationId!),
    enabled: !!medicationId,
    staleTime: 60000,
  });
}

export function useMedicalConditions(q: string) {
  return useQuery({
    queryKey: medicationKeys.conditionSearch(q),
    queryFn: () => medicationApi.searchConditions(q, 20),
    enabled: q.length > 0,
    staleTime: 60000,
  });
}

export function useCreatePatientMedication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      patientId,
      payload,
      idempotencyKey,
    }: {
      patientId?: string;
      payload: Parameters<typeof medicationApi.createPatientMedication>[1];
      idempotencyKey?: string;
    }) => medicationApi.createPatientMedication(patientId, payload, idempotencyKey),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: medicationKeys.list(variables.patientId),
      });
    },
  });
}

export function useCreateMedicationPlan() {
  return useMutation({
    mutationFn: ({
      patientId,
      payload,
      idempotencyKey,
    }: {
      patientId?: string;
      payload: Parameters<typeof medicationApi.createMedicationPlan>[1];
      idempotencyKey?: string;
    }) => medicationApi.createMedicationPlan(patientId, payload, idempotencyKey),
  });
}

/**
 * Next-doses preview for the medication wizard review step.
 * The response is computed by the backend's canonical reminder engine —
 * the frontend never calculates occurrences itself.
 */
export function usePreviewMedicationSchedule() {
  return useMutation({
    mutationFn: ({
      patientId,
      payload,
    }: {
      patientId?: string;
      payload: Parameters<typeof medicationApi.previewMedicationSchedule>[1];
    }) => medicationApi.previewMedicationSchedule(patientId, payload),
  });
}

/**
 * The patient's medication plans: the schedule each medication is taken on.
 *
 * Used by the treatment hub to print «روزانه، ۸ صبح» under a medication name.
 * A medication may legitimately have no plan (created but never scheduled), in
 * which case the hub says so instead of guessing a schedule.
 */
export function useMedicationPlans(
  patientId?: string,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: medicationKeys.plans(patientId),
    queryFn: () => medicationApi.listMedicationPlans(patientId),
    enabled: options.enabled ?? true,
    staleTime: 30_000,
  });
}

function isNotFound(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as Record<string, unknown>;
  if (record.status === 404) return true;
  const response = record.response as Record<string, unknown> | undefined;
  return response?.status === 404;
}

/**
 * Inventory (remaining count) for several medications at once.
 *
 * The backend exposes stock per patient medication, so this fans out one small
 * read per id through the shared query cache. `enabled` keeps the fan-out tied
 * to the section actually being open on screen.
 */
export function useMedicationInventories(
  patientId: string | undefined,
  patientMedicationIds: string[],
  options: { enabled?: boolean } = {},
) {
  return useQueries({
    queries: patientMedicationIds.map((patientMedicationId) => ({
      queryKey: medicationKeys.inventory(patientId, patientMedicationId),
      queryFn: async () => {
        try {
          return await medicationApi.getMedicationInventory(
            patientId,
            patientMedicationId,
          );
        } catch (error) {
          if (isNotFound(error)) return null;
          return null;
        }
      },
      enabled: options.enabled ?? true,
      staleTime: 30_000,
      // Stock is decoration on this screen: a failed read must not surface as
      // an error banner, and must never be retried into a request storm.
      retry: 0,
    })),
  });
}

/**
 * Low-stock inventory for a newly created patient medication
 * (wizard step 5, "یادآوری کم شدن موجودی").
 */
export function useCreateMedicationInventory() {
  return useMutation({
    mutationFn: ({
      patientId,
      payload,
      idempotencyKey,
    }: {
      patientId?: string;
      payload: Parameters<typeof medicationApi.createMedicationInventory>[1];
      idempotencyKey?: string;
    }) =>
      medicationApi.createMedicationInventory(patientId, payload, idempotencyKey),
  });
}
