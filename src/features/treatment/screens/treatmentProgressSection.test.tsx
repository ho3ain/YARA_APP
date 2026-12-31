/**
 * «وضعیت درمان» on the Treatment hub.
 *
 * The summary card moved here from the account page: the plan and its state now
 * live on the same screen, so a reader sees the numbers next to the thing that
 * produces them — and the account page stops repeating an analysis it does not
 * own. This file holds the behaviour that move must not lose:
 *
 *   • every number is the Progress read model's own (no gauge is computed here),
 *   • an empty window is not an error and a failure is not an empty window,
 *   • nothing is requested that the dashboard's cache already holds,
 *   • a card that fails degrades only itself; the plan below stays usable.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  aggregateResponse,
  PERSONS,
  SELF,
} from "@/src/features/progress/testing/progressFixtures";
import { progressKeys } from "@/src/features/progress/hooks/useProgress";
import { useProgressStore } from "@/src/features/progress/state/progressStore";
import { Routes } from "@/src/navigation";

import { TreatmentHomeScreen } from "./TreatmentScreen";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), getState: () => ({ index: 0 }) };
/** `navigationRef.navigate` — everything outside the treatment stack. */
const mockRefNavigate = jest.fn();
const mockPersons = jest.fn();
const mockAggregate = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
    getCurrentRoute: () => undefined,
    reset: () => {},
    addListener: () => () => {},
  }),
  useNavigation: () => mockNav,
}));

jest.mock("@/src/lib/api/endpoints/progress", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/progress");
  return {
    ...actual,
    progressApi: {
      persons: () => mockPersons(),
      aggregate: (query: unknown) => mockAggregate(query),
      months: jest.fn(),
      viewConfig: jest.fn(),
      updateViewConfig: jest.fn(),
      patchSection: jest.fn(),
      exportPdf: jest.fn(),
      createShareCode: jest.fn(),
      listShareCodes: jest.fn(),
      revokeShareCode: jest.fn(),
      redeemShareCode: jest.fn(),
    },
    progressShareViewApi: { granted: jest.fn(), aggregate: jest.fn() },
  };
});

// The sheet is a modal with a Reanimated entrance; this file is about the plan
// list and the summary above it.
jest.mock("@/src/components/ui/Sheet", () => {
  const { View } = jest.requireActual("react-native") as typeof import("react-native");
  return {
    Sheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
      visible ? <View testID="add-sheet">{children}</View> : null,
  };
});

const mockHydrate = jest.fn(async () => undefined);
jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => ({
  useLocalMedicationReminderStore: (selector: (state: any) => unknown) =>
    selector({ records: [], hydrate: mockHydrate }),
  selectLocalMedicationReminders: () => [],
}));
jest.mock("@/src/features/reminder/local/localMedicationOccurrenceView", () => ({
  nextLocalOccurrence: () => null,
}));
jest.mock("@/src/features/reminder/local/localMedicationReminderLabels", () => ({
  localScheduleSummary: () => "روزی یک بار",
  localSyncStateLabel: () => "در انتظار همگام‌سازی",
}));

jest.mock("../hooks/useMedications", () => ({
  usePatientMedications: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
    hasPatientContext: true,
  }),
  useMedicationPlans: () => ({ data: [] }),
  useMedicationInventories: () => [],
}));

function signInAsPatient() {
  useAuthStore.setState({
    status: "authenticated",
    user: { user_id: "u-1", email: "sara@example.com", role: "patient" },
  });
  useAccountStore.getState().clearAccount();
  useAccountStore.setState({
    accountInfo: { userId: "u-1", email: "sara@example.com", role: "patient" },
    selfPatient: {
      patient_id: "p-1",
      user_id: "u-1",
      first_name: "سارا",
      last_name: "محمدی",
      nickname: "سارا",
      date_of_birth: "1990-05-20",
      gender: "female",
      timezone: "Asia/Tehran",
      preferred_language: "fa",
      created_at: "2026-01-01T00:00:00.000Z",
    },
    activePerson: {
      id: "p-1",
      type: "self",
      displayName: "سارا محمدی",
      relationship: "self",
      permissions: [],
    },
  });
}

