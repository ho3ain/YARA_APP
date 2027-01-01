/**
 * The Progress dashboard screen, end to end.
 *
 * Everything below the screen is real — hooks, query cache, the store, the
 * formatting utilities and the chart model; only the transport (the endpoint
 * module) is stubbed, and the request shapes themselves are pinned by
 * `progress.contract.test.ts`. This is the file that answers "does the UI show
 * exactly what the server said, in the shape the spec requires".
 */

import React from "react";
import { StyleSheet } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { Routes } from "@/src/navigation";
import {
  aggregateResponse,
  MEDICATION_DAY,
  MONTHS,
  PERSONS,
  SELF,
  MOTHER,
  VIEW_SNAPSHOT,
} from "../testing/progressFixtures";
import { useProgressStore } from "../state/progressStore";
import { useLocalCareRecipientsStore } from "@/src/features/treatment/state/localCareRecipientsStore";
import { ProgressScreen } from "./ProgressScreen";

// The treatment/progress cards read the account's display units from the
// settings store, whose persistence binding is a native module.
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

const mockPersons = jest.fn();
const mockAggregate = jest.fn();
const mockMonths = jest.fn();
const mockViewConfig = jest.fn();
const mockUpdateViewConfig = jest.fn();
const mockPatchSection = jest.fn();
const mockToastShow = jest.fn();
const mockNavigate = jest.fn();
const mockSetOptions = jest.fn();
const mockParentGoBack = jest.fn();
// The index of Progress inside its parent navigator: `> 0` means the flow was
// pushed over something (the Profile hub), so the dashboard owes a way out.
const mockParentIndex = { current: 0 };
const mockIsConnected = { current: true };
const mockPatientMedications = { current: [] as {
  patient_medication_id: string;
  custom_name: string | null;
  medication: { name: string; dosage_form: string | null } | null;
  appearance_icon: string | null;
  appearance_color: string | null;
}[] };

jest.mock("@/src/features/treatment/hooks/useMedications", () => ({
  usePatientMedications: () => ({ data: mockPatientMedications.current, isLoading: false }),
}));

let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  // §23/A — ProgressListView wires `useScrollToTop` (package-root import → this
  // mock). Stub it as a no-op: the real hook subscribes to tab-press via an
  // internal context no test mounts; native behavior is the library's to test.
  useScrollToTop: () => {},
  // `src/navigation/index.ts` builds a container ref at import time.
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: () => {},
    getCurrentRoute: () => undefined,
    getCurrentOptions: () => undefined,
    reset: () => {},
    setParams: () => {},
    addListener: () => () => {},
  }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockNavigate(...args),
    setOptions: (...args: unknown[]) => mockSetOptions(...args),
    goBack: jest.fn(),
    getParent: () => ({
      setOptions: (...args: unknown[]) => mockSetOptions(...args),
      getState: () => ({ index: mockParentIndex.current }),
      goBack: () => mockParentGoBack(),
    }),
  }),
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: (...args: unknown[]) => mockToastShow(...args) },
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: mockIsConnected.current, isInternetReachable: true }),
}));

jest.mock("@/src/lib/api/endpoints/progress", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/progress");
  return {
    ...actual,
    progressApi: {
      persons: () => mockPersons(),
      aggregate: (query: unknown) => mockAggregate(query),
      months: (patientId?: string) => mockMonths(patientId),
      viewConfig: (patientId?: string) => mockViewConfig(patientId),
      updateViewConfig: (payload: unknown) => mockUpdateViewConfig(payload),
      patchSection: (sectionId: string, payload: unknown) => mockPatchSection(sectionId, payload),
      exportPdf: jest.fn(),
      createShareCode: jest.fn(),
      listShareCodes: jest.fn(),
      revokeShareCode: jest.fn(),
      redeemShareCode: jest.fn(),
    },
    progressShareViewApi: { granted: jest.fn(), aggregate: jest.fn() },
  };
});

function renderScreen(queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } },
})) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ProgressScreen />
      </QueryClientProvider>,
    ),
  };
}

