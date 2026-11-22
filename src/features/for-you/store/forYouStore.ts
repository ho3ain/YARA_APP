import { create } from "zustand";
import { useAuthStore } from "@/src/app/state/authStore";
import type {
  UserLevel1Context,
  UserLevel2Preferences,
  PersonalizationConsentState,
  InteractionSignal,
  RecommendationFeedbackRecord,
  HealthGoalKey,
  PreferredModality,
  DoctorGenderPreference,
  PersonalizationLevel,
} from "../types";

export interface ForYouStoreState {
  ownerId: string | null;
  // Level 1: Low-sensitivity profile/context
  context: UserLevel1Context;
  // Level 2: Explicit preferences & health goals
  preferences: UserLevel2Preferences;
  // Consents
  consent: PersonalizationConsentState;
  // Level 4: Behavioral interaction logs (capped to 20 items, zero medical inference)
  recentInteractions: InteractionSignal[];
  // User feedback and dismissals
  dismissedRecommendationIds: string[];
  completedActionIds: string[];
  feedbackRecords: RecommendationFeedbackRecord[];
  // UI filter toggles
  expandedCategories: string[];

  // Actions
  setOwner: (ownerId: string | null) => void;
  updateContext: (partial: Partial<UserLevel1Context>) => void;
  updatePreferences: (partial: Partial<UserLevel2Preferences>) => void;
  setConsent: (key: keyof PersonalizationConsentState, value: boolean) => void;
  toggleFavoriteSpecialty: (specialty: string) => void;
  toggleHealthGoal: (goalKey: HealthGoalKey) => void;
  recordInteraction: (signal: Omit<InteractionSignal, "timestamp">) => void;
  dismissRecommendation: (id: string, reasonText?: string) => void;
  markActionCompleted: (id: string) => void;
  submitFeedback: (recId: string, action: "helpful" | "not_helpful", comment?: string) => void;
  toggleCategoryExpanded: (category: string) => void;
  clearInteractionHistory: () => void;
  clearDismissals: () => void;
  resetAll: () => void;
}

const DEFAULT_CONTEXT: UserLevel1Context = {
  preferredLanguage: "fa",
  country: "IR",
  city: "تهران",
  ageBracket: "adult_young",
  preferredModality: "all",
  timeZone: "Asia/Tehran",
};

const DEFAULT_PREFERENCES: UserLevel2Preferences = {
  favoriteSpecialties: ["قلب و عروق", "پوست و مو", "کودکان و نوزادان"],
  preferredModality: "all",
  doctorLanguage: ["fa"],
  doctorGenderPreference: "any",
  preferredTimeSlots: ["morning", "afternoon"],
  healthGoals: ["cardiovascular_health", "sleep_quality", "healthy_nutrition"],
  contentInterests: ["سلامت خانواده", "پیشگیری و تغذیه", "پایش فشار خون"],
  preferredContentType: ["guide", "article"],
  personalizationLevel: "balanced",
};

const DEFAULT_CONSENT: PersonalizationConsentState = {
  serviceDelivery: true, // Required for clinical care
  personalization: true, // Opt-in
  useExplicitPreferences: true,
  useInteractions: true,
  useAuthorizedCareContext: true,
  research: false,
  marketing: false,
  thirdPartyAccess: false,
  consentVersion: "2026.11.1",
  lastUpdatedAt: new Date().toISOString(),
};

export const useForYouStore = create<ForYouStoreState>((set, get) => ({
  ownerId: null,
  context: DEFAULT_CONTEXT,
  preferences: DEFAULT_PREFERENCES,
  consent: DEFAULT_CONSENT,
  recentInteractions: [],
  dismissedRecommendationIds: [],
  completedActionIds: [],
  feedbackRecords: [],
  expandedCategories: [],

  setOwner: (ownerId) => set({ ownerId }),

  updateContext: (partial) =>
    set((state) => ({
      context: { ...state.context, ...partial },
    })),

  updatePreferences: (partial) =>
    set((state) => ({
      preferences: { ...state.preferences, ...partial },
    })),

  setConsent: (key, value) =>
    set((state) => ({
      consent: {
        ...state.consent,
        [key]: value,
        lastUpdatedAt: new Date().toISOString(),
      },
    })),

  toggleFavoriteSpecialty: (specialty) =>
    set((state) => {
      const exists = state.preferences.favoriteSpecialties.includes(specialty);
      const next = exists
        ? state.preferences.favoriteSpecialties.filter((s) => s !== specialty)
        : [...state.preferences.favoriteSpecialties, specialty];
      return {
        preferences: {
          ...state.preferences,
          favoriteSpecialties: next,
        },
      };
    }),

  toggleHealthGoal: (goalKey) =>
    set((state) => {
      const exists = state.preferences.healthGoals.includes(goalKey);
      const next = exists
        ? state.preferences.healthGoals.filter((g) => g !== goalKey)
        : [...state.preferences.healthGoals, goalKey];
      return {
        preferences: {
          ...state.preferences,
          healthGoals: next,
        },
      };
    }),

  recordInteraction: (signal) =>
    set((state) => {
      // If user opted out of interactions, drop immediately
      if (!state.consent.personalization || !state.consent.useInteractions) {
        return state;
      }
      const newSignal: InteractionSignal = {
        ...signal,
        timestamp: new Date().toISOString(),
      };
      // Keep only last 20 interactions, strictly non-inferring
      const updated = [newSignal, ...state.recentInteractions].slice(0, 20);
      return { recentInteractions: updated };
    }),

  dismissRecommendation: (id, reasonText) =>
    set((state) => ({
      dismissedRecommendationIds: Array.from(new Set([...state.dismissedRecommendationIds, id])),
      feedbackRecords: [
        {
          recommendationId: id,
          action: "dismissed",
          reasonText,
          timestamp: new Date().toISOString(),
        },
        ...state.feedbackRecords,
      ],
    })),

  markActionCompleted: (id) =>
    set((state) => ({
      completedActionIds: Array.from(new Set([...state.completedActionIds, id])),
      feedbackRecords: [
        {
          recommendationId: id,
          action: "completed",
          timestamp: new Date().toISOString(),
        },
        ...state.feedbackRecords,
      ],
    })),

  submitFeedback: (recId, action, comment) =>
    set((state) => ({
      feedbackRecords: [
        {
          recommendationId: recId,
          action,
          reasonText: comment,
          timestamp: new Date().toISOString(),
        },
        ...state.feedbackRecords,
      ],
    })),

  toggleCategoryExpanded: (category) =>
    set((state) => {
      const exists = state.expandedCategories.includes(category);
      return {
        expandedCategories: exists
          ? state.expandedCategories.filter((c) => c !== category)
          : [...state.expandedCategories, category],
      };
    }),

  clearInteractionHistory: () =>
    set({
      recentInteractions: [],
    }),

  clearDismissals: () =>
    set({
      dismissedRecommendationIds: [],
      completedActionIds: [],
    }),

  resetAll: () =>
    set({
      context: DEFAULT_CONTEXT,
      preferences: DEFAULT_PREFERENCES,
      consent: DEFAULT_CONSENT,
      recentInteractions: [],
      dismissedRecommendationIds: [],
      completedActionIds: [],
      feedbackRecords: [],
      expandedCategories: [],
    }),
}));

// Account isolation on auth state changes
useAuthStore.subscribe((state, previous) => {
  if (
    state.user?.user_id !== previous.user?.user_id ||
    (state.status !== previous.status && state.status === "unauthenticated")
  ) {
    useForYouStore.getState().resetAll();
  }
});
