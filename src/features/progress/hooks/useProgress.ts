/**
 * Data hooks for the Health Progress dashboard.
 *
 * One screen load = one `GET /progress/aggregate?patient_id&tab` (the backend
 * already applies the saved layout, day grouping and Jalali windows). Chart
 * cards whose saved override selects a *different* window are fetched as one
 * extra request per distinct window, so a card really shows the range it claims
 * instead of the app silently relabelling the default window.
 *
 * Nothing here computes a health metric: the app renders what the server says
 * (see `salamat_backend/src/modules/progress/utils/progress.types.ts`).
 */

import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import type { ProgressFilter } from "../components/ProgressFilterButton";
import { PROGRESS_TAB_ORDER } from "../components/progressTabLabels";

import { withSelfPatientProfileLearning } from "@/src/app/state/accountStore";
import {
  progressApi,
  progressShareViewApi,
  type AggregateQuery,
  type ProgressAggregateResponse,
  type ProgressChart,
  type ProgressDayGroup,
  type ProgressEvent,
  type ProgressPerson,
  type ProgressSectionSetting,
  type ProgressTab,
  type ProgressTimeRange,
  type ProgressViewMode,
  type ProgressViewSnapshot,
  type UpdateViewConfigPayload,
} from "@/src/lib/api/endpoints/progress";

// ------------------------------------------------------------------- keys

export const progressKeys = {
  all: ["progress"] as const,
  persons: () => [...progressKeys.all, "persons"] as const,
  aggregate: (
    patientId: string | null,
    tab: ProgressFilter,
    range?: ProgressTimeRange,
  ) => [...progressKeys.all, "aggregate", patientId ?? "self", tab, range ?? "default"] as const,
  viewConfig: (patientId: string | null) =>
    [...progressKeys.all, "view-config", patientId ?? "self"] as const,
  months: (patientId: string | null) =>
    [...progressKeys.all, "months", patientId ?? "self"] as const,
  shareCodes: (patientId: string | null) =>
    [...progressKeys.all, "share-codes", patientId ?? "self"] as const,
  shareGranted: (code: string) =>
    [...progressKeys.all, "share-granted", code] as const,
  shareAggregate: (code: string, tab: ProgressTab) =>
    [...progressKeys.all, "share-aggregate", code, tab] as const,
};

// ------------------------------------------------------------------- persons

export function useProgressPersons(enabled = true) {
  return useQuery({
    queryKey: progressKeys.persons(),
    // Persons is the discovery read: it remains callable even when the self
    // profile is absent, because it can still discover managed subjects.
    // Its no-subject PATIENT_PROFILE_REQUIRED answer is nevertheless proof
    // that implicit-self Today/Treatment reads must stop repeating.
    queryFn: () =>
      withSelfPatientProfileLearning(undefined, () => progressApi.persons()),
    enabled,
    staleTime: 60_000,
    refetchOnReconnect: true,
  });
}

/**
 * The subject every Progress query is scoped to, guaranteed to be one the
 * server actually listed for this account (an id from a stale store or a
 * revoked caregiver link falls back to the actor's own profile).
 */
export function useProgressSubject(persons: ProgressPerson[] | undefined, selectedId: string | null) {
  return useMemo(() => {
    const list = persons ?? [];
    const match = selectedId ? list.find((p) => p.patient_id === selectedId) : undefined;
    const fallback = list.find((p) => p.is_self) ?? list[0];
    const person = match ?? fallback ?? null;
    return {
      person,
      /** `null` asks the server for the actor's own subject. */
      patientId: person?.patient_id ?? null,
      needsFallback: Boolean(selectedId) && !match,
    };
  }, [persons, selectedId]);
}

// ------------------------------------------------------------------- aggregate

export type ProgressCardState = {
  chart: ProgressChart;
  sectionId: string;
  /** The window this card is really showing. */
  range: ProgressTimeRange | string;
  /** Persisted override, so the menu can pre-select what is stored. */
  setting?: ProgressSectionSetting;
  pending: boolean;
  failed: boolean;
};

export type ProgressDashboardResult = {
  data: ProgressAggregateResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  /** Cards of the active tab, each bound to its own persisted window. */
  cards: ProgressCardState[];
  /** Cards grouped by category (all four when the active tab is «all»). */
  cardsByTab: Partial<Record<ProgressTab, ProgressCardState[]>>;
  /** `event_count` is the truth; `events` may be clipped by `limit`. */
  totalEvents: number;
  refetch: () => Promise<unknown>;
};

type WindowOverride = { range: ProgressTimeRange; from?: string; to?: string };