async function renderLoaded(
  response = aggregateResponse(),
  options: { theme?: typeof lightTheme; until?: RegExp } = {},
) {
  mockAggregate.mockResolvedValue(response);
  if (options.theme) mockTheme = options.theme;
  const tree = renderScreen();
  // The person list resolves first, then the dashboard; the tabs are inert
  // until the subject (and with it `permitted_tabs`) is known, so a test that
  // taps anything must wait for both, exactly like a user does.
  await waitFor(() =>
    expect(screen.getByLabelText("انتخاب پرونده سلامت: سارا محمدی (من)")).toBeTruthy(),
  );
  // The aggregate intentionally starts only after Persons has resolved a
  // subject. Wait for that second read to render as well; otherwise tests
  // can observe the legitimate skeleton/intermediate tab state by timing.
  await waitFor(() => expect(mockAggregate).toHaveBeenCalled());
  await waitFor(() =>
    expect(screen.queryByLabelText("در حال بارگذاری")).toBeNull(),
  );
  if (options.until) {
    await waitFor(() => expect(screen.getByText(options.until as never)).toBeTruthy());
  }
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockTheme = lightTheme;
  mockIsConnected.current = true;
  mockPatientMedications.current = [];
  useProgressStore.setState({ patientId: null, filters: ["medications"], tab: "medications", mode: null, shareCode: null });
  mockPersons.mockResolvedValue(PERSONS);
  mockMonths.mockResolvedValue({
    subject: { patient_id: SELF.patient_id, display_name: SELF.display_name, timezone: "Asia/Tehran" },
    months: MONTHS,
  });
  mockViewConfig.mockResolvedValue(VIEW_SNAPSHOT);
  mockUpdateViewConfig.mockResolvedValue(VIEW_SNAPSHOT);
  mockPatchSection.mockResolvedValue(VIEW_SNAPSHOT);
});

