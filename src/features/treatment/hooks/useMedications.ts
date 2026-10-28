import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useHasServerPatientContext } from "@/src/app/state/accountStore";
import { medicationApi } from "@/src/lib/api/endpoints/medication";

export const medicationKeys = {
  all: ["medications"] as const,
  lists: () => [...medicationKeys.all, "list"] as const,
  list: (patientId?: string) => [...medicationKeys.lists(), patientId] as const,
  catalogs: () => [...medicationKeys.all, "catalog"] as const,
  catalogSearch: (q: string) => [...medicationKeys.catalogs(), q] as const,
  conditions: () => [...medicationKeys.all, "conditions"] as const,
  conditionSearch: (q: string) => [...medicationKeys.conditions(), q] as const,
};

export function usePatientMedications(
  patientId?: string,
  options: { enabled?: boolean } = {},
) {
  const hasImplicitPatientContext = useHasServerPatientContext();
  const hasPatientContext = Boolean(patientId) || hasImplicitPatientContext;

  return useQuery({
    queryKey: medicationKeys.list(patientId),
    queryFn: () => medicationApi.listPatientMedications(patientId),
    // GET /medication/my without patient_id resolves the actor's self
    // Patient on the server. When onboarding was completed without that
    // optional profile, the local treatment list can render without asking
    // for a subject that is already known not to exist.
    enabled: hasPatientContext && (options.enabled ?? true),
  });
}

export function useMedicationCatalog(q: string) {
  return useQuery({
    queryKey: medicationKeys.catalogSearch(q),
    queryFn: () => medicationApi.searchCatalog(q, 20),
    enabled: q.length > 0, // only search if there's a query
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
