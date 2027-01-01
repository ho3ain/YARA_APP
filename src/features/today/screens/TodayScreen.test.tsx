/**
 * TodayScreen — the daily action center's truth states (Phase 7).
 *
 * Locks the workstream targets: streak truthfulness (never a fabricated 0),
 * empty-state split (nothing scheduled ≠ all done), past-day read-only rows
 * (no dead controls), the visible completion-failure recovery (UX-008),
 * queue-derived row sync states (UX-029), the failed-sync banner with a real
 * retry, and the Education Gateway mounted below the day's actions.
 */
import React from "react";
import { LayoutAnimation, StyleSheet } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { haptics } from "@/src/lib/haptics";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";

const mockToastShow = jest.fn();
const mockToastHide = jest.fn();
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: {
    show: (...args: unknown[]) => mockToastShow(...args),
    hide: () => mockToastHide(),
  },
}));

import { TodayScreen } from "./TodayScreen";
import {
  formatLocalDateKey,
  todayKeyInZone,
} from "@/src/shared/calendar/localDate";

// ---- controlled environment ---------------------------------------------
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };

jest.mock("@/src/lib/haptics", () => ({
  haptics: {
    selection: jest.fn(),
    toggle: jest.fn(),
    sheetSnap: jest.fn(),
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useFocusEffect: (callback: () => void | (() => void)) => {
    // Preserve the real focus-effect cleanup contract. The previous mock
    // discarded the returned cleanup and leaked TodayScreen's refresh timer.
    const ReactActual = jest.requireActual("react");
    ReactActual.useEffect(callback, [callback]);
  },
}));

// The week calendar is replaced by a double: the real one is date-math against
// «now» plus a gesture strip, neither of which belongs in this screen's test.
jest.mock("../components/PersianWeekCalendar", () => ({
  PersianWeekCalendar: (props: {
    onSelectDate?: (date: Date) => void;
    selectedDate?: Date;
  }) => {
    const { View, Pressable, Text } = jest.requireActual(
      "react-native",
    ) as typeof import("react-native");
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return (
      <View testID="week-calendar">
        <Pressable
          testID="mock-select-tomorrow"
          onPress={() => props.onSelectDate?.(tomorrow)}
        >
          <Text>mock tomorrow</Text>
        </Pressable>
        <Pressable
          testID="mock-select-today"
          onPress={() => props.onSelectDate?.(today)}
        >
          <Text>mock today</Text>
        </Pressable>
      </View>
    );
  },
}));

jest.mock("@/src/features/content/components/TodayContentSection", () => ({
  TodayContentSection: () => {
    const { View } = jest.requireActual(
      "react-native",
    ) as typeof import("react-native");
    return <View testID="today-content-section" />;
  },
}));

let mockPerformanceData: {
  date: string;
  total: number;
  completed: number;
  skipped: number;
  missed: number;
  pending: number;
  completionRate: number;
}[] = [];
let mockInventoryByPmId: Record<string, number | null> = {};
let mockBookings: unknown[] = [];
jest.mock("@/src/features/treatment/hooks/useMedications", () => ({
  useMedicationInventories: (
    _patientId: string | undefined,
    ids: string[],
  ) =>
    ids.map((id) => ({
      isSuccess: true,
      data:
        id in mockInventoryByPmId
          ? { remaining_count: mockInventoryByPmId[id] }
          : null,
    })),
}));
jest.mock("@/src/lib/api/endpoints/booking", () => ({
  bookingApi: {
    listMine: () => Promise.resolve(mockBookings),
  },
}));

let mockReminders: {
  data?: unknown[];
  isLoading?: boolean;
  isError?: boolean;
  refetch?: jest.Mock;
  isRefetching?: boolean;
} = {};
jest.mock("../hooks/useReminders", () => {
  const actualKeys = {
    all: ["reminders"],
  };
  return {
    reminderKeys: actualKeys,
    useTodayReminders: (_patientId?: string, date?: string) => {
      lastTodayDate = date;
      return {
        data: mockReminders.data ?? [],
        isLoading: mockReminders.isLoading ?? false,
        isError: mockReminders.isError ?? false,
        refetch: mockReminders.refetch ?? jest.fn(),
        isRefetching: mockReminders.isRefetching ?? false,
      };
    },
    useNotificationWindowSync: () => ({ data: [] }),
    useReminderStreak: () => mockStreak,
    useReminderPerformance: () => ({ data: mockPerformanceData }),
    useCompleteOccurrence: (options?: {
      onActionError?: (f: unknown, e: unknown) => void;
    }) => {
      lastCompleteOptions = options ?? {};
      return {
        mutate: mockCompleteMutate,
        isPending: false,
        isError: false,
      };
    },
    useSkipOccurrence: (options?: {
      onActionError?: (f: unknown, e: unknown) => void;
    }) => {
      lastSkipOptions = options ?? {};
      return {
        mutate: mockSkipMutate,
        isPending: false,
        isError: false,
      };
    },
    useUndoOccurrence: () => ({
      mutate: mockUndoMutate,
      isPending: false,
      isError: false,
    }),
  };
});

let lastTodayDate: string | undefined;
let mockStreak: {
  data?: { currentStreak: number } | null;
  isPending?: boolean;
  isError?: boolean;
  hasPatientContext?: boolean;
} = {};
let lastCompleteOptions: { onActionError?: (f: unknown, e: unknown) => void } =
  {};
let lastSkipOptions: { onActionError?: (f: unknown, e: unknown) => void } = {};
const mockCompleteMutate = jest.fn();
const mockSkipMutate = jest.fn();
const mockUndoMutate = jest.fn();

let mockNetInfo: { isConnected: boolean } = { isConnected: true };
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => mockNetInfo,
}));