describe("header, tabs and chrome", () => {
  it("shows the dashboard title, the two export doors and one filter button", async () => {
    await renderLoaded();
    expect(screen.getByText("© YARA · گزارش درمان")).toBeTruthy();
    expect(screen.getByLabelText("اشتراک‌گذاری گزارش")).toBeTruthy();
    const funnel = screen.getByLabelText("فیلتر گزارش");
    expect(funnel).toBeTruthy();
    // R-02: icon-only — the word «فیلتر» is not rendered as visible text.
    expect(screen.queryByText("فیلتر")).toBeNull();
    // The funnel is an inline toolbar pill next to the mode switch — it must
    // never float over the content again.
    expect(StyleSheet.flatten(funnel.props.style)).not.toHaveProperty("position", "absolute");
    // The four old category tabs are gone; only the two mode tabs remain.
    const roles = screen.UNSAFE_queryAllByProps({ accessibilityRole: "tab" });
    const labels = new Set(
      roles.map((node) => node.props.accessibilityLabel as string),
    );
    expect(labels.has("نمودار و روندها")).toBe(true);
    expect(labels.has("فهرست ثبت‌ها")).toBe(true);
    expect(labels.size).toBe(2);
  });

  it("offers no way out when the dashboard is a root of the app", async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByText("© YARA · گزارش درمان")).toBeTruthy());
    expect(screen.queryByLabelText("بازگشت")).toBeNull();
  });

  it("gives the flow a way back when it was opened from another screen", async () => {
    // Pushed from the Profile hub → the root stack has something to pop.
    mockParentIndex.current = 1;
    try {
      renderScreen();
      await waitFor(() => expect(screen.getByText("© YARA · گزارش درمان")).toBeTruthy());
      fireEvent.press(screen.getByLabelText("بازگشت"));
      expect(mockParentGoBack).toHaveBeenCalledTimes(1);
    } finally {
      mockParentIndex.current = 0;
    }
  });

  it("opens the funnel sheet with a centered title, no close button, no subtitle, no borders or counts, and supports multi-select", async () => {
    useProgressStore.setState({ filters: ["all"], tab: "all" });
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("فیلتر گزارش"));
    expect(screen.getByText("فیلتر گزارش")).toBeTruthy();
    expect(screen.queryByTestId("sheet-close")).toBeNull();
    expect(screen.queryByText("دسته‌ای از ثبت‌ها را برای نمایش انتخاب کنید.")).toBeNull();
    for (const label of ["همه ثبت‌ها", "مصرف دارو", "اندازه‌گیری", "فعالیت و ورزش", "علائم و حال"]) {
      const option = screen.getByLabelText(label);
      expect(option).toBeTruthy();
      expect(StyleSheet.flatten(option.props.style)).not.toHaveProperty("borderWidth");
      expect(screen.queryByText(/^\d+$/)).toBeNull();
    }
    fireEvent.press(screen.getByLabelText("مصرف دارو"));
    fireEvent.press(screen.getByLabelText("اندازه‌گیری"));
    // The sheet stays open for further selections.
    expect(screen.getByText("فیلتر گزارش")).toBeTruthy();
    expect(useProgressStore.getState().filters).toEqual(["medications", "measurements"]);
    expect(screen.getByLabelText("مصرف دارو").props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(screen.getByLabelText("اندازه‌گیری").props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    await waitFor(() =>
      expect(mockAggregate).toHaveBeenCalledWith(expect.not.objectContaining({ tab: expect.anything() })),
    );
    fireEvent.press(screen.getByLabelText("همه ثبت‌ها"));
    expect(useProgressStore.getState().filters).toEqual(["all"]);
  });

  it("keeps a category the actor may not read visible but disabled in the filter sheet", async () => {
    await renderLoaded(
      aggregateResponse({
        subject: {
          ...aggregateResponse().subject,
          permitted_tabs: ["medications", "measurements"],
        },
      }),
    );
    fireEvent.press(screen.getByLabelText("فیلتر گزارش"));
    expect(screen.getByLabelText("علائم و حال").props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    fireEvent.press(screen.getByLabelText("علائم و حال"));
    expect(useProgressStore.getState().filters).toEqual(["medications"]);
  });

  it("never prints an ISO instant or a UTC-shifted day as user-facing copy", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    const texts: string[] = [];
    const visit = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const n = node as { children?: unknown[]; props?: { children?: unknown } };
      if (typeof n.props?.children === "string") texts.push(n.props.children);
      for (const child of n.children ?? []) visit(child);
    };
    visit(screen.toJSON());
    const visible = texts.join(" ");
    // `range.from` used to arrive as an ISO instant: a Tehran midnight then read
    // as the previous UTC day. No raw UTC instant may ever surface on screen.
    expect(visible).not.toMatch(/2026-\d{2}-\d{2}T\d{2}:\d{2}/);
    expect(screen.queryByText(/منطقهٔ زمانی/)).toBeNull();
  });

  it("floats the person selector with avatar and name above the content", async () => {
    await renderLoaded();
    const chip = screen.getByLabelText("انتخاب پرونده سلامت: سارا محمدی (من)");
    expect(chip).toBeTruthy();
    expect(screen.getAllByText("سارا محمدی (من)").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("اشتراک‌گذاری گزارش")).toBeTruthy();
  });

  it("opens the server-driven person picker and re-reads for the chosen subject", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("انتخاب پرونده سلامت: سارا محمدی (من)"));
    expect(screen.getByText("انتخاب فرد")).toBeTruthy();
    expect(screen.getByText("مریم رضایی")).toBeTruthy();
    expect(screen.getByText("زیرپوشش")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("انتخاب مریم رضایی"));
    await waitFor(() =>
      expect(mockAggregate).toHaveBeenLastCalledWith({
        patient_id: MOTHER.patient_id,
        tab: "medications",
      }),
    );
    expect(useProgressStore.getState().patientId).toBe(MOTHER.patient_id);
  });

  it("follows the appearance of the app (light and dark) without changing any number", async () => {
    const light = await renderLoaded();
    expect(screen.getByText("© YARA · گزارش درمان").props.style).toBeDefined();
    light.unmount();

    await renderLoaded(aggregateResponse(), { theme: darkTheme });
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.queryByText(/رویداد در/)).toBeNull();
  });
});

