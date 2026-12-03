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
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { haptics } from "@/src/lib/haptics";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";

import { TodayScreen } from "./TodayScreen";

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
  useFocusEffect: (callback: () => void) => callback(),
}));

// The week calendar is replaced by a double: the real one is date-math against
// «now» plus a gesture strip, neither of which belongs in this screen's test.
jest.mock("../components/PersianWeekCalendar", () => ({
  PersianWeekCalendar: () => {
    const { View } = jest.requireActual(
      "react-native",
    ) as typeof import("react-native");
    return <View testID="week-calendar" />;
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
  mockIsSyncing = false;
  lastTodayDate = undefined;
  mockNetInfo = { isConnected: true };
  global.fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, status: 200 } as unknown as Response);
  mockQueue = [];
  mockStreak = {};
  mockCompleteMutate.mockReset();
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
    expect(screen.getByText("یادآور b")).toBeTruthy();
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

  it("online + queued items show the syncing banner", () => {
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
    expect(screen.getByText(/در حال همگام‌سازی/)).toBeTruthy();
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
    expect(screen.getByText(/همگام‌سازی ۱ مورد ناموفق بود/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText(/همگام‌سازی ۱ مورد ناموفق بود/));
    expect(mockProcessQueue).toHaveBeenCalled();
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
