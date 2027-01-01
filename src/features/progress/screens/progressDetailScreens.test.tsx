/**
 * FEAT-002 R-06 — detail pages list EVERY recorded date, newest first.
 *
 * All three details now read the same server aggregate the dashboard
 * cards come from, filtered to the opened item. (Medication previously
 * read a different timeline whose rows could miss a consumption the
 * report shows — e.g. دیکلوفناک taken on ۱۱ دی — so the pages disagreed.)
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
  beforeEach(() => {
    mockParams.current = {
      patientId: "patient-1",
      patientMedicationId: "pm-1",
      medicationName: "دیکلوفناک",
      dosageForm: "قرص",
      appearanceIcon: null,
      appearanceColor: null,
    };
  });

  const medEvent = (
    id: string,
    at: string,
    dayKey: string,
    pmId: string,
    title = "دیکلوفناک",
  ) => ({
    id,
    tab: "medications",
    kind: "medication_dose",
    title,
    at,
    day_key: dayKey,
    time: "08:00",
    recorded_time: "08:00",
    recorded_at: at,
    patient_medication_id: pmId,
    primary_value: "۱ قرص",
    status: { code: "taken", label: "مصرف شد", tone: "positive" },
    fields: [],
    note: null,
    appearance_icon: null,
    appearance_color: null,
    dosage_form: "قرص",
  });

  it("shows every consumption the report shows, newest first (۱۱ دی regression)", async () => {
    mockAggregate.mockResolvedValue({
      tabs: {
        medications: {
          event_count: 3,
          charts: [],
          days: [
            {
              day_key: "2026-01-01", // ۱۱ دی ۱۴۰۴
              event_count: 1,
              events: [
                medEvent("dic-11dey", "2026-01-01T08:00:00.000Z", "2026-01-01", "pm-1"),
              ],
            },
            {
              day_key: "2026-03-02",
              event_count: 2,
              events: [
                medEvent("dic-new", "2026-03-02T08:00:00.000Z", "2026-03-02", "pm-1"),
                medEvent("other-med", "2026-03-02T09:00:00.000Z", "2026-03-02", "pm-2", "متفورمین"),
              ],
            },
          ],
        },
      },
    });

    renderDetail(<MedicationProgressDetailScreen />);

    await waitFor(() =>
      expect(detailIdsInRenderOrder()).toEqual([
        "progress-detail-dic-new",
        "progress-detail-dic-11dey",
      ]),
    );
    expect(mockAggregate).toHaveBeenCalledWith(
      expect.objectContaining({ tab: "medications", patient_id: "patient-1" }),
    );
  });

  it("shows the clear empty state when nothing was ever taken", async () => {
    mockAggregate.mockResolvedValue({
      tabs: { medications: { event_count: 0, charts: [], days: [] } },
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