describe("list mode", () => {
  it("groups records under a Jalali day heading with the real count", async () => {
    await renderLoaded(aggregateResponse(), { until: /یکشنبه/ });
    expect(screen.getByText("یکشنبه ۲۰/۲/۱۴۰۵")).toBeTruthy();
    expect(screen.getByLabelText("یکشنبه ۲۰ اردیبهشت ۱۴۰۵")).toBeTruthy();
    expect(screen.queryByText(/رویداد در/)).toBeNull();
  });

  it("renders each record in one RTL row with icon, title, Persian dose and time only", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.queryByText("ساعت مقرر")).toBeNull();
    expect(screen.queryByText("ساعت ثبت")).toBeNull();
    expect(screen.getByText("۰۹:۰۰")).toBeTruthy();
    expect(screen.getAllByText("۱ قرص").length).toBeGreaterThan(0);
  });

  it("shows a check/cross status badge instead of a status label", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    const badge = screen.getByLabelText("وضعیت: مصرف شد");
    const flat = StyleSheet.flatten(badge.props.style) as { backgroundColor?: string };
    expect(typeof flat.backgroundColor).toBe("string");
    expect(screen.queryByText("مصرف شد")).toBeNull();
    expect(screen.getByLabelText("وضعیت: فراموش شد")).toBeTruthy();
  });

  it("announces a clipped day instead of pretending it was empty", async () => {
    await renderLoaded(
      aggregateResponse({
        tabs: {
          medications: {
            event_count: 5,
            days: [{ ...MEDICATION_DAY, event_count: 5 }],
            charts: [],
          },
        },
      }),
    );
    expect(screen.getByText("۲ مورد دیگر در همین روز ثبت شده است")).toBeTruthy();
  });

  it("says so plainly when the tab has no records in this window", async () => {
    await renderLoaded(
      aggregateResponse({
        tabs: { medications: { event_count: 0, days: [], charts: [] } },
      }),
    );
    expect(screen.getByText("در مصرف دارو ثبت جدیدی وجود ندارد")).toBeTruthy();
  });
});

