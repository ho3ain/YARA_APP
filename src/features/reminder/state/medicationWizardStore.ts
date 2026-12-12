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
  requiredTimeCount,
  requiredWeekendTimeCount,
} from "../engine/medicationWizardValidation";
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
  WizardWeekendOverrideConfig,
} from "../types/medicationWizard.types";

type MedicationWizardState = {
  draft: MedicationWizardDraft;
  isRunning: boolean;
  /** Local-first record being edited through this wizard run, if any. */
  editingLocalReminderId: string | null;

  /** Start (or restart) a wizard run; used when the flow entry is opened. */
  startWizard: (medication: WizardMedication) => void;

  /**
   * Reopen an existing local-first reminder for editing. The stored draft
   * is restored verbatim; Review updates that record instead of creating a
   * second logical reminder.
   */
  loadDraftForLocalReminder: (
    localReminderId: string,
    draft: MedicationWizardDraft,
  ) => void;

  /**
   * Re-enter the flow with an existing medication selection WITHOUT
   * resetting fields already chosen (resume semantics).
   */
  setMedication: (medication: WizardMedication) => void;

  setRecipient: (recipient: WizardRecipient) => void;

  setFrequencyMode: (mode: WizardFrequencyMode) => void;

  setAdvancedKind: (kind: WizardAdvancedKind) => void;
  clearAdvancedKind: () => void;

  setInterval: (config: WizardIntervalConfig) => void;

  setMultipleTimes: (config: WizardMultipleTimesConfig) => void;

  setSpecificDays: (config: WizardSpecificDaysConfig) => void;

  setCyclic: (config: WizardCyclicConfig) => void;

  setStartDate: (date: string) => void;

  setEndDate: (date: string | null) => void;

  setTimes: (times: string[]) => void;

  setWeekendOverride: (config: WizardWeekendOverrideConfig) => void;

  setWeekendTimes: (times: string[]) => void;

  setInventory: (config: WizardInventoryConfig) => void;

  setCondition: (config: WizardConditionConfig) => void;

  setInstructions: (instructions: string[]) => void;

  setNotes: (notes: string) => void;

  setPriority: (priority: "normal" | "important" | "urgent") => void;

  setPatientConfirmationRequired: (required: boolean) => void;

  goToStep: (step: MedicationWizardDraft["step"]) => void;

  resetWizard: () => void;
};

/**
 * Keep only the dose-time slots the newly selected pattern actually uses.
 * Earlier slots are preserved (twice-daily -> once keeps the first time),
 * but stale extras can never strand the user on Details or leak into the
 * submitted payload (for example, two old times after switching to PRN).
 */
function withPatternTimes(draft: MedicationWizardDraft): MedicationWizardDraft {
  return {
    ...draft,
    times: draft.times.slice(0, requiredTimeCount(draft)),
    weekendTimes: (draft.weekendTimes ?? []).slice(
      0,
      requiredWeekendTimeCount(draft),
    ),
  };
}

export const useMedicationWizardStore = create<MedicationWizardState>(
  (set) => ({
    draft: createInitialWizardDraft(),
    isRunning: false,
    editingLocalReminderId: null,

    startWizard: (medication) =>
      set({
        draft: {
          ...createInitialWizardDraft(),
          medication,
        },
        isRunning: true,
        editingLocalReminderId: null,
      }),

    loadDraftForLocalReminder: (localReminderId, draft) =>
      set({
        draft: { ...draft, step: 2, inventory: { ...draft.inventory, lowStockThresholdWasEdited: false, lowStockThresholdBaseline: draft.inventory.lowStockThreshold } },
        isRunning: true,
        editingLocalReminderId: localReminderId,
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
        draft: withPatternTimes({
          ...state.draft,
          frequencyMode,
          // Choosing a non-advanced mode clears any advanced selection so a
          // stale advanced config can never leak into the submitted DTO.
          ...(frequencyMode !== "advanced"
            ? { advancedKind: null }
            : {}),
        }),
      })),

    setAdvancedKind: (advancedKind) =>
      set((state) => ({
        draft: withPatternTimes({
          ...state.draft,
          frequencyMode: "advanced",
          advancedKind,
        }),
      })),

    clearAdvancedKind: () =>
      set((state) => ({ draft: { ...state.draft, advancedKind: null } })),

    // Writing a card's config also selects that card. Every advanced
    // control now has the same state semantics; a filled-but-unselected
    // card can no longer be stranded by the step gate.
    setInterval: (interval) =>
      set((state) => ({
        draft: withPatternTimes({
          ...state.draft,
          frequencyMode: "advanced",
          advancedKind: "interval",
          interval,
          intervalValues: {
            ...state.draft.intervalValues,
            ...(state.draft.interval ? { [state.draft.interval.unit]: state.draft.interval.value } : {}),
            [interval.unit]: interval.value,
          },
        }),
      })),

    setMultipleTimes: (multipleTimes) =>
      set((state) => ({
        draft: withPatternTimes({
          ...state.draft,
          frequencyMode: "advanced",
          advancedKind: "multipleTimes",
          multipleTimes,
        }),
      })),

    setSpecificDays: (specificDays) =>
      set((state) => ({
        draft: withPatternTimes({
          ...state.draft,
          frequencyMode: "advanced",
          advancedKind: "specificDays",
          specificDays,
        }),
      })),

    setCyclic: (cyclic) =>
      set((state) => ({
        draft: withPatternTimes({
          ...state.draft,
          frequencyMode: "advanced",
          advancedKind: "cyclic",
          cyclic,
        }),
      })),

    setStartDate: (startDate) =>
      set((state) => ({
        draft: { ...state.draft, startDate },
      })),

    setEndDate: (endDate) =>
      set((state) => ({
        draft: { ...state.draft, endDate },
      })),

    setTimes: (times) =>
      set((state) => ({
        draft: {
          ...state.draft,
          // Densify: a hole becomes an explicitly missing (invalid) slot.
          times: Array.from({ length: times.length }, (_, i) => times[i] ?? ""),
        },
      })),

    setWeekendOverride: (weekendOverride) =>
      set((state) => ({
        draft: withPatternTimes({ ...state.draft, weekendOverride }),
      })),

    setWeekendTimes: (weekendTimes) =>
      set((state) => ({
        draft: {
          ...state.draft,
          weekendTimes: Array.from(
            { length: weekendTimes.length },
            (_, i) => weekendTimes[i] ?? "",
          ),
        },
      })),

    setInventory: (inventory) =>
      set((state) => ({
        draft: { ...state.draft, inventory },
      })),

    setCondition: (condition) =>
      set((state) => ({
        draft: { ...state.draft, condition },
      })),

    setInstructions: (instructions) =>
      set((state) => ({
        draft: { ...state.draft, instructions },
      })),

    setNotes: (notes) =>
      set((state) => ({
        draft: { ...state.draft, notes },
      })),

    setPriority: (priority) =>
      set((state) => ({
        draft: { ...state.draft, priority },
      })),

    setPatientConfirmationRequired: (patientConfirmationRequired) =>
      set((state) => ({
        draft: { ...state.draft, patientConfirmationRequired },
      })),

    goToStep: (step) =>
      set((state) => ({
        draft: { ...state.draft, step },
      })),

    resetWizard: () =>
      set({
        draft: createInitialWizardDraft(),
        isRunning: false,
        editingLocalReminderId: null,
      }),
  }),
);