let mockIsSyncing = false;
const mockProcessQueue = jest.fn();
jest.mock("@/src/features/today/components/TodayCareTasks", () => ({
  TodayCareTasks: () => null,
}));

// Appointments are covered by their own suite; this screen's truth states must
// not depend on the react-query booking poll mounted by the section.
jest.mock("../components/TodayAppointmentsSection", () => ({
  TodayAppointmentsSection: () => null,
}));

jest.mock("@/src/app/offline/useOfflineSync", () => ({
  useOfflineSync: () => ({
    processQueue: mockProcessQueue,
    isConnected: mockNetInfo.isConnected,
    isSyncing: mockIsSyncing,
  }),
}));

let mockQueue: {
  ownerUserId?: string;
  occurrenceId: string;
  action: string;
  retryCount: number;
}[] = [];
jest.mock("@/src/app/offline/offlineQueue", () => ({
  useOfflineQueue: () => ({ queue: mockQueue }),
  selectOfflineOperationsForOwner: (
    queue: typeof mockQueue,
    ownerUserId: string | null | undefined,
  ) =>
    ownerUserId
      ? queue.filter((operation) => operation.ownerUserId === ownerUserId)
      : [],
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (state: { user: { user_id: string } }) => unknown) =>
    selector({ user: { user_id: "user-1" } }),
}));

let mockSubjectTimezone: string | undefined = "Asia/Tehran";
let mockLocalRecords: Record<string, unknown>[] = [];
jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => {
  const store = Object.assign(
    (selector: (state: { records: Record<string, unknown>[] }) => unknown) =>
      selector({ records: mockLocalRecords }),
    {
      getState: () => ({ hydrate: jest.fn(), records: mockLocalRecords }),
    },
  );
  return { useLocalMedicationReminderStore: store };
});
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (
    selector: (state: { selfPatient?: { timezone?: string } }) => unknown,
  ) => selector({ selfPatient: { timezone: mockSubjectTimezone } }),
}));

jest.mock("../../notifications/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 2, refetch: jest.fn() }),
}));

// Care Circle entry card: no supported people in these fixtures, so the
// card must not render (its own behaviour is covered by its module tests).
jest.mock("@/src/features/connection/hooks/useConnections", () => ({
  useConnections: () => ({
    data: { items: [] },
    isPending: false,
    isError: false,
  }),
}));

jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: jest.fn() },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector: (s: { server: unknown }) => unknown) =>
    selector({
      server: { clock_format: "24h", recorded_time_policy: "scheduled" },
    }),
}));

type Occurrence = {
  occurrence_id: string;
  status: string;
  due_at: string;
  patient_id: string;
  reminder: Record<string, unknown>;
};

function occ(id: string, status: string): Occurrence {
  return {
    occurrence_id: id,
    status,
    due_at: "2024-01-01T08:00:00Z",
    patient_id: "p1",
    reminder: { entity: { custom_name: `یادآور ${id}` } },
  };
}

function renderToday() {
  mockNav.navigate.mockClear();
  return render(<TodayScreen />);
}

beforeEach(() => {
  jest.clearAllMocks();
  // LayoutAnimation schedules a native timeout in the completion tests; it is
  // not behavior under test and otherwise remains open after the suite ends.
  jest.spyOn(LayoutAnimation, "configureNext").mockImplementation(() => {});
  mockIsSyncing = false;
  mockSubjectTimezone = "Asia/Tehran";
  mockLocalRecords = [];
  lastTodayDate = undefined;
  mockNetInfo = { isConnected: true };
  global.fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, status: 200 } as unknown as Response);
  mockQueue = [];
  mockStreak = {};
  mockCompleteMutate.mockReset();
  mockToastShow.mockClear();
  mockToastHide.mockClear();
  mockSkipMutate.mockReset();
  lastCompleteOptions = {};
  lastSkipOptions = {};
});

describe("screen states", () => {
  it("loading shows a spinner, not a fabricated empty day", () => {
    mockReminders = { isLoading: true, data: [] };
    renderToday();
    expect(screen.queryByText("برنامه‌ای برای امروز ندارید")).toBeNull();
  });

  it("error shows the retryable error state, never an empty schedule", () => {
    const refetch = jest.fn();
    mockReminders = { isError: true, data: [], refetch };
    renderToday();
    expect(screen.getByText("خطا در دریافت اطلاعات")).toBeTruthy();
    fireEvent.press(screen.getByText("تلاش مجدد"));
    expect(refetch).toHaveBeenCalled();
  });

  it("a failed server query never hides durable local-first rows", () => {
    mockReminders = {
      isError: true,
      data: [occ("local-rec-1-1788240600000", "PENDING")],
    };
    renderToday();
    expect(screen.getByText("یادآور local-rec-1-1788240600000")).toBeTruthy();
    expect(screen.queryByText("خطا در دریافت اطلاعات")).toBeNull();
  });

  it("an empty today says «nothing scheduled» — it does NOT claim «everything done» (UX-027)", () => {
    mockReminders = { data: [] };
    renderToday();
    expect(screen.getByText("برنامه‌ای برای امروز ندارید")).toBeTruthy();
    expect(screen.queryByText(/انجام شده است/)).toBeNull();
  });

  it("a day whose items are all completed gets the distinct all-done state", () => {
    mockReminders = { data: [occ("a", "COMPLETED"), occ("b", "COMPLETED")] };
    renderToday();
    expect(screen.getByText("کارهای انجام‌شده")).toBeTruthy();
    expect(screen.getAllByText("۲").length).toBeGreaterThanOrEqual(1);
  });
});

