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
    expect(screen.getByLabelText("فرد فعال: سارا محمدی. تغییر فرد")).toBeTruthy(),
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
  useProgressStore.setState({ patientId: null, tab: "medications", mode: null, shareCode: null });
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
  it("shows the dashboard title, the two export doors and the four tabs", async () => {
    await renderLoaded();
    expect(screen.getByText("پیشرفت سلامت")).toBeTruthy();
    expect(screen.getByLabelText("خروجی PDF")).toBeTruthy();
    expect(screen.getByLabelText("مشاهده آنلاین")).toBeTruthy();
    for (const label of ["داروها", "اندازه‌گیری‌ها", "فعالیت‌ها", "علائم و حال"]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    // Exactly four — a fifth shell would mean a tab without a backend section.
    const roles = screen.UNSAFE_queryAllByProps({ accessibilityRole: "tab" });
    expect(new Set(roles.map((node) => node.props.accessibilityLabel))).toEqual(
      new Set(["داروها", "اندازه‌گیری‌ها", "فعالیت‌ها", "علائم و حال"]),
    );
  });

  it("offers no way out when the dashboard is a root of the app", async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByText("پیشرفت سلامت")).toBeTruthy());
    expect(screen.queryByLabelText("بازگشت به پروفایل")).toBeNull();
  });

  it("gives the flow a way back when it was opened from another screen", async () => {
    // Pushed from the Profile hub → the root stack has something to pop.
    mockParentIndex.current = 1;
    try {
      renderScreen();
      await waitFor(() => expect(screen.getByText("پیشرفت سلامت")).toBeTruthy());
      fireEvent.press(screen.getByLabelText("بازگشت به پروفایل"));
      expect(mockParentGoBack).toHaveBeenCalledTimes(1);
    } finally {
      mockParentIndex.current = 0;
    }
  });

  it("marks the active tab and re-reads when another one is tapped", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    expect(screen.getByLabelText("داروها").props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    fireEvent.press(screen.getByLabelText("فعالیت‌ها"));
    await waitFor(() =>
      expect(mockAggregate).toHaveBeenCalledWith(expect.objectContaining({ tab: "activities" })),
    );
    expect(useProgressStore.getState().tab).toBe("activities");
  });

  it("keeps a tab the actor may not read visible but disabled", async () => {
    await renderLoaded(
      aggregateResponse({
        subject: {
          ...aggregateResponse().subject,
          permitted_tabs: ["medications", "measurements"],
        },
      }),
    );
    expect(screen.getByLabelText("علائم و حال").props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    fireEvent.press(screen.getByLabelText("علائم و حال"));
    expect(useProgressStore.getState().tab).toBe("medications");
  });

  it("prints the window from the subject-local day keys, never an ISO instant", async () => {
    await renderLoaded(aggregateResponse(), { until: /۳۰ روز اخیر/ });
    const line = String(screen.getByText(/۳۰ روز اخیر/).props.children);
    expect(line).toBe("۱۱/۲/۰۵ تا ۱۰/۳/۰۵ · ۳۰ روز اخیر");
    // `range.from` used to arrive as an ISO instant: a Tehran midnight then read
    // as the previous UTC day, so no ISO marker may ever surface here.
    expect(line).not.toMatch(/[TZ]/);
    expect(screen.queryByText(/2026-05-31/)).toBeNull();
    expect(screen.getByText("منطقهٔ زمانی فرد: Asia/Tehran")).toBeTruthy();
  });

  it("floats the person selector with avatar and name above the content", async () => {
    await renderLoaded();
    const chip = screen.getByLabelText("فرد فعال: سارا محمدی. تغییر فرد");
    expect(chip).toBeTruthy();
    expect(screen.getAllByText("سارا محمدی").length).toBeGreaterThan(0);
    expect(screen.getByText("نمایش پیشرفت")).toBeTruthy();
  });

  it("opens the server-driven person picker and re-reads for the chosen subject", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("فرد فعال: سارا محمدی. تغییر فرد"));
    expect(screen.getByText("انتخاب فرد")).toBeTruthy();
    expect(screen.getByText("مریم رضایی")).toBeTruthy();
    expect(screen.getByText("زیرپوشش · Asia/Tehran")).toBeTruthy();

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
    expect(screen.getByText("پیشرفت سلامت").props.style).toBeDefined();
    light.unmount();

    await renderLoaded(aggregateResponse(), { theme: darkTheme });
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.getByText(/۳ رویداد در ۱ روز/)).toBeTruthy();
  });
});

describe("list mode", () => {
  it("groups records under a Jalali day heading with the real count", async () => {
    await renderLoaded(aggregateResponse(), { until: /یکشنبه/ });
    expect(screen.getByText("یکشنبه")).toBeTruthy();
    expect(screen.getByText("۲۰/۲/۰۵")).toBeTruthy();
    expect(
      screen.getByLabelText("یکشنبه ۲۰ اردیبهشت ۱۴۰۵، ۳ مورد"),
    ).toBeTruthy();
  });

  it("renders each record with its icon, title, dose detail and actual time", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.getByText("ساعت مقرر")).toBeTruthy();
    expect(screen.getByText("۰۹:۰۷")).toBeTruthy();
    expect(screen.getAllByText("۱ قرص").length).toBeGreaterThan(0);
  });

  it("gives completed, missed and pending doses three distinct visuals", async () => {
    await renderLoaded(aggregateResponse(), { until: /مصرف شد/ });
    const colors = ["مصرف شد", "فراموش شد", "در انتظار"].map((label) => {
      const chip = screen.getByLabelText(`وضعیت: ${label}`);
      const flat = StyleSheet.flatten(chip.props.style) as { backgroundColor?: string };
      return flat.backgroundColor;
    });
    expect(new Set(colors).size).toBe(3);
    expect(colors.every((color) => typeof color === "string")).toBe(true);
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
    expect(screen.getByText("در داروها داده‌ای ثبت نشده است")).toBeTruthy();
  });
});