function windowKey(entry: WindowOverride): string {
  return `${entry.range}|${entry.from ?? ""}|${entry.to ?? ""}`;
}

/**
 * A chart the backend computed over zero records carries `empty: true` with
 * no summary value, values or series points. Such a card must never render a
 * box — the Progress screen hides categories whose charts are all empty.
 * Summary-only charts (`empty` with a real summary/value) still count.
 */
function chartHasData(chart: ProgressChart): boolean {
  if (!chart.empty) return true;
  if (chart.summary?.value != null) return true;
  if ((chart.values?.length ?? 0) > 0) return true;
  return (chart.series ?? []).some((series) => (series.points?.length ?? 0) > 0);
}

function rangesOfInterest(
  response: ProgressAggregateResponse | undefined,
  tab: ProgressTab,
): WindowOverride[] {
  if (!response) return [];
  const screen = response.range.range as ProgressTimeRange;
  const settings = response.view?.section_settings ?? {};
  const wanted = new Map<string, WindowOverride>();

  for (const chart of response.tabs?.[tab]?.charts ?? []) {
    const setting = settings[chart.section_id];
    if (!setting) continue;
    if (setting.range === screen) continue;
    if (setting.range === "custom") {
      if (!setting.from || !setting.to) continue;
      const entry: WindowOverride = {
        range: "custom",
        from: setting.from,
        to: setting.to,
      };
      wanted.set(windowKey(entry), entry);
      continue;
    }
    if (setting.range === "month") continue; // aggregate-level only on the backend
    const entry: WindowOverride = { range: setting.range };
    wanted.set(windowKey(entry), entry);
  }

  return [...wanted.values()];
}

/** Merge all permitted tabs into one chronological history for «همه ثبت‌ها». */
export function mergeAllTabDays(
  data: ProgressAggregateResponse | undefined,
  filters?: ProgressFilter[],
): {
  days: ProgressDayGroup[];
  totalEvents: number;
  charts: ProgressChart[];
} {
  if (!data) return { days: [], totalEvents: 0, charts: [] };
  const byDay = new Map<
    string,
    { events: ProgressEvent[]; eventCount: number }
  >();
  let totalEvents = 0;
  const charts: ProgressChart[] = [];
  const selectedTabs =
    !filters || filters.length === 0 || filters.includes("all")
      ? PROGRESS_TAB_ORDER
      : PROGRESS_TAB_ORDER.filter((tab) => filters.includes(tab));

  for (const tab of selectedTabs) {
    const domain = data.tabs?.[tab];
    if (!domain) continue;
    totalEvents += domain.event_count ?? 0;
    charts.push(...(domain.charts ?? []));
    for (const group of domain.days ?? []) {
      const entry = byDay.get(group.day_key) ?? { events: [], eventCount: 0 };
      entry.events.push(...(group.events ?? []));
      entry.eventCount += group.event_count ?? group.events?.length ?? 0;
      byDay.set(group.day_key, entry);
    }
  }

  const days = [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day_key, entry]) => {
      const sorted = [...entry.events].sort((a, b) => {
        const left = a.recorded_time || a.time;
        const right = b.recorded_time || b.time;
        return left < right ? 1 : left > right ? -1 : 0;
      });
      return {
        day_key,
        event_count: entry.eventCount,
        events: sorted.slice(0, 200),
      };
    });

  return { days, totalEvents, charts };
}