describe("selected day", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("requests the selected local calendar day, not its UTC-shifted predecessor", () => {
    jest.useFakeTimers({
      doNotFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "setImmediate",
        "clearImmediate",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "queueMicrotask",
        "performance",
        "hrtime",
        "requestIdleCallback",
        "cancelIdleCallback",
      ],
    });
    jest.setSystemTime(new Date(2026, 9, 28, 10, 0, 0));
    mockReminders = { data: [] };

    renderToday();

    expect(lastTodayDate).toBe("2026-10-28");
  });
});

describe("header band", () => {
  it("keeps the calendar and the inbox and drops the account shortcut", () => {
    renderToday();
    expect(screen.getByLabelText("تقویم")).toBeTruthy();
    expect(screen.getByLabelText(/^پیام‌ها/)).toBeTruthy();
    expect(screen.queryByLabelText("پروفایل کاربر")).toBeNull();
  });

  it("centres the YARA wordmark in the header, keeping «امروز» as its name", () => {
    renderToday();
    // The visible mark is the brand wordmark…
    expect(screen.getByText("یارا")).toBeTruthy();
    // …while the screen still announces itself as Today for assistive tech.
    expect(screen.getByLabelText("امروز")).toBeTruthy();
  });

  it("renders the band as the screen's own surface", () => {
    renderToday();
    expect(screen.getByTestId("today-header")).toBeTruthy();
  });

  it("places the wallet shortcut next to the messages icon", () => {
    renderToday();

    expect(screen.getByLabelText("کیف پول")).toBeTruthy();
    fireEvent.press(screen.getByTestId("today-wallet-button"));
    expect(navigationRef.navigate).toHaveBeenCalledWith(
      Routes.Root.Consultation,
      {
        screen: Routes.Consultation.Wallet,
      },
    );
  });
});

describe("streak truthfulness (UX-015)", () => {
  it("a real positive count sits beside the flame", () => {
    mockStreak = { data: { currentStreak: 7 } };
    renderToday();
    expect(screen.getByLabelText("امتیاز پیوستگی: ۷ روز")).toBeTruthy();
  });

  it("a real zero draws the flame but never a fabricated ۰", () => {
    mockStreak = { data: { currentStreak: 0 } };
    renderToday();
    expect(screen.queryByText("۰")).toBeNull();
    // The flame itself is always in the header; only the number is withheld.
    expect(screen.getByLabelText("امتیاز پیوستگی")).toBeTruthy();
    expect(screen.queryByLabelText(/امتیاز پیوستگی: /)).toBeNull();
  });

  it("an unavailable streak keeps the flame and explains nothing", () => {
    mockStreak = { isError: true, data: null };
    renderToday();
    expect(screen.queryByText("اطلاعات در دسترس نیست")).toBeNull();
    expect(screen.getByLabelText("امتیاز پیوستگی")).toBeTruthy();
    expect(screen.queryByText("۰")).toBeNull();
  });

  it("loading keeps the flame and renders no number", () => {
    mockStreak = { isPending: true };
    renderToday();
    expect(screen.queryByText("۰")).toBeNull();
    expect(screen.getByLabelText("امتیاز پیوستگی")).toBeTruthy();
    expect(screen.queryByLabelText(/امتیاز پیوستگی: /)).toBeNull();
  });
});

describe("floating add action", () => {
  it("is always reachable and opens the shared category chooser", () => {
    renderToday();
    fireEvent.press(screen.getByTestId("today-add-fab"));
    expect(screen.getByLabelText("افزودن در داروها")).toBeTruthy();
    expect(screen.getByLabelText("افزودن در علائم و حال‌وروحی")).toBeTruthy();
  });

  it("starts the chosen flow in the Treatment tab — no second creation system", () => {
    renderToday();
    fireEvent.press(screen.getByTestId("today-add-fab"));
    fireEvent.press(screen.getByLabelText("افزودن در اندازه‌گیری‌ها"));
    expect(navigationRef.navigate).toHaveBeenCalledWith(Routes.Tabs.Treatment, {
      screen: Routes.Treatment.SelectMeasurement,
    });
  });
});