describe("charts mode", () => {
  it("switches mode, persists it through view-config, and hides adherence analytics charts", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("نمودار و روندها"));
    await waitFor(() => expect(mockUpdateViewConfig).toHaveBeenCalled());
    expect(mockUpdateViewConfig).toHaveBeenCalledWith({
      view_mode: "charts",
      patient_id: SELF.patient_id,
    });
    expect(screen.queryByText("نمودارهای تحلیلی پایبندی به درمان")).toBeNull();
    expect(screen.queryByText("درصد مصرف داروها")).toBeNull();
    expect(screen.queryByText("وضعیت روزانهٔ داروها")).toBeNull();
    expect(screen.getByText("هنوز مصرف دارویی ثبت نشده است")).toBeTruthy();
  });

  it("rolls back the switch and tells the user when the write fails", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    mockUpdateViewConfig.mockRejectedValue({ message: "قطع ارتباط", isNetworkError: true });
    fireEvent.press(screen.getByLabelText("نمودار و روندها"));
    await waitFor(() => expect(mockToastShow).toHaveBeenCalled());
    expect(mockToastShow.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        type: "error",
        text1: "ذخیرهٔ نمایش انجام نشد",
        text2: "قطع ارتباط",
      }),
    );
    // The rollback restores what the server actually had saved, not "no choice".
    await waitFor(() => expect(useProgressStore.getState().mode).toBe("list"));
  });

  it("hides a clinical card from its three-dot menu and points at the restore path", async () => {
    useProgressStore.setState({ filters: ["measurements"], tab: "measurements", mode: "charts" });
    await renderLoaded(aggregateResponse({ view: { ...aggregateResponse().view, view_mode: "charts" } }));
    fireEvent.press(screen.getByLabelText("گزینه‌های کارت فشار خون"));
    expect(screen.getByText("پنهان کردن این کارت")).toBeTruthy();
    fireEvent.press(screen.getByText("پنهان کردن این کارت"));
    await waitFor(() => expect(mockPatchSection).toHaveBeenCalled());
    expect(mockPatchSection.mock.calls[0]).toEqual([
      "bp_trend",
      expect.objectContaining({ hidden: true, patient_id: SELF.patient_id }),
    ]);
    await waitFor(() => expect(mockToastShow).toHaveBeenCalled());
    expect(mockToastShow.mock.calls[0][0].text1).toBe("کارت پنهان شد");
  });

  it("lets the reader change a clinical card's window without touching the others", async () => {
    useProgressStore.setState({ filters: ["measurements"], tab: "measurements", mode: "charts" });
    await renderLoaded(aggregateResponse({ view: { ...aggregateResponse().view, view_mode: "charts" } }));
    fireEvent.press(screen.getByLabelText("گزینه‌های کارت فشار خون"));
    fireEvent.press(screen.getByText("۷ روز اخیر"));
    await waitFor(() => expect(mockPatchSection).toHaveBeenCalled());
    expect(mockPatchSection.mock.calls[0][0]).toBe("bp_trend");
    expect(mockPatchSection.mock.calls[0][1]).toEqual(
      expect.objectContaining({ range: "last_7_days", patient_id: SELF.patient_id }),
    );
  });

  it("mentions the hidden cards and routes to customize so hiding is never a dead end", async () => {
    await renderLoaded(
      aggregateResponse({
        view: {
          ...aggregateResponse().view,
          view_mode: "charts",
          sections: [],
          hidden_sections: ["medication_adherence_progress", "medication_daily_status"],
        },
        tabs: { medications: { event_count: 0, days: [], charts: [] } },
      }),
    );
    // With every card hidden, the dashboard still offers the customize door
    // so hiding is never a dead end.
    expect(screen.getByText("هنوز مصرف دارویی ثبت نشده است")).toBeTruthy();
    fireEvent.press(screen.getByTestId("progress-customize-button"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.Customize);
  });

  it("charts mode with «همه ثبت‌ها» shows one trend section per category with data and no box for empty ones", async () => {
    useProgressStore.setState({ filters: ["all"], tab: "all", mode: "charts" });
    mockPatientMedications.current = [
      {
        patient_medication_id: "pm-1",
        custom_name: "متفورمین",
        medication: { name: "متفورمین", dosage_form: "قرص" },
        appearance_icon: null,
        appearance_color: null,
      },
    ];
    const base = aggregateResponse();
    await renderLoaded(
      aggregateResponse({
        ...base,
        view: { ...base.view, view_mode: "charts", section_settings: {} },
        tabs: {
          ...base.tabs,
          medications: {
            event_count: 1,
            charts: [],
            days: [
              {
                day_key: "2026-05-10",
                event_count: 1,
                events: [
                  {
                    id: "rec-once",
                    tab: "medications",
                    kind: "medication_dose",
                    title: "متفورمین",
                    at: "2026-05-10T05:37:00.000Z",
                    day_key: "2026-05-10",
                    time: "09:07",
                    recorded_time: "09:07",
                    patient_medication_id: "pm-1",
                    primary_value: "2 قرص",
                    status: { code: "taken", label: "مصرف شد", tone: "positive" },
                    fields: [],
                  },
                ],
              },
            ],
          },
        },
      }),
      { until: /متفورمین/ },
    );

    // Sections for every category with recorded data, labelled once each.
    expect(screen.getByText("داروها")).toBeTruthy();
    expect(screen.getByText("اندازه‌گیری‌ها")).toBeTruthy();
    expect(screen.getByText("علائم و حال")).toBeTruthy();
    // Activities recorded nothing (its only backend chart is empty): no
    // section header, and no empty-state box either.
    expect(screen.queryByText("فعالیت‌ها")).toBeNull();
    expect(screen.queryByText("هنوز فعالیتی ثبت نشده است")).toBeNull();
  });

  it("shows the summary instead of an empty frame for a metric that has no chart", async () => {
    useProgressStore.setState({ filters: ["measurements"], tab: "measurements", mode: "charts" });
    await renderLoaded(
      aggregateResponse({
        view: { ...aggregateResponse().view, view_mode: "charts" },
        tabs: {
          ...aggregateResponse().tabs,
          measurements: {
            event_count: 1,
            days: [],
            charts: [
              {
                id: "no_series",
                section_id: "no_series",
                title: "مصرف شب",
                type: "bar",
                summary: { label: "بدون داده کافی", value: null },
                series: [],
                empty: false,
              },
            ],
          },
        },
      }),
    );
    // Not drawable → the card prints the summary block it was given, and draws
    // no SVG geometry at all (an empty frame would look like missing data).
    expect(screen.getAllByText("بدون داده کافی").length).toBeGreaterThan(0);
    expect(screen.queryByText("برای این شاخص نموداری مناسب نیست")).toBeNull();
    expect(screen.getAllByText("مصرف شب").length).toBeGreaterThan(0);
  });
});

