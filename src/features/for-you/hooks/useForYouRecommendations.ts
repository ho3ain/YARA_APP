import { useMemo, useCallback } from "react";
import { useForYouStore } from "../store/forYouStore";
import { PersonalizationEngine } from "../engine/PersonalizationEngine";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import type {
  RecommendationItem,
  RecommendationCategory,
  AuthorizedCareContext,
} from "../types";
import type { PublicProfessional } from "@/src/features/professionals/types";

export interface UseForYouOptions {
  availableDoctors?: PublicProfessional[];
  recentDoctorProfiles?: PublicProfessional[];
  currentSearchSpecialty?: string | null;
  resumeCase?: {
    caseId?: string;
    specialty?: string;
    statusText?: string;
    doctorName?: string;
  } | null;
}

export function useForYouRecommendations(options: UseForYouOptions = {}) {
  const {
    availableDoctors = [],
    recentDoctorProfiles = [],
    currentSearchSpecialty = null,
    resumeCase = null,
  } = options;

  const context = useForYouStore((state) => state.context);
  const preferences = useForYouStore((state) => state.preferences);
  const consent = useForYouStore((state) => state.consent);
  const recentInteractions = useForYouStore((state) => state.recentInteractions);
  const dismissedIds = useForYouStore((state) => state.dismissedRecommendationIds);
  const completedIds = useForYouStore((state) => state.completedActionIds);
  const expandedCategories = useForYouStore((state) => state.expandedCategories);

  const dismissRecommendation = useForYouStore((state) => state.dismissRecommendation);
  const markActionCompleted = useForYouStore((state) => state.markActionCompleted);
  const submitFeedback = useForYouStore((state) => state.submitFeedback);
  const toggleCategoryExpanded = useForYouStore((state) => state.toggleCategoryExpanded);

  // Connect real local medication records to build live care context
  const medicationRecords = useLocalMedicationReminderStore((s) => s.records);

  const careContext: AuthorizedCareContext = useMemo(() => {
    const activePrescriptions = (medicationRecords || [])
      .filter((r) => r.activeState === "active")
      .map((r) => {
        const inv = r.management?.inventory;
        const needsRefill = inv
          ? inv.currentUnits <= inv.refillThresholdUnits
          : false;
        return {
          id: r.localId,
          name: r.draft.name,
          scheduleDescription: r.draft.scheduleDescription || "برنامه مصرف دارویی منظم",
          needsRefill,
        };
      });

    return {
      activeWorkflows: [],
      activePrescriptions,
      followupReminders: [],
    };
  }, [medicationRecords]);

  // Run the 7-stage personalization pipeline
  const pipelineResult = useMemo(() => {
    return PersonalizationEngine.runPipeline({
      context,
      preferences,
      consent,
      careContext,
      recentInteractions,
      dismissedIds,
      completedIds,
      availableDoctors,
      resumeCase,
      currentSearchSpecialty,
      recentDoctorProfiles,
    });
  }, [
    context,
    preferences,
    consent,
    careContext,
    recentInteractions,
    dismissedIds,
    completedIds,
    availableDoctors,
    resumeCase,
    currentSearchSpecialty,
    recentDoctorProfiles,
  ]);

  const { sections, allRecommendations } = pipelineResult;

  const isPersonalizationEnabled = consent.personalization;

  const totalActiveCount = allRecommendations.length;
  const totalDismissedCount = dismissedIds.length;
  const totalCompletedCount = completedIds.length;

  return {
    sections,
    allRecommendations,
    nextBestActions: sections.NEXT_BEST_ACTION,
    suggestedDoctors: sections.SUGGESTED_DOCTORS,
    careContinuity: sections.CARE_CONTINUITY,
    relevantServices: sections.RELEVANT_SERVICES,
    healthGoals: sections.HEALTH_GOALS,
    educationalContent: sections.EDUCATIONAL_CONTENT,
    discovery: sections.DISCOVERY,
    isPersonalizationEnabled,
    expandedCategories,
    toggleCategoryExpanded,
    dismissRecommendation,
    markActionCompleted,
    submitFeedback,
    totalActiveCount,
    totalDismissedCount,
    totalCompletedCount,
  };
}