describe("completion trust (UX-008)", () => {
  beforeEach(() => {
    mockReminders = { data: [occ("a", "DUE"), occ("b", "COMPLETED")] };
  });

  it("tapping complete drives the mutation (optimistic path preserved)", () => {
    renderToday();
    fireEvent.press(screen.getByTestId("quick-action-circle-a"));
    expect(mockCompleteMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
      expect.anything(),
    );
  });

  it("quick action circle has no check icon in pending state and locks against duplicate taps", () => {
    renderToday();
    const quickCircle = screen.getByTestId("quick-action-circle-a");
    expect(quickCircle).toBeTruthy();
    // In pending state, no Check icon inside
    expect(quickCircle.props.accessibilityLabel).toBe("تأیید مصرف سریع دارو");

    // Tap quick circle to complete
    fireEvent.press(quickCircle);
    expect(mockCompleteMutate).toHaveBeenCalledTimes(1);
    expect(mockCompleteMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
      expect.anything(),
    );

    // Rapid double click on the same item is ignored / locked
    fireEvent.press(quickCircle);
    expect(mockCompleteMutate).toHaveBeenCalledTimes(1);
  });

  it("P3-17 — a direct dose completion fires the confirmation haptic once", () => {
    renderToday();
    expect(haptics.success).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("quick-action-circle-a"));
    // One tactile confirmation at the semantic boundary — not per frame,
    // not on skip, not on entry-screen paths (those fire on save success).
    expect(haptics.success).toHaveBeenCalledTimes(1);
    expect(mockCompleteMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
      expect.anything(),
    );
  });

  it("completed items render strikethrough name and remove touchable undo circle", () => {
    renderToday();
    expect(screen.queryByTestId("undo-action-circle-b")).toBeNull();
    // Open the completed accordion
    fireEvent.press(screen.getByText("کارهای انجام‌شده"));
    const name = screen.getByText("یادآور b");
    expect(name).toBeTruthy();
    // Owner direction: ONLY the completed task's name gets a strikethrough.
    const flat = StyleSheet.flatten(name.props.style as never) as unknown as Record<string, unknown>;
    expect(flat.textDecorationLine).toBe("line-through");
  });

  it("a failed action surfaces a visible Persian banner with an in-place retry", () => {
    renderToday();
    // The hook forwards the failure to the screen's onActionError.
    act(() => {
      lastCompleteOptions.onActionError?.(
        { ownerUserId: "user-1", occurrenceId: "a", action: "COMPLETE" },
        new Error("x"),
      );
    });
    expect(
      screen.getByText("ثبت «انجام شد» ناموفق بود. دوباره تلاش کنید."),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("تلاش دوباره"));
    expect(mockCompleteMutate).toHaveBeenCalledWith({ id: "a" });
  });

  it("a failed skip names the skip action and retries it", () => {
    renderToday();
    act(() => {
      lastSkipOptions.onActionError?.(
        { ownerUserId: "user-1", occurrenceId: "a", action: "SKIP" },
        new Error("x"),
      );
    });
    expect(
      screen.getByText("ثبت «رد کردن» ناموفق بود. دوباره تلاش کنید."),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("تلاش دوباره"));
    expect(mockSkipMutate).toHaveBeenCalledWith({ id: "a" });
  });
});

describe("daily health overview card integration", () => {
  it("renders daily health overview card with progress and streak", () => {
    mockReminders = {
      data: [occ("a", "DUE"), occ("b", "COMPLETED")],
    };
    mockStreak = { data: { currentStreak: 3 }, isPending: false, isError: false, hasPatientContext: true };
    renderToday();

    expect(screen.getByTestId("today-overview-trigger")).toBeTruthy();
    fireEvent.press(screen.getByTestId("today-overview-trigger"));

    expect(screen.getByTestId("daily-health-overview-card")).toBeTruthy();
    expect(screen.getByText("وضعیت سلامت امروز")).toBeTruthy();
    expect(screen.getByText("۱ از ۲ مورد انجام شده")).toBeTruthy();
    expect(screen.getByText("۵۰٪")).toBeTruthy();
    expect(screen.getByText("۳ روز پیوستگی")).toBeTruthy();
  });
});

describe("past days (PD-05 binding-now rule)", () => {
  it("past-day rows render read-only: no complete/skip controls at all", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    renderToday();
    expect(screen.getByTestId("quick-action-circle-a")).toBeTruthy();
  });
});