describe("loading, error and offline", () => {
  it("keeps a skeleton in place while the first read is in flight", async () => {
    mockAggregate.mockReturnValue(new Promise(() => {}));
    mockPersons.mockReturnValue(new Promise(() => {}));
    renderScreen();
    await waitFor(() => expect(screen.getByLabelText("در حال بارگذاری")).toBeTruthy());
    expect(screen.queryByText("متفورمین ۵۰۰")).toBeNull();
  });

  it("explains that health data needs a connection when offline, and retries", async () => {
    mockIsConnected.current = false;
    mockAggregate.mockRejectedValue(Object.assign(new Error("offline"), { isNetworkError: true }));
    renderScreen();
    await waitFor(() => expect(screen.getByText(/به اتصال اینترنت نیاز است/)).toBeTruthy());
    expect(screen.getByText(/آخرین اطلاعات ذخیره‌شده نمایش داده می‌شود/)).toBeTruthy();

    mockAggregate.mockResolvedValue(aggregateResponse());
    mockIsConnected.current = true;
  mockPatientMedications.current = [];
    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy());
  });

  it("surfaces the server message when the failure is the backend's", async () => {
    mockAggregate.mockRejectedValue({
      message: "اجازهٔ خواندن این بخش را ندارید",
      details: { code: "PROGRESS_TAB_FORBIDDEN" },
    });
    renderScreen();
    await waitFor(() =>
      expect(screen.getByText("اجازهٔ خواندن این بخش را ندارید")).toBeTruthy(),
    );
  });

  it("tells the picker when the person list could not be read", async () => {
    mockAggregate.mockResolvedValue(aggregateResponse());
    mockPersons.mockRejectedValue(new Error("دریافت لیست افراد ناموفق بود."));
    renderScreen();
    fireEvent.press(await screen.findByLabelText("انتخاب پرونده سلامت: پروندهٔ سلامت"));
    // The picker keeps the list open with a retry, rather than falling back to
    // an empty "no one is available" lie.
    await waitFor(() => expect(screen.getByText("دریافت لیست افراد ناموفق بود.")).toBeTruthy());
    expect(screen.getByText("تلاش دوباره")).toBeTruthy();
    expect(screen.queryByText("فردی در دسترس نیست")).toBeNull();
  });
});

describe("export entry points", () => {
  it("offers exactly two ways out and routes each one", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("اشتراک‌گذاری گزارش"));
    expect(screen.getByText("خروجی گرفتن از پیشرفت")).toBeTruthy();
    const items = screen.UNSAFE_queryAllByProps({ accessibilityRole: "menuitem" });
    expect(
      new Set(items.map((node) => node.props.accessibilityLabel as string).filter(Boolean)),
    ).toEqual(
      new Set([
        "گزارش PDF (ارسال با ایمیل). یک ماه کامل، با چیدمان فعلی شما، به ایمیل انتخابی ارسال می‌شود.",
        "مشاهده آنلاین (کد ۶ رقمی). کدی یک‌بارمصرف و زمان‌دار ساخته می‌شود؛ آن را در اپلیکیشن طرف مقابل وارد می‌کنند.",
      ]),
    );

    fireEvent.press(screen.getByText("گزارش PDF (ارسال با ایمیل)"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.ExportPdf);
  });

  it("routes the online-share choice to the code flow", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("اشتراک‌گذاری گزارش"));
    fireEvent.press(screen.getByText(/مشاهده آنلاین \(کد ۶ رقمی\)/));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.OnlineView);
  });

  it("R-02: opens customize from the filter area below the tab row (no bottom button)", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    // Icon-only button in the filter area; no visible bottom button text.
    expect(screen.queryByText("شخصی‌سازی نمایش کارت‌ها")).toBeNull();
    fireEvent.press(screen.getByTestId("progress-customize-button"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.Customize);
  });
});

describe("data-source transparency (Health Hub)", () => {
  it("names the user's own entries as the source — no sync claim, no connector claim", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    expect(
      screen.getByText("داده‌های این گزارش بر پایه ثبت‌های شما در «یارا سلامت» تهیه شده است."),
    ).toBeTruthy();
    // This build has no native health integration; the UI must never imply a
    // live connection or a synchronization state that does not exist.
    expect(screen.queryByText(/همگام‌سازی|متصل است|آخرین همگام/)).toBeNull();
  });
});

