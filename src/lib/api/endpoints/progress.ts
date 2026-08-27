import { apiClient } from "../client";

const PROGRESS_PREFIX = "/progress"; // Conceptual, handled by individual domains in reality

export interface DateRange {
  from: string; // ISO 8601
  to: string;   // ISO 8601
}

export interface AdherenceSummary {
  taken: number;
  missed: number;
  late: number;
  score: number;
}

export interface AdherenceTimelineItem {
  date: string;
  taken: number;
  missed: number;
  total: number;
}

export interface MeasurementTrendItem {
  id: string;
  recorded_at: string;
  normalized_value: number;
  value: number;
}

export interface ActivityStatItem {
  date: string;
  total: number;
  completed: number;
  missed: number;
}

export interface SymptomTrendItem {
  id: string;
  logged_at: string;
  mood_score: number | null;
  items: Array<{
    symptom_id: string;
    symptom_name: string;
    severity: number;
  }>;
}

export const progressApi = {
  getAdherenceSummary: (patientMedicationId: string) =>
    apiClient
      .get<AdherenceSummary>(`/medication-adherence/${patientMedicationId}/summary`)
      .then((r) => r.data),

  getAdherenceTimeline: (patientMedicationId: string, range: DateRange) =>
    apiClient
      .get<AdherenceTimelineItem[]>(`/medication-adherence/${patientMedicationId}/timeline`, {
        params: { from: range.from, to: range.to },
      })
      .then((r) => r.data),

  getMeasurementTrend: (patientId: string | undefined, componentKey: string, range: DateRange) =>
    apiClient
      .get<MeasurementTrendItem[]>(`/measurement/analytics/trend`, {
        params: { patient_id: patientId, component_key: componentKey, from: range.from, to: range.to, limit: 100 },
      })
      .then((r) => r.data),

  getActivityStats: (patientId: string | undefined, planId: string, range: DateRange) =>
    apiClient
      .get<ActivityStatItem[]>(`/activities/analytics/stats`, {
        params: { patient_id: patientId, plan_id: planId, from: range.from, to: range.to },
      })
      .then((r) => r.data),

  getSymptomTrend: (patientId: string | undefined, range: DateRange) =>
    apiClient
      .get<SymptomTrendItem[]>(`/symptoms/analytics/trend`, {
        params: { patient_id: patientId, from: range.from, to: range.to },
      })
      .then((r) => r.data),
};
