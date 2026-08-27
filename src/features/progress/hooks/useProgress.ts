import { useQuery } from "@tanstack/react-query";
import { progressApi, DateRange } from "@/src/lib/api/endpoints/progress";
import { useAccountStore } from "@/src/app/state/accountStore";

export const progressKeys = {
  all: ["progress"] as const,
  adherenceSummary: (id: string) => [...progressKeys.all, "adherence-summary", id] as const,
  adherenceTimeline: (id: string, range: DateRange) => [...progressKeys.all, "adherence-timeline", id, range] as const,
  measurementTrend: (patientId: string | undefined, key: string, range: DateRange) => [...progressKeys.all, "measurement-trend", patientId, key, range] as const,
  activityStats: (patientId: string | undefined, planId: string, range: DateRange) => [...progressKeys.all, "activity-stats", patientId, planId, range] as const,
  symptomTrend: (patientId: string | undefined, range: DateRange) => [...progressKeys.all, "symptom-trend", patientId, range] as const,
};

export function useAdherenceSummary(patientMedicationId?: string) {
  return useQuery({
    queryKey: progressKeys.adherenceSummary(patientMedicationId!),
    queryFn: () => progressApi.getAdherenceSummary(patientMedicationId!),
    enabled: !!patientMedicationId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useAdherenceTimeline(patientMedicationId: string | undefined, range: DateRange) {
  return useQuery({
    queryKey: progressKeys.adherenceTimeline(patientMedicationId!, range),
    queryFn: () => progressApi.getAdherenceTimeline(patientMedicationId!, range),
    enabled: !!patientMedicationId && !!range.from && !!range.to,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMeasurementTrend(componentKey: string | undefined, range: DateRange) {
  const activePerson = useAccountStore((s) => s.activePerson);
  
  return useQuery({
    queryKey: progressKeys.measurementTrend(activePerson?.id, componentKey!, range),
    queryFn: () => progressApi.getMeasurementTrend(activePerson?.id, componentKey!, range),
    enabled: !!componentKey && !!range.from && !!range.to,
    staleTime: 5 * 60 * 1000,
  });
}

export function useActivityStats(planId: string | undefined, range: DateRange) {
  const activePerson = useAccountStore((s) => s.activePerson);

  return useQuery({
    queryKey: progressKeys.activityStats(activePerson?.id, planId!, range),
    queryFn: () => progressApi.getActivityStats(activePerson?.id, planId!, range),
    enabled: !!planId && !!range.from && !!range.to,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSymptomTrend(range: DateRange) {
  const activePerson = useAccountStore((s) => s.activePerson);

  return useQuery({
    queryKey: progressKeys.symptomTrend(activePerson?.id, range),
    queryFn: () => progressApi.getSymptomTrend(activePerson?.id, range),
    enabled: !!range.from && !!range.to,
    staleTime: 5 * 60 * 1000,
  });
}