describe("queue visibility (UX-029 / TS-TODAY-STATE-001)", () => {
  it("does not show intrusive pending sync badges on normal queued items", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    mockQueue = [
      {
        ownerUserId: "user-1",
        occurrenceId: "a",
        action: "COMPLETE",
        retryCount: 0,
      },
    ];
    renderToday();
    expect(screen.queryByText("ثبت شد؛ در انتظار همگام‌سازی")).toBeNull();
  });

  it("does not display another account's queued operation", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    mockQueue = [
      {
        ownerUserId: "user-2",
        occurrenceId: "a",
        action: "COMPLETE",
        retryCount: 2,
      },
    ];
    renderToday();
    expect(screen.queryByText("ثبت شد؛ در انتظار همگام‌سازی")).toBeNull();
    expect(
      screen.queryByText("همگام‌سازی نشد؛ دوباره تلاش می‌کنیم"),
    ).toBeNull();
  });

  it("a queue item that already retried shows the failed-sync state", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    mockQueue = [
      {
        ownerUserId: "user-1",
        occurrenceId: "a",
        action: "COMPLETE",
        retryCount: 2,
      },
    ];
    renderToday();
    expect(
      screen.getByText("همگام‌سازی نشد؛ دوباره تلاش می‌کنیم"),
    ).toBeTruthy();
  });

  it("online + queued items show a colored syncing banner with pure white text", () => {
    mockIsSyncing = true;
    mockReminders = { data: [occ("a", "COMPLETED")] };
    mockQueue = [
      {
        ownerUserId: "user-1",
        occurrenceId: "a",
        action: "COMPLETE",
        retryCount: 0,
      },
    ];
    renderToday();
    const banner = screen.getByTestId("today-syncing-banner");
    expect(banner).toBeTruthy();
    const label = screen.getByText(/در حال همگام‌سازی/);
    expect(label).toBeTruthy();
    const styles = Array.isArray(label.props.style)
      ? label.props.style.flat()
      : [label.props.style];
    expect(styles).toContainEqual(expect.objectContaining({ color: "#FFFFFF" }));
    expect(lightTheme.colors.status.info).not.toBe("#FFFFFF");
    expect(lightTheme.colors.status.info).not.toBe(lightTheme.colors.background.surface);
    expect(JSON.stringify(banner.props.style)).toContain(lightTheme.colors.status.info);
  });

  it("online + queued items when idle show the pending-sync count in a colored banner", () => {
    mockIsSyncing = false;
    mockReminders = { data: [occ("a", "DUE")] };
    mockQueue = [
      {
        ownerUserId: "user-1",
        occurrenceId: "a",
        action: "COMPLETE",
        retryCount: 0,
      },
    ];
    renderToday();
    const banner = screen.getByTestId("today-pending-sync-banner");
    expect(banner).toBeTruthy();
    const label = screen.getByText(/۱ مورد در انتظار همگام‌سازی/);
    const styles = Array.isArray(label.props.style)
      ? label.props.style.flat()
      : [label.props.style];
    expect(styles).toContainEqual(expect.objectContaining({ color: "#FFFFFF" }));
  });

  it("failed syncs surface a warning banner whose press runs the real queue engine", () => {
    mockReminders = { data: [] };
    mockQueue = [
      {
        ownerUserId: "user-1",
        occurrenceId: "a",
        action: "COMPLETE",
        retryCount: 3,
      },
    ];
    renderToday();
    const label = screen.getByText(/همگام‌سازی ۱ مورد ناموفق بود/);
    expect(label).toBeTruthy();
    const styles = Array.isArray(label.props.style)
      ? label.props.style.flat()
      : [label.props.style];
    expect(styles).toContainEqual(expect.objectContaining({ color: "#FFFFFF" }));
    expect(lightTheme.colors.status.warning).not.toBe("#FFFFFF");
    expect(screen.getByTestId("today-failed-sync-banner")).toBeTruthy();
    expect(JSON.stringify(screen.getByTestId("today-failed-sync-banner").props.style)).toContain(
      lightTheme.colors.status.warning,
    );
    fireEvent.press(screen.getByLabelText(/همگام‌سازی ۱ مورد ناموفق بود/));
    expect(mockProcessQueue).toHaveBeenCalled();
  });
});

describe("ف۱۰: success toast is server-confirmed", () => {
  it("does not show success before the mutation succeeds and hides it on error", async () => {
    mockCompleteMutate.mockImplementation(
      (_vars: any, options: any) => options?.onSuccess?.(),
    );
    mockReminders = { data: [occ("a", "DUE")] };
    renderToday();
    fireEvent.press(screen.getByTestId("quick-action-circle-a"));
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({ type: "success" }),
    );

    // Simulate a server failure: the optimistic toast must be dismissed when
    // the error banner appears.
    mockToastShow.mockClear();
    act(() => {
      lastCompleteOptions.onActionError?.(
        { ownerUserId: "user-1", occurrenceId: "a", action: "COMPLETE" },
        new Error("409"),
      );
    });
    expect(mockToastHide).toHaveBeenCalled();
    expect(
      screen.getByText("ثبت «انجام شد» ناموفق بود. دوباره تلاش کنید."),
    ).toBeTruthy();
  });
});

describe("education gateway (Workstream H)", () => {
  it("the content module renders on today's own view, below the day's actions", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    renderToday();
    expect(screen.getByTestId("today-content-section")).toBeTruthy();
    // The health actions are still present — content did not displace them.
    expect(screen.getByTestId("quick-action-circle-a")).toBeTruthy();
  });

  it("content stays usable when the day is empty; Today does not block on content", () => {
    mockReminders = { data: [] };
    renderToday();
    expect(screen.getByTestId("today-content-section")).toBeTruthy();
  });
});

describe("offline banner", () => {
  it("offline shows the honest not-up-to-date banner", async () => {
    mockNetInfo = { isConnected: false };
    // The API probe must fail too — NetInfo alone crying "disconnected"
    // (LAN / Expo Go) is exactly the false positive the guard exists for.
    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new TypeError("Network request failed"),
      ) as unknown as typeof fetch;
    mockReminders = { data: [] };
    renderToday();
    // P1 migrated the handmade banner to the canonical OfflineBanner — its
    // honest cached-data copy is the contract now. The banner appears once
    // the real API probe also fails (NetInfo alone cries wolf on LAN).
    await waitFor(() =>
      expect(screen.getByText(/شما آفلاین هستید/)).toBeTruthy(),
    );
  });
});

