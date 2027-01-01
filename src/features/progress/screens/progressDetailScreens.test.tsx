/**
 * FEAT-002 R-06 — detail pages list EVERY recorded date, newest first.
 *
 * Medication: the adherence timeline is paged until exhausted (previously
 * only the first 100 rows). Measurement/Activity: the screens used to query
 * a permanent empty list; they now read the same server aggregate the
 * dashboard cards come from, filtered to the opened item.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react-native";

import { MedicationProgressDetailScreen } from "./MedicationProgressDetailScreen";
import { MeasurementProgressDetailScreen } from "./MeasurementProgressDetailScreen";
import { ActivityProgressDetailScreen } from "./ActivityProgressDetailScreen";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

const mockParams = { current: {} as Record<string, unknown> };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams.current }),
}));

const mockTimeline = jest.fn();
jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    getMedicationAdherenceTimeline: (
      id: string,
      params?: { limit?: number; page?: number },
    ) => mockTimeline(id, params),
  },
}));

const mockAggregate = jest.fn();
jest.mock("@/src/lib/api/endpoints/progress", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/progress");
  return {
    ...actual,
    progressApi: {
      ...actual.progressApi,
      aggregate: (query: unknown) => mockAggregate(query),
    },
  };
});

function renderDetail(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

function detailIdsInRenderOrder(): string[] {
  return screen
    .getAllByTestId(/progress-detail-/)
    .map((node) => String(node.props.testID));
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("MedicationProgressDetailScreen (R-06)", () => {
  const item = (id: string, at: string) => ({
    adherence_id: id,
    patient_medication_id: "pm-1",
    expected_at: at,
    taken_at: at,
    recorded_at: at,
    status: "TAKEN",
    dose_amount: "2",
    dose_taken: 2,
    note: null,
    appearance_icon: null,
    appearance_color: null,
    created_at: at,
  });

  it("pages through the whole timeline and lists dates newest first", async () => {
    mockParams.current = {
      patientMedicationId: "pm-1",
      medicationName: "متفورمین",
      dosageForm: "قرص",
      appearanceIcon: null,
      appearanceColor: null,
    };
    mockTimeline
      .mockResolvedValueOnce({
        items: [item("old-1", "2026-03-02T08:00:00.000Z")],
        meta: { page: 1, limit: 100, total: 3, total_pages: 2, has_next_page: true },
      })
      .mockResolvedValueOnce({
        items: [
          item("new-1", "2026-05-10T08:00:00.000Z"),
          item("mid-1", "2026-04-15T08:00:00.000Z"),
        ],
        meta: { page: 2, limit: 100, total: 3, total_pages: 2, has_next_page: false },
      });

    renderDetail(<MedicationProgressDetailScreen />);

    await waitFor(() =>
      expect(detailIdsInRenderOrder()).toEqual([
        "progress-detail-new-1",
        "progress-detail-mid-1",
        "progress-detail-old-1",
      ]),
    );
    // Both pages were fetched — the second page exists only on page 2.
    expect(mockTimeline).toHaveBeenCalledTimes(2);
    expect(mockTimeline).toHaveBeenLastCalledWith("pm-1", {
      limit: 100,
      page: 2,
    });
  });

  it("shows the clear empty state when nothing was ever taken", async () => {
    mockParams.current = {
      patientMedicationId: "pm-1",
      medicationName: "متفورمین",
      dosageForm: "قرص",
      appearanceIcon: null,
      appearanceColor: null,
    };
    mockTimeline.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 100, total: 0, total_pages: 0, has_next_page: false },
    });

    renderDetail(<MedicationProgressDetailScreen />);

    await waitFor(() =>
      expect(
        screen.getByText("هنوز مصرفی برای این دارو ثبت نشده است"),
      ).toBeTruthy(),
    );
  });
});

describe("MeasurementProgressDetailScreen (R-06)", () => {
  beforeEach(() => {
    mockParams.current = {
      patientId: "patient-1",
      measurementId: "ev-2",
      title: "فشار خون",
      unitCode: "mmHg",
    };
  });

  const event = (id: string, at: string, dayKey: string) => ({
    id,
    tab: "measurements",
    kind: "measurement_blood_pressure",
    title: "فشار خون",
    at,
    day_key: dayKey,
    time: "09:00",
    recorded_time: "09:00",
    primary_value: "۱۲۰/۸۰",
    status: { code: "taken", label: "ثبت شد", tone: "positive" },
    fields: [{ label: "سیستولیک", value: "۱۲۰" }],
  });

  it("lists every recorded date for the metric, newest first", async () => {
    mockAggregate.mockResolvedValue({
      tabs: {
        measurements: {
          event_count: 3,
          charts: [],
          days: [
            {
              day_key: "2026-04-01",
              event_count: 1,
              events: [event("m-old", "2026-04-01T09:00:00.000Z", "2026-04-01")],
            },
            {
              day_key: "2026-05-10",
              event_count: 2,
              events: [
                event("m-new", "2026-05-10T09:00:00.000Z", "2026-05-10"),
                {
                  ...event("m-other", "2026-05-10T10:00:00.000Z", "2026-05-10"),
                  title: "قند خون",
                },
              ],
            },
          ],
        },
      },
    });

    renderDetail(<MeasurementProgressDetailScreen />);

    await waitFor(() =>
      expect(detailIdsInRenderOrder()).toEqual([
        "progress-detail-m-new",
        "progress-detail-m-old",
      ]),
    );
    expect(mockAggregate).toHaveBeenCalledWith(
      expect.objectContaining({ tab: "measurements", patient_id: "patient-1" }),
    );
  });

  it("shows the empty state when the metric has no records", async () => {
    mockAggregate.mockResolvedValue({
      tabs: { measurements: { event_count: 0, charts: [], days: [] } },
    });

    renderDetail(<MeasurementProgressDetailScreen />);

    await waitFor(() =>
      expect(
        screen.getByText("هنوز اندازه‌گیری برای این شاخص ثبت نشده است"),
      ).toBeTruthy(),
    );
  });
});

describe("ActivityProgressDetailScreen (R-06)", () => {
  beforeEach(() => {
    mockParams.current = {
      patientId: "patient-1",
      activityId: "ev-9",
      title: "پیاده‌روی",
    };
  });

  it("lists every recorded date for the activity, newest first", async () => {
    const event = (id: string, at: string, dayKey: string) => ({
      id,
      tab: "activities",
      kind: "activity_log",
      title: "پیاده‌روی",
      at,
      day_key: dayKey,
      time: "17:30",
      recorded_time: "17:30",
      primary_value: "۳۰ دقیقه",
      status: { code: "taken", label: "انجام شد", tone: "positive" },
      fields: [],
    });
    mockAggregate.mockResolvedValue({
      tabs: {
        activities: {
          event_count: 2,
          charts: [],
          days: [
            {
              day_key: "2026-03-03",
              event_count: 1,
              events: [event("a-old", "2026-03-03T17:30:00.000Z", "2026-03-03")],
            },
            {
              day_key: "2026-05-09",
              event_count: 1,
              events: [event("a-new", "2026-05-09T17:30:00.000Z", "2026-05-09")],
            },
          ],
        },
      },
    });

    renderDetail(<ActivityProgressDetailScreen />);

    await waitFor(() =>
      expect(detailIdsInRenderOrder()).toEqual([
        "progress-detail-a-new",
        "progress-detail-a-old",
      ]),
    );
  });

  it("shows the empty state when the activity has no records", async () => {
    mockAggregate.mockResolvedValue({
      tabs: { activities: { event_count: 0, charts: [], days: [] } },
    });

    renderDetail(<ActivityProgressDetailScreen />);

    await waitFor(() =>
      expect(
        screen.getByText("هنوز فعالیتی برای این بخش ثبت نشده است"),
      ).toBeTruthy(),
    );
  });
});
