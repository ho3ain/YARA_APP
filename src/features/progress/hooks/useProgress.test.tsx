/**
 * Progress data hooks + selection state.
 *
 * These tests pin the two promises the screens are built on:
 *  1. one `GET /progress/aggregate` per tab (plus one per *distinct* per-card
 *     window), never a second parallel "sections"/"metrics" API; and
 *  2. every mutation writes the layout back to the server and invalidates both
 *     the view-config and the dashboard, so a reload shows what was saved.
 *
 * The endpoint module is mocked at its boundary: request shapes themselves are
 * pinned in `progress.contract.test.ts`.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { SalamatError } from "@/src/lib/api/errors";
import {
  progressApi,
  progressShareViewApi,
} from "@/src/lib/api/endpoints/progress";
import {
  progressKeys,
  useCreateProgressShareCode,
  useExportProgressPdf,
  usePatchProgressSection,
  useProgressDashboard,
  useProgressLayout,
  useProgressMonths,
  useProgressPersons,
  useProgressShareCodes,
  useProgressShareDashboard,
  useProgressShareGranted,
  useProgressSubject,
  useProgressViewConfig,
  useRedeemProgressShareCode,
  useRevokeProgressShareCode,
  useSaveProgressViewConfig,
  useSetProgressViewMode,
} from "./useProgress";
import { useProgressStore } from "../state/progressStore";
import { createProgressTestQueryClient } from "../testing/progressTestClient";
import {
  aggregateResponse,
  PERSONS,
  SELF,
  VIEW_SNAPSHOT,
} from "../testing/progressFixtures";

const mockPersons = jest.fn();
const mockAggregate = jest.fn();
const mockMonths = jest.fn();
const mockViewConfig = jest.fn();
const mockUpdateViewConfig = jest.fn();
const mockPatchSection = jest.fn();
const mockExportPdf = jest.fn();
const mockCreateShareCode = jest.fn();
const mockListShareCodes = jest.fn();
const mockRevokeShareCode = jest.fn();
const mockRedeemShareCode = jest.fn();
const mockGranted = jest.fn();
const mockShareAggregate = jest.fn();

jest.mock("@/src/lib/api/endpoints/progress", () => ({
  progressApi: {
    persons: () => mockPersons(),
    aggregate: (query: unknown) => mockAggregate(query),
    months: (patientId?: string) => mockMonths(patientId),
    viewConfig: (patientId?: string) => mockViewConfig(patientId),
    updateViewConfig: (payload: unknown) => mockUpdateViewConfig(payload),
    patchSection: (sectionId: string, payload: unknown) => mockPatchSection(sectionId, payload),
    exportPdf: (payload: unknown) => mockExportPdf(payload),
    createShareCode: (payload: unknown) => mockCreateShareCode(payload),
    listShareCodes: (patientId?: string) => mockListShareCodes(patientId),
    revokeShareCode: (codeId: string, patientId?: string) => mockRevokeShareCode(codeId, patientId),
    redeemShareCode: (code: string) => mockRedeemShareCode(code),
  },
  progressShareViewApi: {
    granted: (code: string) => mockGranted(code),
    aggregate: (query: unknown) => mockShareAggregate(query),
  },
}));

let queryClient = createProgressTestQueryClient();

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  useAccountStore.getState().clearAccount();
  queryClient = createProgressTestQueryClient();
  useProgressStore.setState({ patientId: null, tab: "medications", mode: null, shareCode: null });

  mockPersons.mockResolvedValue(PERSONS);
  mockAggregate.mockResolvedValue(aggregateResponse());
  mockMonths.mockResolvedValue({
    subject: { patient_id: SELF.patient_id, display_name: SELF.display_name, timezone: "Asia/Tehran" },
    months: [],
  });
  mockViewConfig.mockResolvedValue(VIEW_SNAPSHOT);
  mockUpdateViewConfig.mockResolvedValue(VIEW_SNAPSHOT);
  mockPatchSection.mockResolvedValue(VIEW_SNAPSHOT);
  mockExportPdf.mockResolvedValue(undefined);
  mockCreateShareCode.mockResolvedValue(undefined);
  mockListShareCodes.mockResolvedValue([]);
  mockRevokeShareCode.mockResolvedValue({ revoked: true });
  mockRedeemShareCode.mockResolvedValue(undefined);
  mockGranted.mockResolvedValue(undefined);
  mockShareAggregate.mockResolvedValue(aggregateResponse());
});

afterEach(() => {
  // Drop every cache so no GC/timer from one test is still pending in the next.
  queryClient.clear();
});

describe("person selection", () => {
  it("loads the accessible subjects once and caches them", async () => {
    const { result, rerender } = renderHook(() => useProgressPersons(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    rerender(undefined);
    expect(mockPersons).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual(PERSONS);
  });

  it("does not ask for persons when the picker is not open", () => {
    const { result } = renderHook(() => useProgressPersons(false), { wrapper });
    expect(mockPersons).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("records the no-subject discovery answer so implicit-self reads stop", async () => {
    mockPersons.mockRejectedValue(
      new SalamatError(
        "PATIENT_PROFILE_REQUIRED",
        "No health subject profile is available for this account",
        404,
      ),
    );

    const { result } = renderHook(() => useProgressPersons(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(useAccountStore.getState().selfPatientStatus).toBe("absent");
  });

  it("resolves the selected subject from the list the server returned", () => {
    const mother = PERSONS[1];
    const { result } = renderHook(
      () => useProgressSubject(PERSONS, mother.patient_id),
      { wrapper },
    );
    expect(result.current.patientId).toBe(mother.patient_id);
    expect(result.current.person?.display_name).toBe(mother.display_name);
    expect(result.current.needsFallback).toBe(false);
  });

  it("falls back to the actor's own profile for a stale or revoked id", () => {
    const { result } = renderHook(
      () => useProgressSubject(PERSONS, "someone-elses-patient"),
      { wrapper },
    );
    expect(result.current.patientId).toBe(SELF.patient_id);
    expect(result.current.needsFallback).toBe(true);
  });

  it("treats `null` as 'my own subject' and keeps it null (the server decides)", () => {
    const { result } = renderHook(() => useProgressSubject(PERSONS, null), { wrapper });
    expect(result.current.patientId).toBe(SELF.patient_id);
    expect(result.current.needsFallback).toBe(false);

    const empty = renderHook(() => useProgressSubject(undefined, "p-1"), { wrapper });
    expect(empty.result.current.person).toBeNull();
    expect(empty.result.current.patientId).toBeNull();
  });
});

describe("dashboard read model", () => {
  it("reads the active tab through the aggregate door only", async () => {
    const { result } = renderHook(
      () => useProgressDashboard({ patientId: SELF.patient_id, tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(mockAggregate).toHaveBeenCalledWith({ patient_id: SELF.patient_id, tab: "medications" });
    expect(mockViewConfig).not.toHaveBeenCalled();
    expect(mockPersons).not.toHaveBeenCalled();
    expect(result.current.totalEvents).toBe(3);
    expect(result.current.cards.map((card) => card.sectionId)).toEqual([
      "medication_adherence_progress",
      "medication_daily_status",
    ]);
  });

  it("omits the subject for the account's own dashboard", async () => {
    renderHook(() => useProgressDashboard({ patientId: null, tab: "symptoms" }), { wrapper });
    await waitFor(() => expect(mockAggregate).toHaveBeenCalled());
    expect(mockAggregate.mock.calls[0][0]).toEqual({ patient_id: undefined, tab: "symptoms" });
  });

  it("re-reads when the tab changes and keeps both windows cached", async () => {
    const { result, rerender } = renderHook(
      ({ tab }: { tab: "medications" | "measurements" }) =>
        useProgressDashboard({ patientId: SELF.patient_id, tab }),
      { wrapper, initialProps: { tab: "medications" as "medications" | "measurements" } },
    );
    await waitFor(() => expect(result.current.data).toBeDefined());
    rerender({ tab: "measurements" });
    await waitFor(() => expect(mockAggregate).toHaveBeenCalledTimes(2));
    expect(mockAggregate.mock.calls[1][0]).toEqual({
      patient_id: SELF.patient_id,
      tab: "measurements",
    });
    expect(result.current.data?.range.range).toBe("last_30_days");
  });

  it("fetches one extra window per distinct per-card override and swaps that card's data", async () => {
    const base = aggregateResponse({
      view: {
        view_mode: "charts",
        sections: [],
        hidden_sections: [],
        section_settings: {
          medication_daily_status: { hidden: false, range: "last_7_days", from: null, to: null },
        },
      },
    });
    const sevenDay = aggregateResponse({
      tabs: {
        ...base.tabs,
        medications: {
          event_count: 9,
          days: [],
          charts: [
            {
              ...base.tabs.medications!.charts![1],
              summary: { label: "رویداد", value: 9, tone: "info" as const },
            },
          ],
        },
      },
    });
    mockAggregate.mockImplementation((query: { range?: string }) =>
      Promise.resolve(query?.range === "last_7_days" ? sevenDay : base),
    );

    const { result } = renderHook(
      () => useProgressDashboard({ patientId: SELF.patient_id, tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.cards[1].pending).toBe(false));

    expect(mockAggregate).toHaveBeenCalledWith({
      patient_id: SELF.patient_id,
      tab: "medications",
      range: "last_7_days",
    });
    expect(result.current.cards[1].range).toBe("last_7_days");
    expect(result.current.cards[1].chart.summary.value).toBe(9);
    // The card without an override keeps the screen window untouched.
    expect(result.current.cards[0].range).toBe("last_30_days");
    expect(result.current.cards[0].failed).toBe(false);
  });

  it("keeps distinct custom windows and last_12_months in distinct query keys", async () => {
    const base = aggregateResponse({
      view: {
        view_mode: "charts",
        sections: [],
        hidden_sections: [],
        section_settings: {
          medication_adherence_progress: {
            hidden: false,
            range: "custom",
            from: "2026-01-01",
            to: "2026-01-31",
          },
          medication_daily_status: {
            hidden: false,
            range: "custom",
            from: "2026-03-01",
            to: "2026-03-31",
          },
        },
      },
    });

    const withValue = (value: number) =>
      aggregateResponse({
        tabs: {
          ...base.tabs,
          medications: {
            ...base.tabs.medications!,
            charts: base.tabs.medications!.charts!.map((chart) => ({
              ...chart,
              summary: { label: "رویداد", value },
            })),
          },
        },
      });

    mockAggregate.mockImplementation(
      (query: { range?: string; from?: string; to?: string }) => {
        if (query?.from === "2026-01-01") return Promise.resolve(withValue(11));
        if (query?.from === "2026-03-01") return Promise.resolve(withValue(33));
        return Promise.resolve(base);
      },
    );

    const { result } = renderHook(
      () => useProgressDashboard({ patientId: SELF.patient_id, tab: "medications" }),
      { wrapper },
    );

    await waitFor(() =>
      expect(
        result.current.cards.length === 2 &&
          result.current.cards.every((card) => !card.pending),
      ).toBe(true),
    );
    expect(result.current.cards[0].chart.summary.value).toBe(11);
    expect(result.current.cards[1].chart.summary.value).toBe(33);
  });

  it("marks a card failed when only its own window could not be read", async () => {
    const base = aggregateResponse({
      view: {
        view_mode: "charts",
        sections: [],
        hidden_sections: [],
        section_settings: {
          medication_daily_status: { hidden: false, range: "last_7_days", from: null, to: null },
        },
      },
    });
    mockAggregate.mockImplementation((query: { range?: string }) =>
      query?.range ? Promise.reject(new Error("boom")) : Promise.resolve(base),
    );

    const { result } = renderHook(
      () => useProgressDashboard({ patientId: SELF.patient_id, tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.cards[1].failed).toBe(true));
    expect(result.current.error).toBeNull();
    expect(result.current.cards[0].failed).toBe(false);
  });

  it("surfaces a transport failure so the screen can show offline + retry", async () => {
    const offline = Object.assign(new Error("no route"), { isNetworkError: true });
    mockAggregate.mockRejectedValue(offline);
    const { result } = renderHook(
      () => useProgressDashboard({ patientId: SELF.patient_id, tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.error).toBe(offline));
    expect(result.current.error).toBe(offline);
    expect(result.current.isLoading).toBe(false);
  });

  it("refetch() re-reads the dashboard and invalidates every progress cache", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(
      () => useProgressDashboard({ patientId: SELF.patient_id, tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.data).toBeDefined());
    invalidate.mockClear();
    await act(async () => {
      await result.current.refetch();
    });
    // `refetch()` re-reads the dashboard *and* invalidates the feature key, so
    // the active query is refreshed again by that invalidation. Both are wanted:
    // a pull-to-refresh must not leave a stale per-card window behind.
    expect(mockAggregate.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: progressKeys.all });
  });

  it("asks for the layout descriptors with the cheapest possible page", async () => {
    const { result } = renderHook(() => useProgressLayout(SELF.patient_id), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockAggregate).toHaveBeenCalledWith({ patient_id: SELF.patient_id, limit: 1 });
  });
});

describe("view configuration", () => {
  it("reads the saved layout for the chosen subject", async () => {
    const { result } = renderHook(() => useProgressViewConfig(SELF.patient_id), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockViewConfig).toHaveBeenCalledWith(SELF.patient_id);
  });

  it("saves the whole layout document with the subject stamped in", async () => {
    const { result } = renderHook(() => useSaveProgressViewConfig(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ view_mode: "charts", hidden_sections: ["bp_trend"] });
    });
    expect(mockUpdateViewConfig).toHaveBeenCalledWith({
      view_mode: "charts",
      hidden_sections: ["bp_trend"],
      patient_id: SELF.patient_id,
    });
  });

  it("writes the fresh snapshot into the cache and re-reads dashboard + cards", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const setQueryData = jest.spyOn(queryClient, "setQueryData");
    const saved = { ...VIEW_SNAPSHOT, view_mode: "charts" as const };
    mockUpdateViewConfig.mockResolvedValue(saved);

    const { result } = renderHook(() => useSaveProgressViewConfig(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ view_mode: "charts" });
    });

    expect(setQueryData).toHaveBeenCalledWith(progressKeys.viewConfig(SELF.patient_id), saved);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [...progressKeys.all, "aggregate"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [...progressKeys.all, "layout"] });
    expect(queryClient.getQueryData(progressKeys.viewConfig(SELF.patient_id))).toEqual(saved);
  });

  it("patches a single card through the section route", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => usePatchProgressSection(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ sectionId: "bp_trend", hidden: true });
    });
    expect(mockPatchSection).toHaveBeenCalledWith("bp_trend", {
      patient_id: SELF.patient_id,
      hidden: true,
      range: undefined,
      from: undefined,
      to: undefined,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [...progressKeys.all, "aggregate"] });
  });

  it("persists a custom window for one card without touching the others", async () => {
    const { result } = renderHook(() => usePatchProgressSection(null), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        sectionId: "medication_daily_status",
        range: "custom",
        from: "2026-04-01",
        to: "2026-04-30",
      });
    });
    expect(mockPatchSection).toHaveBeenCalledWith("medication_daily_status", {
      patient_id: undefined,
      hidden: undefined,
      range: "custom",
      from: "2026-04-01",
      to: "2026-04-30",
    });
  });

  it("drives the list/chart switch through the same save path", async () => {
    const { result } = renderHook(() => useSetProgressViewMode(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync("list");
    });
    expect(mockUpdateViewConfig).toHaveBeenCalledWith({
      view_mode: "list",
      patient_id: SELF.patient_id,
    });
  });
});

describe("export + share codes", () => {
  it("requests the export months for the chosen subject only", async () => {
    const { result } = renderHook(() => useProgressMonths(SELF.patient_id), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockMonths).toHaveBeenCalledWith(SELF.patient_id);
  });

  it("sends the export with the subject stamped in and refreshes the month list", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useExportProgressPdf(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ month: "2026-05", email: "sara@example.com" });
    });
    expect(mockExportPdf).toHaveBeenCalledWith({
      month: "2026-05",
      email: "sara@example.com",
      patient_id: SELF.patient_id,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: progressKeys.months(SELF.patient_id) });
  });

  it("generates a code for the chosen subject and refreshes the code list", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useCreateProgressShareCode(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ scopes: ["medications"], single_use: true });
    });
    expect(mockCreateShareCode).toHaveBeenCalledWith({
      scopes: ["medications"],
      single_use: true,
      patient_id: SELF.patient_id,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: progressKeys.shareCodes(SELF.patient_id) });
  });

  it("revokes by code id and re-reads the list so the row flips to revoked", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useRevokeProgressShareCode(SELF.patient_id), { wrapper });
    await act(async () => {
      await result.current.mutateAsync("c-1");
    });
    expect(mockRevokeShareCode).toHaveBeenCalledWith("c-1", SELF.patient_id);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: progressKeys.shareCodes(SELF.patient_id) });
  });

  it("invalidates every progress cache after a redemption", async () => {
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useRedeemProgressShareCode(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync("480213");
    });
    expect(mockRedeemShareCode).toHaveBeenCalledWith("480213");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: progressKeys.all });
  });

  it("keeps an unknown code's failure instead of retrying it away", async () => {
    mockGranted.mockRejectedValue({ details: { code: "SHARE_CODE_INVALID" }, message: "کد یافت نشد" });
    const { result } = renderHook(() => useProgressShareGranted("000000"), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockGranted).toHaveBeenCalledTimes(1);
    expect((result.current.error as unknown as { details: { code: string } }).details.code).toBe(
      "SHARE_CODE_INVALID",
    );
  });

  it("does not probe a code the user has not entered", () => {
    const { result } = renderHook(() => useProgressShareGranted(null), { wrapper });
    expect(mockGranted).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("reads a granted dashboard by code, with no subject parameter at all", async () => {
    const { result } = renderHook(
      () => useProgressShareDashboard({ code: "480213", tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockShareAggregate).toHaveBeenCalledWith({ share_code: "480213", tab: "medications" });
    expect(mockAggregate).not.toHaveBeenCalled();
  });

  it("fails a revoked grant on the first response and stays failed", async () => {
    mockShareAggregate.mockRejectedValue({ details: { code: "SHARE_CODE_REVOKED" }, message: "لغو شده" });
    const { result } = renderHook(
      () => useProgressShareDashboard({ code: "123456", tab: "medications" }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockShareAggregate).toHaveBeenCalledTimes(1);
  });
});

describe("selection state", () => {
  it("keeps the picked person and tab across navigation", () => {
    const { unmount } = renderHook(() => useProgressStore.getState(), { wrapper });
    act(() => {
      useProgressStore.getState().setPatient(PERSONS[1].patient_id);
      useProgressStore.getState().setTab("measurements");
    });
    unmount();
    expect(useProgressStore.getState().patientId).toBe(PERSONS[1].patient_id);
    expect(useProgressStore.getState().tab).toBe("measurements");
  });

  it("follows the server layout until the user overrides the mode", () => {
    expect(useProgressStore.getState().mode).toBeNull();
    act(() => useProgressStore.getState().setMode("charts"));
    expect(useProgressStore.getState().mode).toBe("charts");
    act(() => useProgressStore.getState().resetMode());
    expect(useProgressStore.getState().mode).toBeNull();
  });

  it("never leaves a redeemed code in the store", () => {
    act(() => useProgressStore.getState().setShareCode("480213"));
    expect(useProgressStore.getState().shareCode).toBe("480213");
    act(() => useProgressStore.getState().setShareCode(null));
    expect(useProgressStore.getState().shareCode).toBeNull();
  });
});