export function useProgressDashboard(input: {
  patientId: string | null;
  tab: ProgressFilter;
  enabled?: boolean;
}): ProgressDashboardResult {
  const { patientId, tab, enabled = true } = input;
  const queryClient = useQueryClient();
  const isAll = tab === "all";
  const queryTab: ProgressTab | undefined = isAll ? undefined : tab;

  const base = useQuery({
    queryKey: progressKeys.aggregate(patientId, isAll ? "all" : tab),
    queryFn: () =>
      progressApi.aggregate({ patient_id: patientId ?? undefined, tab: queryTab } satisfies AggregateQuery),
    enabled,
    staleTime: 20_000,
    refetchOnReconnect: true,
    placeholderData: keepPreviousData,
  });

  const extraRanges = useMemo(
    () => (queryTab ? rangesOfInterest(base.data, queryTab) : []),
    [base.data, queryTab],
  );

  const extras = useQueries({
    queries: extraRanges.map((entry) => ({
      // Custom windows must not collide with `last_12_months` or with another
      // card's custom from/to; the query key carries the exact requested window.
      queryKey: [
        ...progressKeys.aggregate(patientId, tab, entry.range),
        entry.from ?? null,
        entry.to ?? null,
      ] as const,
      queryFn: () =>
        progressApi.aggregate({
          patient_id: patientId ?? undefined,
          tab: queryTab,
          range: entry.range,
          from: entry.from,
          to: entry.to,
        }),
      enabled: enabled && extraRanges.length > 0,
      staleTime: 20_000,
      refetchOnReconnect: true,
    })),
  });

  const merged = useMemo(() => mergeAllTabDays(base.data), [base.data]);

  const cards = useMemo<ProgressCardState[]>(() => {
    const charts = isAll ? merged.charts : base.data?.tabs?.[tab]?.charts ?? [];
    if (!base.data) return [];
    const screen = base.data.range.range as ProgressTimeRange;
    const settings = base.data.view?.section_settings ?? {};

    if (isAll) {
      return charts.map((chart) => ({
        chart,
        sectionId: chart.section_id,
        range: screen,
        pending: false,
        failed: false,
      }));
    }
    return charts.map((chart) => {
      const setting = settings[chart.section_id];
      const wantsRange = setting && setting.range !== screen ? setting.range : null;
      if (!wantsRange) return { chart, sectionId: chart.section_id, range: screen, pending: false, failed: false };

      const wantedKey = windowKey({
        range: wantsRange,
        from: wantsRange === "custom" ? (setting?.from ?? undefined) : undefined,
        to: wantsRange === "custom" ? (setting?.to ?? undefined) : undefined,
      });
      const index = extraRanges.findIndex(
        (entry) => windowKey(entry) === wantedKey,
      );
      const result = extras[index];
      if (!result || result.isPending) {
        return { chart, sectionId: chart.section_id, range: wantsRange, setting, pending: true, failed: false };
      }
      if (result.isError) {
        return { chart, sectionId: chart.section_id, range: wantsRange, setting, pending: false, failed: true };
      }
      const swapped = result.data?.tabs?.[tab]?.charts?.find(
        (candidate) => candidate.section_id === chart.section_id,
      );
      return {
        chart: swapped ?? chart,
        sectionId: chart.section_id,
        range: wantsRange,
        setting,
        pending: false,
        failed: false,
      };
    });
  }, [base.data, extras, extraRanges, isAll, merged.charts, tab]);

  const cardsByTab = useMemo(() => {
    const grouped: Partial<Record<ProgressTab, ProgressCardState[]>> = {};
    if (!base.data) return grouped;
    if (!isAll && queryTab) {
      grouped[queryTab] = cards.filter((card) => chartHasData(card.chart));
      return grouped;
    }
    const screen = base.data.range.range as ProgressTimeRange;
    for (const tabId of PROGRESS_TAB_ORDER) {
      grouped[tabId] = (base.data.tabs?.[tabId]?.charts ?? [])
        .filter(chartHasData)
        .map((chart) => ({
          chart,
          sectionId: chart.section_id,
          range: screen,
          pending: false,
          failed: false,
        }));
    }
    return grouped;
  }, [base.data, cards, isAll, queryTab]);

  const refetch = useCallback(async () => {
    const results = await Promise.all([
      base.refetch(),
      ...extraRanges.map((_, index) => extras[index]?.refetch?.()),
    ]);
    queryClient.invalidateQueries({ queryKey: progressKeys.all });
    return results;
  }, [base, extraRanges, extras, queryClient]);

  return {
    data: base.data,
    cardsByTab,
    // `isPending` also describes an intentionally disabled query. The
    // public dashboard field means "a first load is actually in flight";
    // using React Query's derived flag prevents an absent subject from
    // looking like a permanent loading state.
    isLoading: base.isLoading,
    isFetching: base.isFetching,
    error: base.error,
    cards,
    totalEvents: isAll
      ? merged.totalEvents
      : base.data?.tabs?.[tab]?.event_count ?? 0,
    refetch,
  };
}

/**
 * Every readable tab's section descriptors + saved layout, in one call.
 *
 * `limit: 1` keeps the payload tiny: the Customize screen only needs the card
 * descriptors (`view.sections`) and the saved layout, and the per-day event
 * clipping is applied by the same service. No parallel "sections" endpoint is
 * invented — the aggregate route is already the only door to this metadata.
 */
export function useProgressLayout(patientId: string | null, enabled = true) {
  return useQuery({
    queryKey: [...progressKeys.all, "layout", patientId ?? "self"],
    queryFn: () => progressApi.aggregate({ patient_id: patientId ?? undefined, limit: 1 }),
    enabled,
    staleTime: 10_000,
    refetchOnReconnect: true,
  });
}

