import { create } from "zustand";
import {
    MedicationDetails,
    MeasurementDraftDetails,
    ActivityDraftDetails,
    SymptomDraftDetails,
    ReminderDraft,
    ReminderDraftMode,
    ReminderPatternType,
    ReminderRecipient,
    ReminderSchedule,
    ReminderTargetType,
} from "../types/reminderDraft.types";

type ReminderDraftState = {
  mode: ReminderDraftMode;

  draft: ReminderDraft;

  isInitialized: boolean;

  startDraft: (targetType: ReminderTargetType) => void;

  hydrateDraft: (draft: ReminderDraft) => void;

  setRecipient: (recipient: ReminderRecipient) => void;

  setPattern: (pattern: ReminderPatternType) => void;

  setSchedule: (schedule: ReminderSchedule) => void;

  setStartDate: (date: string) => void;

  setMedicationDetails: (details: MedicationDetails) => void;

  setMeasurementDetails: (details: MeasurementDraftDetails) => void;

  setActivityDetails: (details: ActivityDraftDetails) => void;

  setSymptomDetails: (details: SymptomDraftDetails) => void;

  setInstructions: (instructions: string[]) => void;

  setNotes: (notes: string) => void;

  setPriority: (priority: "normal" | "important" | "urgent") => void;

  setPatientConfirmationRequired: (required: boolean) => void;

  resetDraft: () => void;

  finalizeDraft: () => ReminderDraft | null;
};

const initialDraft: ReminderDraft = {};

export const useReminderDraftStore = create<ReminderDraftState>((set, get) => ({
  mode: "create",

  draft: initialDraft,

  isInitialized: false,

  startDraft: (targetType) =>
    set({
      draft: { targetType },
      mode: "create",
      isInitialized: true,
    }),

  hydrateDraft: (draft) =>
    set({
      draft,
      mode: "edit",
      isInitialized: true,
    }),

  setRecipient: (recipient) =>
    set((state) => ({
      draft: {
        ...state.draft,
        recipient,
      },
    })),

  setPattern: (pattern) =>
    set((state) => ({
      draft: {
        ...state.draft,
        pattern,
      },
    })),

  setSchedule: (schedule) =>
    set((state) => ({
      draft: {
        ...state.draft,
        schedule,
      },
    })),

  setStartDate: (date) =>
    set((state) => ({
      draft: {
        ...state.draft,
        startDate: date,
      },
    })),

  setMedicationDetails: (details) =>
    set((state) => ({
      draft: {
        ...state.draft,
        medicationDetails: details,
      },
    })),

  setMeasurementDetails: (details) =>
    set((state) => ({
      draft: {
        ...state.draft,
        measurementDetails: details,
      },
    })),

  setActivityDetails: (details) =>
    set((state) => ({
      draft: {
        ...state.draft,
        activityDetails: details,
      },
    })),

  setSymptomDetails: (details) =>
    set((state) => ({
      draft: {
        ...state.draft,
        symptomDetails: details,
      },
    })),

  setInstructions: (instructions) =>
    set((state) => ({
      draft: {
        ...state.draft,
        instructions,
      },
    })),

  setNotes: (notes) =>
    set((state) => ({
      draft: {
        ...state.draft,
        notes,
      },
    })),

  setPriority: (priority) =>
    set((state) => ({
      draft: {
        ...state.draft,
        priority,
      },
    })),

  setPatientConfirmationRequired: (patientConfirmationRequired) =>
    set((state) => ({
      draft: {
        ...state.draft,
        patientConfirmationRequired,
      },
    })),

  resetDraft: () =>
    set({
      draft: initialDraft,
      mode: "create",
      isInitialized: false,
    }),

  finalizeDraft: () => {
    const { draft } = get();

    if (!draft.targetType) return null;
    if (!draft.pattern) return null;
    if (!draft.schedule) return null;

    return draft;
  },
}));