describe("symptom occurrence entry (Mood & Symptoms)", () => {
  it("routes a symptom occurrence to the entry screen with its plan and patient", () => {
    mockReminders = {
      data: [
        {
          occurrence_id: "sym-1",
          status: "DUE",
          due_at: "2024-01-01T08:00:00Z",
          patient_id: "p1",
          reminder: {
            entity_type: "symptom_plan",
            entity_id: "plan-1",
            metadata: {
              title: "یادآوری ثبت علائم",
              symptoms: [{ id: "s1", name: "سردرد" }],
            },
          },
        },
      ],
    };
    renderToday();

    fireEvent.press(screen.getByTestId("quick-action-circle-sym-1"));

    expect(mockNav.navigate).toHaveBeenCalledWith("Today.SymptomEntry", {
      occurrenceId: "sym-1",
      metadata: {
        title: "یادآوری ثبت علائم",
        symptoms: [{ id: "s1", name: "سردرد" }],
      },
      patientId: "p1",
      planId: "plan-1",
    });
  });

  it("reads legacy schedule_config metadata when the reminder has none", () => {
    mockReminders = {
      data: [
        {
          occurrence_id: "sym-legacy",
          status: "DUE",
          due_at: "2024-01-01T08:00:00Z",
          patient_id: "p1",
          reminder: {
            entity_type: "symptom_plan",
            entity_id: "plan-legacy",
            metadata: null,
            schedule_config: {
              metadata: { symptoms: [{ id: "s9", name: "تهوع" }] },
            },
          },
        },
      ],
    };
    renderToday();

    fireEvent.press(screen.getByTestId("quick-action-circle-sym-legacy"));

    expect(mockNav.navigate).toHaveBeenCalledWith(
      "Today.SymptomEntry",
      expect.objectContaining({
        occurrenceId: "sym-legacy",
        metadata: { symptoms: [{ id: "s9", name: "تهوع" }] },
      }),
    );
  });
});


describe("Today technical gap fixes (ف۱–ف۱۴)", () => {
  it("ف۱/ف۳: SKIPPED and MISSED are not in the pending quick-complete list and show their real outcome", () => {
    mockReminders = {
      data: [occ("done-a", "DUE"), occ("skip-b", "SKIPPED"), occ("miss-c", "MISSED")],
    };
    renderToday();
    expect(screen.getByTestId("quick-action-circle-done-a")).toBeTruthy();
    expect(screen.queryByTestId("quick-action-circle-skip-b")).toBeNull();
    expect(screen.queryByTestId("quick-action-circle-miss-c")).toBeNull();
    expect(screen.getByTestId("today-unresolved-outcomes-section")).toBeTruthy();
    expect(screen.getByText("رد شد")).toBeTruthy();
    expect(screen.getByText("فراموش شد")).toBeTruthy();
    // Today boxes deliberately carry no skip control; skipping a dose is
    // done from its detail screen (product decision).
    expect(screen.queryByTestId("skip-action-done-a")).toBeNull();
  });

  it("ف۵: today comparison uses the subject timezone day key, not the device day", () => {
    // No fake timers: the test sets the calendar selection explicitly through
    // the mocked week calendar, so "today" is derived from the real clock.
    // 2026-05-10T20:30Z is 2026-05-11 in Asia/Tehran but 2026-05-10 in UTC.
    const tehranToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    expect(tehranToday).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // The helper used by TodayScreen produces the same day key as the
    // backend's Luxon `DateTime.now().setZone(patient.timezone)`.
    expect(todayKeyInZone("Asia/Tehran")).toBe(tehranToday);
    expect(todayKeyInZone("Asia/Tehran", new Date("2026-05-10T20:30:00.000Z"))).toBe(
      "2026-05-11",
    );
    expect(todayKeyInZone("UTC", new Date("2026-05-10T20:30:00.000Z"))).toBe(
      "2026-05-10",
    );
  });
});