describe("charts mode", () => {
  it("switches mode, persists it through view-config, and shows the cards", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByLabelText("نمودارها"));
    await waitFor(() => expect(mockUpdateViewConfig).toHaveBeenCalled());
    expect(mockUpdateViewConfig).toHaveBeenCalledWith({
      view_mode: "charts",
      patient_id: SELF.patient_id,
    });
    expect(screen.getByText("درصد مصرف داروها")).toBeTruthy();
    expect(screen.getByText("وضعیت روزانهٔ داروها")).toBeTruthy();
    expect(screen.getByText("۶۷ ٪")).toBeTruthy();
  });

  it("rolls back the switch and tells the user when the write fails", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    mockUpdateViewConfig.mockRejectedValue({ message: "قطع ارتباط", isNetworkError: true });
    fireEvent.press(screen.getByLabelText("نمودارها"));
    await waitFor(() => expect(mockToastShow).toHaveBeenCalled());
    expect(mockToastShow.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        type: "error",
        text1: "ذخیرهٔ نمایش ذخیره نشد",
        text2: "قطع ارتباط",
      }),
    );
    // The rollback restores what the server actually had saved, not "no choice".
    await waitFor(() => expect(useProgressStore.getState().mode).toBe("list"));
  });

  it("hides a card from its three-dot menu and points at the restore path", async () => {
    await renderLoaded(aggregateResponse({ view: { ...aggregateResponse().view, view_mode: "charts" } }));
    fireEvent.press(screen.getByLabelText("گزینه‌های کارت درصد مصرف داروها"));
    expect(screen.getByText("پنهان کردن این کارت")).toBeTruthy();
    fireEvent.press(screen.getByText("پنهان کردن این کارت"));
    await waitFor(() => expect(mockPatchSection).toHaveBeenCalled());
    expect(mockPatchSection.mock.calls[0]).toEqual([
      "medication_adherence_progress",
      expect.objectContaining({ hidden: true, patient_id: SELF.patient_id }),
    ]);
    await waitFor(() => expect(mockToastShow).toHaveBeenCalled());
    expect(mockToastShow.mock.calls[0][0].text1).toBe("کارت پنهان شد");
  });

  it("lets the reader change a card's window without touching the others", async () => {
    await renderLoaded(aggregateResponse({ view: { ...aggregateResponse().view, view_mode: "charts" } }));
    fireEvent.press(screen.getByLabelText("گزینه‌های کارت وضعیت روزانهٔ داروها"));
    fireEvent.press(screen.getByText("۷ روز اخیر"));
    await waitFor(() => expect(mockPatchSection).toHaveBeenCalled());
    expect(mockPatchSection.mock.calls[0][0]).toBe("medication_daily_status");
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
    expect(screen.getByText("کارتی برای نمایش باقی نمانده است")).toBeTruthy();
    expect(screen.getByText("۲ کارت پنهان است؛ از شخصی‌سازی نمایش می‌توانید دوباره نمایششان دهید.")).toBeTruthy();
    fireEvent.press(screen.getByText("بازگرداندن کارت‌ها"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.Customize);
  });

  it("shows the summary instead of an empty frame for a metric that has no chart", async () => {
    await renderLoaded(
      aggregateResponse({
        view: { ...aggregateResponse().view, view_mode: "charts" },
        tabs: {
          medications: {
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
    expect(screen.getByText(/بدون اینترنت؛ آخرین دادهٔ دریافتی نمایش داده می‌شود/)).toBeTruthy();

    mockAggregate.mockResolvedValue(aggregateResponse());
    mockIsConnected.current = true;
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
    fireEvent.press(await screen.findByLabelText("انتخاب فرد"));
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
    fireEvent.press(screen.getByLabelText("خروجی PDF"));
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
    fireEvent.press(screen.getByLabelText("مشاهده آنلاین"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.OnlineView);
  });

  it("opens customize from the bottom of the dashboard", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    fireEvent.press(screen.getByText("شخصی‌سازی نمایش"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.Customize);
  });
});

describe("data-source transparency (Health Hub)", () => {
  it("names the user's own entries as the source — no sync claim, no connector claim", async () => {
    await renderLoaded(aggregateResponse(), { until: /متفورمین/ });
    expect(
      screen.getByText("منبع داده‌های این بخش، ثبت‌های خود شما در «سلامت» است."),
    ).toBeTruthy();
    // This build has no native health integration; the UI must never imply a
    // live connection or a synchronization state that does not exist.
    expect(screen.queryByText(/همگام‌سازی|متصل است|آخرین همگام/)).toBeNull();
  });
});