describe("report list requirements", () => {
  it("merges all recorded categories chronologically under «همه ثبت‌ها»", async () => {
    const base = aggregateResponse();
    useProgressStore.setState({ filters: ["all"], tab: "all", mode: "list" });
    await renderLoaded(base, { until: /متفورمین ۵۰۰/ });

    expect(mockAggregate).toHaveBeenCalledWith(
      expect.not.objectContaining({ tab: expect.anything() }),
    );
    expect(useProgressStore.getState().filters).toEqual(["all"]);
    expect(screen.getByLabelText("فیلتر گزارش")).toBeTruthy();
    expect(screen.getByText("یکشنبه ۲۰/۲/۱۴۰۵")).toBeTruthy();
    // Medication, measurement and activity records all appear in the day list.
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.getByText("فشار خون")).toBeTruthy();
  });

  it("shows recorded clock, status, amount and note on each list row", async () => {
    const base = aggregateResponse();
    useProgressStore.setState({ filters: ["medications"], tab: "medications", mode: "list" });
    await renderLoaded(
      aggregateResponse({
        ...base,
        tabs: {
          ...base.tabs,
          medications: {
            event_count: 1,
            charts: [],
            days: [
              {
                day_key: "2026-05-10",
                event_count: 1,
                events: [
                  {
                    id: "rec-1",
                    tab: "medications",
                    kind: "medication_dose",
                    title: "متفورمین",
                    at: "2026-05-10T05:37:00.000Z",
                    day_key: "2026-05-10",
                    time: "09:07",
                    recorded_at: "2026-05-10T05:37:00.000Z",
                    recorded_time: "09:07",
                    primary_value: "2 قرص",
                    status: { code: "taken", label: "مصرف شد", tone: "positive" },
                    fields: [
                      { key: "dose", label: "دوز", value: "2 قرص" },
                      { key: "scheduled", label: "ساعت مقرر", value: "09:00" },
                    ],
                    note: "با شام خوردم",
                  },
                ],
              },
            ],
          },
        },
      }),
      { until: /با شام خوردم/ },
    );

    expect(screen.queryByText("ساعت ثبت: ۰۹:۰۷")).toBeNull();
    expect(screen.getByText("۰۹:۰۷")).toBeTruthy();
    expect(screen.getByLabelText("وضعیت: مصرف شد")).toBeTruthy();
    expect(screen.getByText("۲ قرص")).toBeTruthy();
    expect(screen.getByText("یادداشت: با شام خوردم")).toBeTruthy();
  });

  it("shows only the last recorded date and outcome for a medication recorded once, and no box for unrecorded drugs", async () => {
    useProgressStore.setState({ filters: ["medications"], tab: "medications", mode: "charts" });
    mockPatientMedications.current = [
      {
        patient_medication_id: "pm-1",
        custom_name: "متفورمین",
        medication: { name: "متفورمین", dosage_form: "قرص" },
        appearance_icon: null,
        appearance_color: null,
      },
      {
        patient_medication_id: "pm-2",
        custom_name: "لوزارتان",
        medication: { name: "لوزارتان", dosage_form: "قرص" },
        appearance_icon: null,
        appearance_color: null,
      },
    ];
    const base = aggregateResponse();
    await renderLoaded(
      aggregateResponse({
        ...base,
        view: { ...base.view, view_mode: "charts", section_settings: {} },
        tabs: {
          ...base.tabs,
          medications: {
            event_count: 1,
            charts: [],
            days: [
              {
                day_key: "2026-05-10",
                event_count: 1,
                events: [
                  {
                    id: "rec-once",
                    tab: "medications",
                    kind: "medication_dose",
                    title: "متفورمین",
                    at: "2026-05-10T05:37:00.000Z",
                    day_key: "2026-05-10",
                    time: "09:07",
                    recorded_time: "09:07",
                    patient_medication_id: "pm-1",
                    primary_value: "2 قرص",
                    status: { code: "taken", label: "مصرف شد", tone: "positive" },
                    fields: [],
                  },
                ],
              },
            ],
          },
        },
      }),
      { until: /متفورمین/ },
    );

    // R-05: single taken day shows just that day's date above the circle —
    // no «آخرین ثبت:» prefix and no «مصرف کردم» label.
    expect(screen.getByText("یکشنبه ۲۰/۲/۱۴۰۵")).toBeTruthy();
    expect(screen.queryByText(/آخرین ثبت/)).toBeNull();
    expect(screen.queryByText("مصرف کردم")).toBeNull();
    expect(screen.queryByText("مصرف نکردم")).toBeNull();
    expect(screen.getByText("متفورمین")).toBeTruthy();
    // «لوزارتان» has no recorded action → no card at all.
    expect(screen.queryByText("لوزارتان")).toBeNull();
    // No 7-day weekday strip for a single recorded entry.
    expect(screen.queryByText("امروز")).toBeNull();
  });

  it("shows activity and measurement history with real amount and Jalali date", async () => {
    const base = aggregateResponse();
    useProgressStore.setState({ filters: ["activities"], tab: "activities", mode: "list" });
    await renderLoaded(
      aggregateResponse({
        ...base,
        tabs: {
          ...base.tabs,
          activities: {
            event_count: 1,
            charts: [],
            days: [
              {
                day_key: "2026-05-10",
                event_count: 1,
                events: [
                  {
                    id: "act-1",
                    tab: "activities",
                    kind: "activity_log",
                    title: "پیاده‌روی",
                    at: "2026-05-10T07:00:00.000Z",
                    day_key: "2026-05-10",
                    time: "10:30",
                    recorded_time: "10:30",
                    primary_value: "5 دقیقه",
                    status: { code: "done", label: "انجام شد", tone: "positive" },
                    fields: [{ key: "amount", label: "مدت", value: "5 دقیقه" }],
                  },
                ],
              },
            ],
          },
        },
      }),
      { until: /پیاده‌روی/ },
    );

    expect(screen.getByText("یکشنبه ۲۰/۲/۱۴۰۵")).toBeTruthy();
    expect(screen.queryByText("ساعت ثبت")).toBeNull();
    expect(screen.getByText("۱۰:۳۰")).toBeTruthy();
    expect(screen.getByLabelText("وضعیت: انجام شد")).toBeTruthy();
    expect(screen.getByText("۵ دقیقه")).toBeTruthy();
  });
});