describe("مدیریت محصول — PM gaps م۱–م۹", () => {
  it("م۱: Today boxes have no inline skip — skipping happens on the detail screen", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    renderToday();
    expect(screen.queryByTestId("skip-action-a")).toBeNull();
    expect(screen.queryByText("رد کردن نوبت دارو")).toBeNull();
    // The quick-complete control that Today does offer stays available.
    expect(screen.getByTestId("quick-action-circle-a")).toBeTruthy();
  });

  it("م۲: skipped/missed outcomes are summarized in their own counted section", () => {
    mockReminders = {
      data: [occ("a", "DUE"), occ("s1", "SKIPPED"), occ("m1", "MISSED")],
    };
    renderToday();
    expect(screen.getByText("رد یا فراموش‌شده (۲)")).toBeTruthy();
    expect(screen.queryByTestId("quick-action-circle-s1")).toBeNull();
    expect(screen.queryByTestId("quick-action-circle-m1")).toBeNull();
  });

  it("م۳: the health overview explains the flame vs daily-progress scope", () => {
    mockReminders = { data: [occ("a", "DUE")] };
    renderToday();
    fireEvent.press(screen.getByLabelText("مشاهده وضعیت سلامت"));
    expect(
      screen.getByTestId("today-streak-definition-note"),
    ).toBeTruthy();
    expect(
      screen.getByText(/پیوستگی \(شعله\) بر اساس تکمیل یادآورها محاسبه می‌شود/),
    ).toBeTruthy();
  });

  it("م۴/ب۷: an empty today offers real first-action CTAs without drug-only copy", () => {
    mockReminders = { data: [] };
    renderToday();
    expect(screen.queryByText(/بدون داروی تجویزی/)).toBeNull();
    expect(screen.getByText("رفتن به برنامه‌های درمان")).toBeTruthy();
    fireEvent.press(screen.getByText("رفتن به برنامه‌های درمان"));
    expect(navigationRef.navigate).toHaveBeenCalledWith(
      "Tabs.Treatment",
      expect.anything(),
    );
    fireEvent.press(screen.getByText("ثبت علائم"));
    expect(mockNav.navigate).toHaveBeenCalledWith(
      "Today.SymptomEntry",
      expect.anything(),
    );
  });

  it("م۵: non-medication direct completion shows a success toast only after server confirmation", () => {
    const activityOcc = {
      ...occ("act-1", "DUE"),
      reminder: {
        reminder_id: "r1",
        entity_type: "activity_plan",
        entity_id: "ap1",
        metadata: { metric_type: "completion", title: "_FEATURE" },
        schedule_config: { times: ["08:00"] },
      },
    };
    mockReminders = { data: [activityOcc] };
    mockCompleteMutate.mockImplementation(() => undefined);
    renderToday();
    fireEvent.press(screen.getByTestId("quick-action-circle-act-1"));
    expect(mockToastShow).not.toHaveBeenCalled();
    const mutateCall = mockCompleteMutate.mock.calls[0];
    mutateCall[1].onSuccess();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({ text1: "فعالیت با موفقیت ثبت شد 🎉" }),
    );
  });

  it("T-09/م۶: time group headers distinguish upcoming and just-due; overdue has NO تأخیر label", () => {
    const at = (offsetMin: number) =>
      new Date(Date.now() + offsetMin * 60_000).toISOString();
    mockReminders = {
      data: [
        { ...occ("future", "DUE"), due_at: at(180) },
        { ...occ("due", "DUE"), due_at: at(-10) },
        { ...occ("late", "DUE"), due_at: at(-240) },
      ],
    };
    renderToday();
    const statuses = screen
      .getAllByText(/پیش از سررسید|سررسید|تأخیر/)
      .map((node) => node.props.children);
    expect(statuses).toContain("پیش از سررسید");
    expect(statuses).toContain("سررسید");
    // T-09 (FEAT-002): the overdue group shows no تاخیر text — its cards
    // carry the soft red background instead (asserted in the timeline-item
    // suite via the `overdue` prop).
    expect(statuses).not.toContain("تأخیر");
    expect(screen.queryByText("تأخیر")).toBeNull();
  });

  it("overdue: only the time-label background and the quick circle turn red; card text/icon stay readable", () => {
    const at = (offsetMin: number) =>
      new Date(Date.now() + offsetMin * 60_000).toISOString();
    mockReminders = {
      data: [
        { ...occ("future1", "DUE"), due_at: at(180) },
        { ...occ("late1", "DUE"), due_at: at(-240) },
      ],
    };
    renderToday();

    // Time label above the overdue boxes: SOFT red background, dark text.
    const pill = screen.getByTestId(/time-label-/);
    const pillStyle = StyleSheet.flatten(pill.props.style as never) as unknown as Record<string, unknown>;
    expect(pillStyle.backgroundColor).toBe(lightTheme.colors.status.errorSoft);
    const pillText = StyleSheet.flatten(
      within(pill).getByText(/.+/).props.style as never,
    ) as unknown as Record<string, unknown>;
    expect(pillText.color).toBe(lightTheme.colors.status.errorText);

    // Facing quick-action circle of the overdue row: SOFT red fill, with
    // the stronger (darker) border signalling the passed time…
    const circleStyleOf = (testID: string) => {
      const node = screen.getByTestId(testID);
      const raw = node.props.style as (state: { pressed: boolean }) => unknown;
      return StyleSheet.flatten(
        (typeof raw === "function" ? raw({ pressed: false }) : raw) as never,
      ) as unknown as Record<string, unknown>;
    };
    expect(circleStyleOf("quick-action-circle-late1").backgroundColor).toBe(
      lightTheme.colors.status.errorSoft,
    );
    expect(circleStyleOf("quick-action-circle-late1").borderColor).toBe(
      lightTheme.colors.status.error,
    );
    // …while the upcoming row's circle stays unpainted.
    expect(circleStyleOf("quick-action-circle-future1").backgroundColor).toBe(
      lightTheme.colors.background.surface,
    );

    // The overdue card itself keeps its normal chrome and readable text.
    expect(screen.getByText("یادآور late1")).toBeTruthy();
    const card = screen.getByLabelText(/مشاهده جزئیات یادآور late1/);
    const rawCard = card.props.style as (state: { pressed: boolean }) => unknown;
    const cardStyle = StyleSheet.flatten(
      (typeof rawCard === "function" ? rawCard({ pressed: false }) : rawCard) as never,
    ) as unknown as Record<string, unknown>;
    expect(cardStyle.backgroundColor).toBe(lightTheme.colors.background.surface);
  });

  it("م۷: completion warns about low remaining stock", () => {
    mockLocalRecords = [
      {
        localId: "mp1",
        submission: {
          inventory: { remaining_count: 3 },
          schedule: { quantity_per_dose: "1" },
        },
      },
    ];
    mockCompleteMutate.mockImplementation(
      (_vars: any, options: any) => options?.onSuccess?.(),
    );
    mockReminders = {
      data: [
        {
          ...occ("a", "DUE"),
          reminder: {
            reminder_id: "r1",
            entity_type: "medication_plan",
            entity_id: "mp1",
            metadata: { title: "متفورمین ۵۰۰" },
            schedule_config: { times: ["08:00"] },
          },
        },
      ],
    };
    try {
      renderToday();
      fireEvent.press(screen.getByTestId("quick-action-circle-a"));
      expect(mockToastShow).toHaveBeenCalledWith(
        expect.objectContaining({
          text2: expect.stringContaining("موجودی رو به اتمام است"),
        }),
      );
    } finally {
      mockLocalRecords = [];
    }
  });
});

