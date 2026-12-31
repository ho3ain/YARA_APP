/**
 * Progress screen selection state.
 *
 * Module-level (in-memory) on purpose: the dashboard is a *live* view of health
 * data, so the picked person and tab must survive navigation (Progress →
 * Customize → back), but must not be resurrected from disk into a possibly
 * different account/session. The layout itself (hidden cards, per-card ranges,
 * list/chart mode) is server data — see `progressApi.viewConfig` — and is never
 * mirrored here.
 */

import { create } from "zustand";
import type { ProgressViewMode } from "@/src/lib/api/endpoints/progress";
import type { ProgressFilter } from "../components/ProgressFilterButton";

export type ProgressSelectionState = {
  /** Health subject driving every query. `null` = the account's own profile. */
  patientId: string | null;
  tab: ProgressFilter;
  /**
   * `null` means "follow the server layout" (`view.view_mode`). The segmented
   * control sets it optimistically and PUTs the same value to `view-config`.
   */
  mode: ProgressViewMode | null;
  /** Read-only view opened with a 6-digit code (never persisted). */
  shareCode: string | null;

  setPatient: (patientId: string | null) => void;
  setTab: (tab: ProgressFilter) => void;
  setMode: (mode: ProgressViewMode) => void;
  resetMode: () => void;
  setShareCode: (code: string | null) => void;
};

export const useProgressStore = create<ProgressSelectionState>((set) => ({
  patientId: null,
  tab: "all",
  mode: null,
  shareCode: null,

  setPatient: (patientId) => set({ patientId }),
  setTab: (tab) => set({ tab }),
  setMode: (mode) => set({ mode }),
  resetMode: () => set({ mode: null }),
  setShareCode: (shareCode) => set({ shareCode }),
}));
