/**
 * Medication Wizard draft store (v2).
 *
 * The store is a global zustand slice, so the draft PERSISTS across screen
 * navigation by construction: going back a step, leaving to add a caregiver
 * and returning, or navigating to the condition screen — all keep every
 * field intact. Only an explicit `resetWizard()` (after successful submit or
 * cancel) clears it.
 */
import { create } from "zustand";

import {
  createInitialWizardDraft,
  MedicationWizardDraft,
  WizardAdvancedKind,
  WizardCyclicConfig,
  WizardConditionConfig,
  WizardFrequencyMode,
  WizardInventoryConfig,
  WizardIntervalConfig,
  WizardMedication,
  WizardMultipleTimesConfig,
  WizardRecipient,
  WizardSpecificDaysConfig,
} from "../types/medicationWizard.types";

type MedicationWizardState = {
  draft: MedicationWizardDraft;
  isRunning: boolean;

  /** Start (or restart) a wizard run; used when the flow entry is opened. */
  startWizard: (medication: WizardMedication) => void;

  /**
   * Re-enter the flow with an existing medication selection WITHOUT
   * resetting fields already chosen (resume semantics).
   */
  setMedication: (medication: WizardMedication) => void;

  setRecipient: (recipient: WizardRecipient) => void;

  setFrequencyMode: (mode: WizardFrequencyMode) => void;

  setAdvancedKind: (kind: WizardAdvancedKind) => void;

  setInterval: (config: WizardIntervalConfig) => void;

  setMultipleTimes: (config: WizardMultipleTimesConfig) => void;

  setSpecificDays: (config: WizardSpecificDaysConfig) => void;

  setCyclic: (config: WizardCyclicConfig) => void;

  setStartDate: (date: string) => void;

  setTimes: (times: string[]) => void;

  setInventory: (config: WizardInventoryConfig) => void;

  setCondition: (config: WizardConditionConfig) => void;

  goToStep: (step: MedicationWizardDraft["step"]) => void;

  resetWizard: () => void;
};

export const useMedicationWizardStore = create<MedicationWizardState>(
  (set) => ({
    draft: createInitialWizardDraft(),
    isRunning: false,

    startWizard: (medication) =>
      set({
        draft: {
          ...createInitialWizardDraft(),
          medication,
        },
        isRunning: true,
      }),

    setMedication: (medication) =>
      set((state) => ({
        draft: {
          ...state.draft,
          medication,
        },
        isRunning: true,
      })),

    setRecipient: (recipient) =>
      set((state) => ({
        draft: {
          ...state.draft,
          recipient,
        },
      })),

    setFrequencyMode: (frequencyMode) =>
      set((state) => ({
        draft: {
          ...state.draft,
          frequencyMode,
          // Choosing a non-advanced mode clears any advanced selection so a
          // stale advanced config can never leak into the submitted DTO.
          ...(frequencyMode !== "advanced"
            ? { advancedKind: null }
            : {}),
        },
      })),

    setAdvancedKind: (advancedKind) =>
      set((state) => ({
        draft: {
          ...state.draft,
          frequencyMode: "advanced",
          advancedKind,
        },
      })),

    setInterval: (interval) =>
      set((state) => ({
        draft: { ...state.draft, interval },
      })),

    setMultipleTimes: (multipleTimes) =>
      set((state) => ({
        draft: { ...state.draft, multipleTimes },
      })),

    setSpecificDays: (specificDays) =>
      set((state) => ({
        draft: { ...state.draft, specificDays },
      })),

    setCyclic: (cyclic) =>
      set((state) => ({
        draft: { ...state.draft, cyclic },
      })),

    setStartDate: (startDate) =>
      set((state) => ({
        draft: { ...state.draft, startDate },
      })),

    setTimes: (times) =>
      set((state) => ({
        draft: { ...state.draft, times },
      })),

    setInventory: (inventory) =>
      set((state) => ({
        draft: { ...state.draft, inventory },
      })),

    setCondition: (condition) =>
      set((state) => ({
        draft: { ...state.draft, condition },
      })),

    goToStep: (step) =>
      set((state) => ({
        draft: { ...state.draft, step },
      })),

    resetWizard: () =>
      set({
        draft: createInitialWizardDraft(),
        isRunning: false,
      }),
  }),
);