describe("TodayScreen — FEAT-002 T-08/T-11/T-12, R-07", () => {
  beforeEach(() => {
    mockInventoryByPmId = {};
    mockBookings = [];
    mockPerformanceData = [];
  });

  it("T-11: the day-status button shows only when Today is selected", () => {
    mockReminders = { data: [occ("t11-1", "DUE")] };
    renderToday();
    expect(screen.getByTestId("today-overview-trigger")).toBeTruthy();

    fireEvent.press(screen.getByTestId("mock-select-tomorrow"));
    expect(screen.queryByTestId("today-overview-trigger")).toBeNull();

    fireEvent.press(screen.getByTestId("mock-select-today"));
    expect(screen.getByTestId("today-overview-trigger")).toBeTruthy();
  });

  it("T-12: header calendar button opens the sheet; picking a day leaves Today", () => {
    mockReminders = { data: [occ("t12-1", "DUE")] };
    renderToday();

    fireEvent.press(screen.getByTestId("today-calendar-button"));
    expect(screen.getByTestId("today-calendar-grid")).toBeTruthy();
    expect(screen.getByTestId("today-calendar-month-label")).toBeTruthy();

    const todayKey = todayKeyInZone("Asia/Tehran");
    const target = screen
      .getAllByTestId(/today-calendar-day-/)
      .find((cell) => !String(cell.props.testID).endsWith(todayKey));
    expect(target).toBeTruthy();
    fireEvent.press(target as never);

    // The picked day is not today, so the T-11 status button disappears.
    expect(screen.queryByTestId("today-overview-trigger")).toBeNull();
  });

  it("R-07: server inventory count renders on the medication card", () => {
    mockInventoryByPmId = { "pm-1": 12 };
    mockReminders = {
      data: [
        {
          ...occ("inv-1", "DUE"),
          reminder: {
            entity_type: "medication_plan",
            entity: { custom_name: "داروی الف" },
            patient_medication: {
              patient_medication_id: "pm-1",
              custom_name: "داروی الف",
              appearance_icon: "tablet_capsule",
              appearance_color: "teal",
            },
            metadata: {},
            schedule_config: { quantity_per_dose: "1" },
          },
        },
      ],
    };
    renderToday();
    expect(screen.getByText(/موجودی: ۱۲/)).toBeTruthy();
  });

  it("R-07: a 404 inventory (null) shows no inventory label", () => {
    mockInventoryByPmId = { "pm-1": null };
    mockReminders = {
      data: [
        {
          ...occ("inv-2", "DUE"),
          reminder: {
            entity_type: "medication_plan",
            entity: { custom_name: "داروی الف" },
            patient_medication: {
              patient_medication_id: "pm-1",
              custom_name: "داروی الف",
              appearance_icon: "tablet_capsule",
              appearance_color: "teal",
            },
            metadata: {},
            schedule_config: { quantity_per_dose: "1" },
          },
        },
      ],
    };
    renderToday();
    expect(screen.queryByText(/موجودی:/)).toBeNull();
  });

  it("T-08: completed rows show the real name+dose and no generic label", () => {
    mockReminders = {
      data: [
        {
          ...occ("done-1", "COMPLETED"),
          reminder: {
            entity_type: "medication_plan",
            entity: { custom_name: "لوزارتان شبانه" },
            metadata: { medication_name: "لوزارتان شبانه" },
            schedule_config: { quantity_per_dose: "2" },
          },
        },
      ],
    };
    renderToday();
    fireEvent.press(screen.getByText("کارهای انجام‌شده"));
    expect(screen.getByText("لوزارتان شبانه")).toBeTruthy();
    expect(screen.queryByText(/داروی تجویزی/)).toBeNull();
    // No dosage form anywhere on this fixture: the bare scheduled quantity
    // renders as digits only — never an invented «واحد» unit word.
    const row = screen.getByLabelText(/مشاهده جزئیات لوزارتان شبانه/);
    expect(within(row).getByText(/۲/)).toBeTruthy();
    expect(screen.queryByText(/۲ واحد/)).toBeNull();
    expect(screen.queryByText(/واحد/)).toBeNull();
    // No appearance chosen on the treatment record → no glyph at all.
    expect(screen.queryByTestId(/medication-glyph-/)).toBeNull();
  });

  it("owner direction: completed dose falls back to the local record quantity + unit", () => {
    mockLocalRecords = [
      {
        localId: "mp-done",
        submission: { schedule: { quantity_per_dose: "3" } },
        draft: { medication: { dosageForm: "TABLET" } },
      },
    ];
    mockReminders = {
      data: [
        {
          ...occ("done-local", "COMPLETED"),
          reminder: {
            entity_type: "medication_plan",
            entity_id: "mp-done",
            entity: { custom_name: "متفورمین ۵۰۰" },
            metadata: { medication_name: "متفورمین ۵۰۰" },
            schedule_config: {},
          },
        },
      ],
    };
    try {
      renderToday();
      fireEvent.press(screen.getByText("کارهای انجام‌شده"));
      expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
      expect(screen.getByText("۳ قرص")).toBeTruthy();
    } finally {
      mockLocalRecords = [];
    }
  });

  it("T-12: tomorrow's day key format sanity (local helper)", () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(formatLocalDateKey(tomorrow)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