describe("FEAT-002 R-03 device-local recipients", () => {
  const LOCAL_ID = "care-recipient-1700000000000";

  beforeEach(() => {
    useLocalCareRecipientsStore.setState({
      recipients: [
        {
          id: LOCAL_ID,
          name: "مادربزرگ",
          subtitle: "فرد تحت مراقبت",
          avatarPersona: "woman",
          avatarColor: "mint",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      hydrated: true,
    });
  });

  afterEach(() => {
    useLocalCareRecipientsStore.setState({ recipients: [], hydrated: true });
    useProgressStore.setState({ patientId: null });
  });

  it("recipient row is transparent (no white pill, no border)", async () => {
    await renderLoaded();
    const selector = screen.getByLabelText("انتخاب پرونده سلامت: سارا محمدی (من)");
    const rawStyle = selector.props.style as
      | ((state: { pressed: boolean }) => unknown)
      | unknown;
    const flat = StyleSheet.flatten(
      (typeof rawStyle === "function"
        ? (rawStyle as (state: { pressed: boolean }) => unknown)({ pressed: false })
        : rawStyle) as never,
    ) as Record<string, unknown>;
    expect(flat.backgroundColor).toBe("transparent");
    expect(flat.borderWidth).toBeUndefined();
  });

  it("lists the device-local person in the recipient sheet and selects them", async () => {
    await renderLoaded();

    fireEvent.press(screen.getByLabelText("انتخاب پرونده سلامت: سارا محمدی (من)"));
    expect(screen.getByText("مادربزرگ")).toBeTruthy();
    expect(screen.getByText("ثبت‌شده روی این دستگاه")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("انتخاب مادربزرگ"));
    await waitFor(() =>
      expect(screen.getByLabelText("انتخاب پرونده سلامت: مادربزرگ")).toBeTruthy(),
    );
  });

  it("a local person's report is honestly empty and their id is never sent to the server", async () => {
    useProgressStore.setState({ patientId: LOCAL_ID, mode: "charts" });
    mockAggregate.mockResolvedValue(aggregateResponse());
    renderScreen();

    await waitFor(() =>
      expect(screen.getByLabelText("انتخاب پرونده سلامت: مادربزرگ")).toBeTruthy(),
    );
    await waitFor(() =>
      expect(screen.getByText("هنوز مصرف دارویی ثبت نشده است")).toBeTruthy(),
    );
    for (const call of mockAggregate.mock.calls) {
      const query = call[0] as { patient_id?: string };
      expect(query.patient_id).not.toBe(LOCAL_ID);
    }
  });
});