function renderHub(queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
}), expand = true) {
  const tree = render(
    <QueryClientProvider client={queryClient}>
      <TreatmentHomeScreen />
    </QueryClientProvider>,
  );
  if (expand) fireEvent.press(screen.getByTestId("treatment-progress-summary-toggle"));
  return { queryClient, ...tree };
}

async function renderReady(
  response = aggregateResponse(),
  anchor = "مشاهده وضعیت کامل درمان",
) {
  mockAggregate.mockResolvedValue(response);
  const tree = renderHub();
  await waitFor(() => expect(screen.getByText(anchor)).toBeTruthy());
  return tree;
}

function httpError(status: number, message = "خطای سرور") {
  return Object.assign(new Error(message), { status });
}

beforeEach(() => {
  jest.clearAllMocks();
  signInAsPatient();
  mockPersons.mockResolvedValue(PERSONS);
  useProgressStore.setState({ patientId: null, tab: "medications", mode: null, shareCode: null });
});

describe("the treatment summary", () => {
  it("places the banner after all plan sections and keeps details collapsed until the summary toggle is tapped", async () => {
    mockAggregate.mockResolvedValue(aggregateResponse());
    const tree = renderHub(undefined, false);
    const ids: string[] = [];
    const visit = (node: any) => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (node && typeof node === "object") { if (node.props?.testID) ids.push(node.props.testID); visit(node.children); }
    };
    visit(tree.toJSON());
    expect(ids.indexOf("treatment-progress-banner")).toBeGreaterThan(ids.indexOf("treatment-section-mood"));
    expect(screen.queryByText("مشاهده وضعیت کامل درمان")).toBeNull();
    fireEvent.press(screen.getByTestId("treatment-progress-summary-toggle"));
    await waitFor(() => expect(screen.getByText("مشاهده وضعیت کامل درمان")).toBeTruthy());
    expect(mockRefNavigate).not.toHaveBeenCalled();
  });

  it("opens Progress from the banner details action without expanding the summary", () => {
    mockAggregate.mockResolvedValue(aggregateResponse());
    renderHub(undefined, false);

    fireEvent.press(screen.getByLabelText("نمایش جزئیات وضعیت درمان"));

    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Progress, {
      screen: Routes.Progress.Home,
    });
    expect(screen.queryByText("مشاهده وضعیت کامل درمان")).toBeNull();
  });

  it("draws the published adherence card with the app's own gauge, not a copy", async () => {
    await renderReady();

    // The ring's centre text is `GaugeRenderer`'s own render of `summary.value` —
    // the screen never formats a percentage of its own.
    expect(screen.getByText("۶۷٪")).toBeTruthy();
    expect(screen.getByText("مصرف‌شده")).toBeTruthy();
    expect(screen.getByText("رویداد")).toBeTruthy();
    expect(screen.getByText(/^ثبت‌های /)).toBeTruthy();
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.getByText("مصرف شد")).toBeTruthy();
    expect(screen.getByText(/آخرین ورودی · .* · ۰۹:۰۰/)).toBeTruthy();
    expect(screen.getAllByText("وضعیت درمان").length).toBeGreaterThan(0);
    // The window is stated, not guessed: the range the aggregate answered for.
    expect(screen.getByText("۳۰ روز اخیر")).toBeTruthy();
  });

  it("is available after the plan it summarises", async () => {
    await renderReady();

    // Both are on this page now — that is the whole point of the move.
    expect(screen.getByText("داروها")).toBeTruthy();
    expect(screen.getByText("علائم و حال‌وروحی")).toBeTruthy();
  });

  it("opens the real Progress flow, over the whole shell", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("مشاهده وضعیت کامل درمان"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Progress, {
      screen: Routes.Progress.Home,
    });
  });

  it("falls back to the summary number when the percentage cannot be drawn", async () => {
    // Same payload, but the adherence card loses its value: `resolveChartRenderer`
    // decides no ring can be drawn, and the card must degrade to text rather than
    // print a 0٪ ring. Every other published card is left alone.
    const base = aggregateResponse();
    const medications = base.tabs.medications!;
    const noGauge = aggregateResponse({
      tabs: {
        ...base.tabs,
        medications: {
          ...medications,
          charts: medications.charts.map((chart) =>
            chart.type === "progress"
              ? { ...chart, summary: { ...chart.summary, value: null }, empty: true }
              : chart,
          ),
        },
      },
    });
    await renderReady(noGauge);

    expect(screen.queryByText("۰٪")).toBeNull();
    expect(screen.queryByText("۰ ٪")).toBeNull();
    expect(screen.getByText("رویداد")).toBeTruthy();
  });

  it("keeps a skeleton in place while the first read is in flight", async () => {
    mockAggregate.mockReturnValue(new Promise<never>(() => {}));
    renderHub();

    await waitFor(() =>
      expect(screen.getByLabelText("در حال بارگذاری وضعیت درمان")).toBeTruthy(),
    );
    // No zeroes, no placeholders: nothing pretends to be a measurement.
    expect(screen.queryByText("۰٪")).toBeNull();
    expect(screen.queryByText(/٪/)).toBeNull();
  });

  it("degrades only itself when the read fails, and retries through the cache", async () => {
    mockAggregate.mockRejectedValue(httpError(500, "مشکلی پیش آمد."));
    renderHub();

    await waitFor(() => expect(screen.getByText("تلاش دوباره")).toBeTruthy());
    // The plan below the card is untouched by a failed analysis read.
    expect(screen.getByText("داروها")).toBeTruthy();
    expect(screen.getByText("برنامه درمان")).toBeTruthy();

    const callsBefore = mockAggregate.mock.calls.length;
    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => expect(mockAggregate.mock.calls.length).toBe(callsBefore + 1));
  });

  it("sends the first record to Today when there is nothing to summarize", async () => {
    const empty = aggregateResponse({
      tabs: {
        medications: { event_count: 0, days: [], charts: [] },
        measurements: { event_count: 0, days: [], charts: [] },
        activities: { event_count: 0, days: [], charts: [] },
        symptoms: { event_count: 0, days: [], charts: [] },
      },
      months: [],
    });
    await renderReady(empty, "هنوز داده‌ای برای نمایش نیست");

    fireEvent.press(screen.getByText("ثبت در امروز"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Tabs.Today, {
      screen: Routes.Today.Home,
    });
    // An empty window is not an error: no retry control, no percentage.
    expect(screen.queryByText("تلاش دوباره")).toBeNull();
    expect(screen.queryByText(/٪/)).toBeNull();
  });

  it("names the reason instead of the retry, when there is no subject to read", async () => {
    mockAggregate.mockRejectedValue(httpError(404, "No accessible patient profile"));
    renderHub();

    await waitFor(() =>
      expect(
        screen.getByText("برای دیدن وضعیت درمان، اول پروفایل سلامت را کامل کنید."),
      ).toBeTruthy(),
    );
    // A 404 is not an outage, so the card does not offer to retry it.
    expect(screen.queryByText("تلاش دوباره")).toBeNull();
  });

  it("does not duplicate a persons no-subject 404 with an aggregate request", async () => {
    mockPersons.mockRejectedValue(httpError(404, "No health subject profile"));
    mockAggregate.mockResolvedValue(aggregateResponse());
    renderHub();

    await waitFor(() =>
      expect(
        screen.getByText("برای دیدن وضعیت درمان، اول پروفایل سلامت را کامل کنید."),
      ).toBeTruthy(),
    );
    expect(mockAggregate).not.toHaveBeenCalled();
  });

  it("reads the dashboard's cache instead of firing a second request", async () => {
    // The card hangs off `useProgressLayout` — the key the dashboard and Customize
    // already use. Seed it the way a visit to Progress would, and the screen must
    // render from cache with zero requests of its own.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
    });
    queryClient.setQueryData(
      [...progressKeys.all, "layout", SELF.patient_id],
      aggregateResponse(),
    );
    queryClient.setQueryData(progressKeys.persons(), PERSONS);

    renderHub(queryClient);
    await waitFor(() => expect(screen.getByText("۶۷٪")).toBeTruthy());

    expect(mockAggregate).not.toHaveBeenCalled();
    expect(mockPersons).not.toHaveBeenCalled();
  });
});