/** Same renderer, fed by a share code instead of the caller's own links. */
export function useProgressShareDashboard(input: { code: string | null; tab: ProgressTab }) {
  const { code, tab } = input;
  return useQuery({
    queryKey: code ? progressKeys.shareAggregate(code, tab) : ["progress", "share-aggregate", "none"],
    queryFn: () => progressShareViewApi.aggregate({ share_code: code ?? "", tab }),
    enabled: Boolean(code),
    refetchOnReconnect: true,
    retry: 0,
    // Same rule as the dashboard: a tab switch must not blank the report the
    // reader is already looking at (without this, `isPending` swaps the whole
    // chrome for a full-screen loader on every tap).
    placeholderData: keepPreviousData,
  });
}

// ------------------------------------------------------------------- layout

export function useProgressViewConfig(patientId: string | null, enabled = true) {
  return useQuery({
    queryKey: progressKeys.viewConfig(patientId),
    queryFn: () => progressApi.viewConfig(patientId ?? undefined),
    enabled,
    staleTime: 30_000,
  });
}

export function useSaveProgressViewConfig(patientId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateViewConfigPayload) =>
      progressApi.updateViewConfig({ ...payload, patient_id: patientId ?? undefined }),
    onSuccess: (snapshot) => {
      queryClient.setQueryData(progressKeys.viewConfig(patientId), snapshot);
      // The layout is embedded in the dashboard read model (and in the card
      // descriptors the customize list is built from), so both must re-read.
      queryClient.invalidateQueries({ queryKey: [...progressKeys.all, "aggregate"] });
      queryClient.invalidateQueries({ queryKey: [...progressKeys.all, "layout"] });
    },
  });
}

/** Three-dot menu on one card: hide it, or change the window it shows. */
export function usePatchProgressSection(patientId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sectionId,
      hidden,
      range,
      from,
      to,
    }: {
      sectionId: string;
      hidden?: boolean;
      range?: ProgressTimeRange;
      from?: string | null;
      to?: string | null;
    }) =>
      progressApi.patchSection(sectionId, {
        patient_id: patientId ?? undefined,
        hidden,
        range,
        from,
        to,
      }),
    onSuccess: (snapshot) => {
      queryClient.setQueryData<ProgressViewSnapshot>(
        progressKeys.viewConfig(patientId),
        snapshot,
      );
      queryClient.invalidateQueries({ queryKey: [...progressKeys.all, "aggregate"] });
      queryClient.invalidateQueries({ queryKey: [...progressKeys.all, "layout"] });
    },
  });
}

/** List/Charts segmented control — persisted with the rest of the layout. */
export function useSetProgressViewMode(patientId: string | null) {
  const save = useSaveProgressViewConfig(patientId);
  return useMutation({
    mutationFn: (mode: ProgressViewMode) => save.mutateAsync({ view_mode: mode }),
  });
}

// ------------------------------------------------------------------- months + export

export function useProgressMonths(patientId: string | null, enabled = true) {
  return useQuery({
    queryKey: progressKeys.months(patientId),
    queryFn: () => progressApi.months(patientId ?? undefined),
    enabled,
    staleTime: 60_000,
    refetchOnReconnect: true,
  });
}

export function useExportProgressPdf(patientId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { month: string; email: string; tabs?: ProgressTab[] }) =>
      progressApi.exportPdf({ ...payload, patient_id: patientId ?? undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressKeys.months(patientId) });
    },
  });
}

// ------------------------------------------------------------------- share codes

export function useCreateProgressShareCode(patientId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      scopes?: ProgressTab[];
      expires_in_minutes?: number;
      single_use?: boolean;
      recipient_label?: string;
    }) => progressApi.createShareCode({ ...payload, patient_id: patientId ?? undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressKeys.shareCodes(patientId) });
    },
  });
}

export function useProgressShareCodes(patientId: string | null, enabled = true) {
  return useQuery({
    queryKey: progressKeys.shareCodes(patientId),
    queryFn: () => progressApi.listShareCodes(patientId ?? undefined),
    enabled,
    staleTime: 15_000,
  });
}

export function useRevokeProgressShareCode(patientId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (codeId: string) => progressApi.revokeShareCode(codeId, patientId ?? undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressKeys.shareCodes(patientId) });
    },
  });
}

export function useRedeemProgressShareCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => progressApi.redeemShareCode(code),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressKeys.all });
    },
  });
}

/** Inspect a code without consuming it (expiry + limits for the banner). */
export function useProgressShareGranted(code: string | null) {
  return useQuery({
    queryKey: code ? progressKeys.shareGranted(code) : ["progress", "share-granted", "none"],
    queryFn: () => progressShareViewApi.granted(code ?? ""),
    enabled: Boolean(code),
    retry: 0,
    staleTime: 10_000,
  });
}
