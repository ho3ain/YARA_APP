/**
 * Progress screen selection state.
 *
 * Module-level (in-memory) on purpose: the dashboard is a *live* view of health
 * data, so the picked person and filters must survive navigation (Progress →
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
  /** Multi-select report categories; `["all"]` means every permitted category. */
  filters: ProgressFilter[];
  /** Last single category, kept for compatibility with older consumers. */
  tab: ProgressFilter;
  /**
   * `null` means "follow the server layout" (`view.view_mode`). The segmented
   * control sets it optimistically and PUTs the same value to `view-config`.
   */
  mode: ProgressViewMode | null;
  /** Read-only view opened with a 6-digit code (never persisted). */
  shareCode: string | null;

  setPatient: (patientId: string | null) => void;
  setFilters: (filters: ProgressFilter[]) => void;
  toggleFilter: (filter: ProgressFilter) => void;
  setTab: (tab: ProgressFilter) => void;
  setMode: (mode: ProgressViewMode) => void;
  resetMode: () => void;
  setShareCode: (code: string | null) => void;
};

function normalizeFilters(filters: ProgressFilter[]): ProgressFilter[] {
  if (!filters.length) return ["all"];
  if (filters.includes("all")) return ["all"];
  return [...new Set(filters)];
}

export const useProgressStore = create<ProgressSelectionState>((set) => ({
  patientId: null,
  filters: ["all"],
  tab: "all",
  mode: null,
  shareCode: null,

  setPatient: (patientId) => set({ patientId }),
  setFilters: (filters) => {
    const normalized = normalizeFilters(filters);
    set({
      filters: normalized,
      tab: normalized.length === 1 ? normalized[0] : "all",
    });
  },
  toggleFilter: (filter) =>
    set((state) => {
      const current = state.filters ?? [state.tab];
      let next: ProgressFilter[];
      if (filter === "all") {
        next = ["all"];
      } else if (current.includes("all")) {
        next = [filter];
      } else if (current.includes(filter)) {
        next = current.filter((item) => item !== filter);
        if (!next.length) next = ["all"];
      } else {
        next = [...current, filter];
      }
      return {
        filters: next,
        tab: next.length === 1 ? next[0] : "all",
      };
    }),
  setTab: (tab) => set({ tab, filters: [tab] }),
  setMode: (mode) => set({ mode }),
  resetMode: () => set({ mode: null }),
  setShareCode: (shareCode) => set({ shareCode }),
}));
