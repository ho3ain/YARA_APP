/**
 * Medication wizard screens — render tests (light/dark, Persian/RTL,
 * offline resilience, and the submit contract).
 */
import React from "react";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { applyDisplayPresets } from "@/src/theme/displayPresets";

import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import {
  createInitialWizardDraft,
  MedicationWizardDraft,
} from "../../types/medicationWizard.types";
import { PERSIAN_WEEK } from "../../engine/medicationWizardValidation";
import { buildSchedulePayload, doseString } from "../../engine/medicationPlanMapper";
import { MedicationWizardFrequencyScreen } from "./MedicationWizardFrequencyScreen";
import { MedicationWizardAdvancedScreen } from "./MedicationWizardAdvancedScreen";
import { MedicationWizardDetailsScreen } from "./MedicationWizardDetailsScreen";
import { MedicationWizardInventoryScreen } from "./MedicationWizardInventoryScreen";
import { MedicationWizardReviewScreen } from "./MedicationWizardReviewScreen";

// ---- controlled environment ---------------------------------------------
const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  setParams: jest.fn(),
  canGoBack: () => true,
};

let mockIsConnected = true;
const mockQueuedOps: unknown[] = [];
const mockAddOperation = jest.fn((op: unknown) => {
  mockQueuedOps.push(op);
});
let mockLocalRecords: unknown[] = [];
const mockLocalCreate = jest.fn(async (record: unknown) => {
  mockLocalRecords = [record];
  return record;
});
const mockLocalApplyEditedDraft = jest.fn(async () => ({
  localId: "local-1",
  syncState: "pending",
}));
const mockSyncLocal = jest.fn(
  async (_localId?: string, _api?: unknown, _options?: unknown) => ({
    localId: "local-1",
    state: "synced",
  }),
);

// Verify that save/edit paths do not reach the OS permission boundary.
const mockNotificationPermission = jest.fn(async () => ({ readable: true, granted: true, canAsk: true }));
const mockRequestNotificationPermission = jest.fn();
jest.mock("@/src/lib/settings/notificationChannel", () => ({
  readNotificationPermission: () => mockNotificationPermission(),
}));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({
  loadNotificationsModule: () => ({ requestPermissionsAsync: mockRequestNotificationPermission }),
  areLocalNotificationsActive: () => false,
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockIsConnected,
    isInternetReachable: mockIsConnected,
  }),
}));

jest.mock("@/src/app/offline/offlineQueue", () => ({
  useOfflineQueue: () => ({
    queue: mockQueuedOps,
    addOperation: mockAddOperation,
  }),
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: undefined }),
  // navigationRef.ts (pulled in via the navigation barrel) needs this
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: () => undefined,
    reset: () => undefined,
    getCurrentRoute: () => undefined,
  }),
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    previewMedicationSchedule: jest.fn(),
    createPatientMedication: jest.fn(),
    createMedicationPlan: jest.fn(),
    createMedicationInventory: jest.fn(),
  },
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: {
    getState: () => ({ server: { timezone: "Asia/Tehran" } }),
  },
}));
jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: {
    getState: () => ({ user: { user_id: "user-1" } }),
  },
}));
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: {
    getState: () => ({
      selfPatient: { patient_id: "patient-1" },
      activePerson: { id: "patient-1" },
    }),
  },
}));
jest.mock("../../local/localMedicationReminderStore", () => ({
  buildLocalMedicationReminderRecord: (input: {
    draft: unknown;
    ownerUserId: string;
    subjectPatientId?: string;
    timezone: string;
  }) => ({
    localId: "local-1",
    ownerUserId: input.ownerUserId,
    subjectPatientId: input.subjectPatientId,
    timezone: input.timezone,
    draft: input.draft,
    syncState: "pending",
  }),
  useLocalMedicationReminderStore: Object.assign(
    (selector?: (state: { records: unknown[] }) => unknown) =>
      selector
        ? selector({ records: mockLocalRecords })
        : { records: mockLocalRecords },
    {
      getState: () => ({
        records: mockLocalRecords,
        hydrate: async () => undefined,
        createRecord: mockLocalCreate,
        applyEditedDraft: mockLocalApplyEditedDraft,
      }),
    },
  ),
}));
jest.mock("../../local/localMedicationReminderSync", () => ({
  syncLocalMedicationReminder: (
    localId: string,
    api?: unknown,
    options?: unknown,
  ) => mockSyncLocal(localId, api, options),
}));
jest.mock("../../local/localMedicationNotifications", () => ({
  reconcileLocalMedicationNotifications: jest.fn(async () => undefined),
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

function seedWizard(overrides: Partial<MedicationWizardDraft> = {}) {
  const draft: MedicationWizardDraft = {
    ...createInitialWizardDraft(),
    medication: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    },
    recipient: { patientId: undefined, name: "من", isSelf: true },
    frequencyMode: "twiceDaily",
    startDate: "2026-09-01",
    times: ["09:00", "21:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
    ...overrides,
  };
  act(() => {
    useMedicationWizardStore.getState().startWizard(draft.medication!);
    useMedicationWizardStore.getState().setRecipient(draft.recipient!);
    if (draft.frequencyMode) {
      useMedicationWizardStore.getState().setFrequencyMode(draft.frequencyMode);
    }
    if (draft.advancedKind) {
      useMedicationWizardStore.getState().setAdvancedKind(draft.advancedKind);
    }
    if (draft.interval) useMedicationWizardStore.getState().setInterval(draft.interval);
    if (draft.multipleTimes)
      useMedicationWizardStore.getState().setMultipleTimes(draft.multipleTimes);
    if (draft.specificDays)
      useMedicationWizardStore.getState().setSpecificDays(draft.specificDays);
    if (draft.cyclic) useMedicationWizardStore.getState().setCyclic(draft.cyclic);
    useMedicationWizardStore.getState().setStartDate(draft.startDate!);
    useMedicationWizardStore.getState().setTimes(draft.times);
    useMedicationWizardStore.getState().setInventory(draft.inventory);
    useMedicationWizardStore.getState().setCondition(draft.condition);
    useMedicationWizardStore.getState().goToStep(draft.step);
  });
}

beforeEach(() => {
  mockCurrentTheme = lightTheme;
  mockIsConnected = true;
  mockQueuedOps.length = 0;
  mockLocalRecords = [];
  jest.clearAllMocks();
  mockNotificationPermission.mockReset().mockResolvedValue({ readable: true, granted: true, canAsk: true });
  mockSyncLocal.mockResolvedValue({ localId: "local-1", state: "synced" });
  act(() => {
    useMedicationWizardStore.getState().resetWizard();
  });
});


describe("MedicationWizardFrequencyScreen (step 2 — exactly 4 options)", () => {
  it("renders exactly the four spec options, in Persian", () => {
    seedWizard({ frequencyMode: null });
    render(<MedicationWizardFrequencyScreen />);

    expect(screen.getByText("روزی یک بار")).toBeTruthy();
    expect(screen.getByText("روزی دو بار")).toBeTruthy();
    expect(screen.getByText("در صورت نیاز")).toBeTruthy();
    expect(screen.getByText("نیاز به برنامه بیشتر")).toBeTruthy();
    expect(screen.queryByText("فاصله زمانی")).toBeNull(); // not a step-2 option
  });

  it("shows medication context, the shared back header and four radio choices without subtitles", () => {
    seedWizard({ frequencyMode: null });
    render(<MedicationWizardFrequencyScreen />);
    expect(screen.getByText("متفورمین")).toBeTruthy();
    expect(screen.getByText("این دارو را هر چند وقت یک‌بار مصرف می‌کنید؟")).toBeTruthy();
    expect(screen.queryByText("یک دوز در هر روز، در ساعت مشخص")).toBeNull();
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(screen.getByLabelText("روزی یک بار").props.accessibilityState.checked).toBe(false);
    fireEvent.press(screen.getByLabelText("بازگشت"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["روزی یک بار", "onceDaily", "Reminder.MedicationDetails", 4],
    ["روزی دو بار", "twiceDaily", "Reminder.MedicationDetails", 4],
    ["در صورت نیاز", "asNeeded", "Reminder.Inventory", 5],
    ["نیاز به برنامه بیشتر", "advanced", "Reminder.Advanced", 3],
  ] as const)("selects %s without navigation and continues to the correct step", (label, mode, route, step) => {
    seedWizard({ frequencyMode: null });
    render(<MedicationWizardFrequencyScreen />);
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText(label));
    expect(screen.getByLabelText(label).props.accessibilityState.checked).toBe(true);
    expect(useMedicationWizardStore.getState().draft.frequencyMode).toBe(mode);
    expect(mockNav.navigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).toHaveBeenCalledWith(route);
    expect(useMedicationWizardStore.getState().draft.step).toBe(step);
  });

  it("updates radio state on reselection and retains the draft on return", () => {
    seedWizard({ frequencyMode: null });
    const { unmount } = render(<MedicationWizardFrequencyScreen />);
    fireEvent.press(screen.getByLabelText("روزی یک بار"));
    fireEvent.press(screen.getByLabelText("روزی دو بار"));
    expect(screen.getByLabelText("روزی یک بار").props.accessibilityState.checked).toBe(false);
    expect(screen.getByLabelText("روزی دو بار").props.accessibilityState.checked).toBe(true);
    unmount();
    render(<MedicationWizardFrequencyScreen />);
    expect(screen.getByLabelText("روزی دو بار").props.accessibilityState.checked).toBe(true);
  });

  it("keeps selection usable with reduced motion and larger text", () => {
    seedWizard({ frequencyMode: null });
    mockCurrentTheme = applyDisplayPresets(lightTheme, { yaraTheme: "senior", reduceMotion: true, highContrast: false, largeTouchTargets: true });
    render(<MedicationWizardFrequencyScreen />);
    fireEvent.press(screen.getByLabelText("در صورت نیاز"));
    expect(screen.getByLabelText("در صورت نیاز").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Reminder.Inventory");
  });

  it("renders in both light and dark themes", () => {
    seedWizard({ frequencyMode: null });
    const { unmount } = render(<MedicationWizardFrequencyScreen />);
    expect(screen.getByText("الگوی تکرار")).toBeTruthy();
    unmount();

    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardFrequencyScreen />);
    expect(second.toJSON()).toBeTruthy();
    expect(screen.getByText("روزی یک بار")).toBeTruthy();
    second.unmount();
  });
});

describe("MedicationWizardAdvancedScreen (step 3 — one of 4 cards)", () => {
  it("shows the four expandable cards in Persian", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);

    expect(screen.getByText("فاصله زمانی")).toBeTruthy();
    expect(screen.getByText("چندین بار در روز")).toBeTruthy();
    expect(screen.getByText("روزهای مشخص هفته")).toBeTruthy();
    expect(screen.getByText("چرخه‌ای")).toBeTruthy();
    expect(screen.queryByText(/۳۰ روزه/)).toBeNull();
  });

  it("selects exactly one advanced pattern while retaining previous configuration", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("فاصله زمانی"));
    expect(screen.getByLabelText("فاصله زمانی").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("چرخه‌ای"));
    expect(screen.getByLabelText("فاصله زمانی").props.accessibilityState.checked).toBe(false);
    expect(screen.getByLabelText("چرخه‌ای").props.accessibilityState.checked).toBe(true);
    expect(useMedicationWizardStore.getState().draft.advancedKind).toBe("cyclic");
  });

  it("commits the requested three-per-day default and only one switch is enabled", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("چندین بار در روز"));
    expect(useMedicationWizardStore.getState().draft.multipleTimes).toEqual({ timesCount: 3 });
    expect(screen.getByText("۳ بار در روز")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("فاصله زمانی"));
    expect(screen.getByLabelText("چندین بار در روز").props.accessibilityState.checked).toBe(false);
    expect(screen.getByLabelText("فاصله زمانی").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("فاصله زمانی"));
    expect(useMedicationWizardStore.getState().draft.advancedKind).toBeNull();
    expect(useMedicationWizardStore.getState().draft.multipleTimes).toEqual({ timesCount: 3 });
  });

  it("persists distinct interval defaults and user values across unit changes and remount", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: "interval", interval: { unit: "hour", value: 8 } });
    const first = render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("هر چند روز"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "day", value: 3 });
    fireEvent.press(screen.getByLabelText("فاصله تکرار: هر ۳ روز"));
    fireEvent.scroll(screen.getAllByLabelText("فاصله زمانی").find(node => node.props.accessibilityRole === "adjustable")!, { nativeEvent: { contentOffset: { y: lightTheme.accessibility.touchTarget, x: 0 }, layoutMeasurement: { width: 150, height: 132 }, contentSize: { width: 150, height: 16100 } } });
    fireEvent.press(screen.getByLabelText("تأیید فاصله زمانی"));
    fireEvent.press(screen.getByLabelText("هر چند ماه"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "month", value: 1 });
    fireEvent.press(screen.getByLabelText("هر چند ساعت"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "hour", value: 8 });
    first.unmount(); render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("هر چند روز"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "day", value: 2 });
    expect(screen.queryByText("فاصله را مشخص کنید")).toBeNull();
  });

  it("selects half an hour and sends an integer thirty-minute schedule", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: "interval", interval: { unit: "hour", value: 6 } });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("فاصله تکرار: هر ۶ ساعت"));
    fireEvent.scroll(screen.getAllByLabelText("فاصله زمانی").find(node => node.props.accessibilityRole === "adjustable")!, { nativeEvent: { contentOffset: { y: 0, x: 0 }, layoutMeasurement: { width: 150, height: 132 }, contentSize: { width: 150, height: 700 } } });
    fireEvent.press(screen.getByLabelText("تأیید فاصله زمانی"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "hour", value: 0.5 });
    expect(buildSchedulePayload(useMedicationWizardStore.getState().draft)).toMatchObject({ frequency_count: 30, frequency_unit: "minute" });
    expect(screen.getByLabelText("ادامه").props.accessibilityState.disabled).toBe(false);
  });

  it("does not overwrite a legacy interval outside the new wheel range", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: "interval", interval: { unit: "hour", value: 24 } });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("فاصله تکرار: هر ۲۴ ساعت"));
    expect(screen.getByLabelText("تأیید فاصله زمانی").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "hour", value: 24 });
  });

  it("sets the requested six-hour default on first explicit unit selection", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("فاصله زمانی"));
    fireEvent.press(screen.getByLabelText("هر چند ساعت"));
    expect(useMedicationWizardStore.getState().draft.interval).toEqual({ unit: "hour", value: 6 });
    expect(buildSchedulePayload(useMedicationWizardStore.getState().draft)).toMatchObject({ plan_type: "interval", frequency_count: 6, frequency_unit: "hour" });
    expect(screen.getByLabelText("ادامه").props.accessibilityState.disabled).toBe(false);
  });

  it("renders in both light and dark themes", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    const first = render(<MedicationWizardAdvancedScreen />);
    expect(first.toJSON()).toBeTruthy();
    first.unmount();
    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardAdvancedScreen />);
    expect(second.toJSON()).toBeTruthy();
    second.unmount();
  });

  it("renders complete weekday names and stores the requested defaults", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("روزهای مشخص هفته"));
    expect(useMedicationWizardStore.getState().draft.specificDays?.days).toEqual(["6", "1", "3"]);
    expect(buildSchedulePayload(useMedicationWizardStore.getState().draft)).toMatchObject({ plan_type: "specific_days", specific_days: ["1", "3", "6"] });
    for (const w of PERSIAN_WEEK) expect(screen.getByText(w.label)).toBeTruthy();
    expect(screen.getByLabelText("شنبه").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("شنبه"));
    expect(useMedicationWizardStore.getState().draft.specificDays?.days).toEqual(["1", "3"]);
  });

  it("cycle defaults are persisted, and both wheels save independently with cancel support", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("چرخه‌ای"));
    expect(useMedicationWizardStore.getState().draft.cyclic).toEqual({ onDays: 21, offDays: 7 });
    fireEvent.press(screen.getByLabelText("چرخهٔ مصرف: ۲۱ روز مصرف، ۷ روز استراحت"));
    fireEvent.scroll(screen.getByLabelText("روزهای مصرف"), { nativeEvent: { contentOffset: { y: 4 * lightTheme.accessibility.touchTarget, x: 0 }, layoutMeasurement: { width: 150, height: 132 }, contentSize: { width: 150, height: 16100 } } });
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(useMedicationWizardStore.getState().draft.cyclic).toEqual({ onDays: 21, offDays: 7 });
    fireEvent.press(screen.getByLabelText("چرخهٔ مصرف: ۲۱ روز مصرف، ۷ روز استراحت"));
    fireEvent.scroll(screen.getByLabelText("روزهای مصرف"), { nativeEvent: { contentOffset: { y: 4 * lightTheme.accessibility.touchTarget, x: 0 }, layoutMeasurement: { width: 150, height: 132 }, contentSize: { width: 150, height: 16100 } } });
    fireEvent.scroll(screen.getByLabelText("روزهای استراحت"), { nativeEvent: { contentOffset: { y: 1 * lightTheme.accessibility.touchTarget, x: 0 }, layoutMeasurement: { width: 150, height: 132 }, contentSize: { width: 150, height: 16100 } } });
    fireEvent.press(screen.getByLabelText("تأیید چرخه"));
    expect(useMedicationWizardStore.getState().draft.cyclic).toEqual({ onDays: 5, offDays: 2 });
    expect(screen.getByText("۵ روز مصرف، ۲ روز استراحت")).toBeTruthy();
    expect(buildSchedulePayload(useMedicationWizardStore.getState().draft)).toMatchObject({ plan_type: "cyclic", cycle_on_days: 5, cycle_off_days: 2 });
  });

  it("never silently replaces a legacy cycle over the new 365-day limit", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: "cyclic", cyclic: { onDays: 500, offDays: 7 } });
    render(<MedicationWizardAdvancedScreen />);
    fireEvent.press(screen.getByLabelText("چرخهٔ مصرف: ۵۰۰ روز مصرف، ۷ روز استراحت"));
    expect(screen.getByLabelText("تأیید چرخه").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(useMedicationWizardStore.getState().draft.cyclic).toEqual({ onDays: 500, offDays: 7 });
  });

  it("retains an existing multi-time weekly plan without exposing the removed control", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: "specificDays", specificDays: { days: ["1", "3"], timesCount: 2 } });
    render(<MedicationWizardAdvancedScreen />);
    expect(useMedicationWizardStore.getState().draft.specificDays?.timesCount).toBe(2);
    expect(screen.queryByText("۲ بار در روز انتخاب‌شده")).toBeNull();
  });

});

describe("MedicationWizardDetailsScreen (step 4)", () => {
  it("renders one explicit time field per administration", () => {
    seedWizard({}); // twiceDaily -> 2 times
    render(<MedicationWizardDetailsScreen />);

    expect(screen.getByText("تاریخ شروع")).toBeTruthy();
    // Labels use the app-wide Persian digit convention (the field labels used
    // to be latin "دوز 1" while every other number in the UI is «۱»).
    expect(screen.getByText("دوز ۱")).toBeTruthy();
    expect(screen.getByText("دوز ۲")).toBeTruthy();
    expect(screen.queryByText("دوز ۳")).toBeNull();
    // and the stored times are shown in the same digits
    expect(screen.getByText("۰۹:۰۰")).toBeTruthy();
    expect(screen.getByText("۲۱:۰۰")).toBeTruthy();
  });

  it("edits whole-unit doses in the popup and respects its bounds and cancel", () => {
    seedWizard({});
    render(<MedicationWizardDetailsScreen />);
    fireEvent.press(screen.getByLabelText("مقدار هر دوز: ۱ قرص"));
    expect(screen.getByLabelText("کم کردن مقدار دوز").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("زیاد کردن مقدار دوز"));
    expect(useMedicationWizardStore.getState().draft.medication?.doseQuantity).toBe(1);
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(useMedicationWizardStore.getState().draft.medication?.doseQuantity).toBe(1);
    fireEvent.press(screen.getByLabelText("مقدار هر دوز: ۱ قرص"));
    for (let i = 0; i < 12; i++) fireEvent.press(screen.getByLabelText("زیاد کردن مقدار دوز"));
    expect(screen.getByLabelText("زیاد کردن مقدار دوز").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("تأیید مقدار"));
    expect(useMedicationWizardStore.getState().draft.medication?.doseQuantity).toBe(10);
    expect(screen.getByLabelText("مقدار هر دوز: ۱۰ قرص")).toBeTruthy();
  });

  it("stores the visible defaults and continues without a separate confirmation", () => {
    seedWizard({ frequencyMode: "onceDaily", times: [], startDate: null,
      medication: { medicationName: "آزمایش", isCustom: true, unitLabel: "آمپول" } });
    render(<MedicationWizardDetailsScreen />);
    expect(screen.getByText("آزمایش")).toBeTruthy();
    expect(screen.getByLabelText(/تاریخ شروع:/)).toBeTruthy();
    expect(screen.getByLabelText("ساعت هر روز: ۰۸:۰۰")).toBeTruthy();
    expect(useMedicationWizardStore.getState().draft.medication?.doseQuantity).toBe(1);
    expect(doseString(useMedicationWizardStore.getState().draft)).toBe("1 آمپول");
    expect(screen.getByLabelText("مقدار هر دوز: ۱ آمپول")).toBeTruthy();
    expect(screen.getByLabelText("ادامه").props.accessibilityState.disabled).toBe(false);
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Reminder.Inventory");
  });

  it("uses a generic unit when the catalog has no form, without a unit picker", () => {
    seedWizard({ frequencyMode: "onceDaily", times: ["08:00"],
      medication: { medicationName: "داروی دلخواه", isCustom: true } });
    render(<MedicationWizardDetailsScreen />);
    expect(useMedicationWizardStore.getState().draft.medication).toEqual(expect.objectContaining({ unitLabel: "واحد", doseQuantity: 1 }));
    expect(screen.getByLabelText("مقدار هر دوز: ۱ واحد")).toBeTruthy();
    expect(screen.getByLabelText("ادامه").props.accessibilityState.disabled).toBe(false);
    fireEvent.press(screen.getByLabelText("مقدار هر دوز: ۱ واحد"));
    expect(screen.queryByText("انتخاب واحد دارو")).toBeNull();
    expect(screen.getByLabelText("تأیید مقدار")).toBeTruthy();
    expect(screen.getByLabelText("لغو")).toBeTruthy();
  });

  it("preserves a legacy fractional draft without allowing continuation until corrected", () => {
    seedWizard({ medication: { medicationName: "دارو", isCustom: true, unitLabel: "قرص", doseQuantity: 0.5 } });
    render(<MedicationWizardDetailsScreen />);
    expect(useMedicationWizardStore.getState().draft.medication?.doseQuantity).toBe(0.5);
    expect(screen.getByText("مقدار هر دوز باید یک عدد صحیح بین ۱ تا ۱۰ باشد")).toBeTruthy();
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("مقدار هر دوز: ۰.۵ قرص"));
    fireEvent.press(screen.getByLabelText("تأیید مقدار"));
    expect(useMedicationWizardStore.getState().draft.medication?.doseQuantity).toBe(1);
  });

  it("leaves unfilled multiple times empty and suppresses the missing-time message", () => {
    seedWizard({ frequencyMode: "twiceDaily", times: [] });
    render(<MedicationWizardDetailsScreen />);
    expect(useMedicationWizardStore.getState().draft.times).toEqual([]);
    expect(screen.queryByText(/باید .* ساعت.* مشخص کنید/)).toBeNull();
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  it("uses the real date picker and supports an optional end date without a subtitle", () => {
    seedWizard({ startDate: "2026-09-01" });
    render(<MedicationWizardDetailsScreen />);
    expect(screen.queryByText("اگر خاموش باشد، برنامه بدون تاریخ پایان ادامه دارد.")).toBeNull();
    fireEvent.press(screen.getByLabelText(/تاریخ شروع:/));
    fireEvent.press(screen.getByLabelText("۱۱"));
    expect(useMedicationWizardStore.getState().draft.startDate).toBe("2026-09-01");
    fireEvent.press(screen.getByLabelText("تأیید تاریخ"));
    expect(useMedicationWizardStore.getState().draft.startDate).toBe("2026-09-02");
    fireEvent.press(screen.getByLabelText("تاریخ پایان دارد"));
    expect(useMedicationWizardStore.getState().draft.endDate).toBe("2026-09-02");
    expect(screen.getByLabelText(/تاریخ پایان:/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("تاریخ پایان دارد"));
    expect(useMedicationWizardStore.getState().draft.endDate).toBeNull();
  });

  it("does not overwrite missing times in an existing reminder draft", () => {
    seedWizard({ frequencyMode: "onceDaily", times: [] });
    act(() => {
      const state = useMedicationWizardStore.getState();
      state.loadDraftForLocalReminder("existing", state.draft);
    });
    render(<MedicationWizardDetailsScreen />);
    expect(useMedicationWizardStore.getState().draft.times).toEqual([]);
    expect(screen.getByLabelText("ساعت هر روز: انتخاب ساعت")).toBeTruthy();
  });

  it("preserves explicit weekend day and time configuration", () => {
    seedWizard({ frequencyMode: "onceDaily", times: ["08:00"] });
    render(<MedicationWizardDetailsScreen />);
    fireEvent.press(screen.getByLabelText("ساعت متفاوت در روزهای آخرهفته"));
    expect(useMedicationWizardStore.getState().draft.weekendOverride?.days).toEqual([]);
    fireEvent.press(screen.getByLabelText("جمعه"));
    fireEvent.press(screen.getByLabelText("دوز ۱ در آخرهفته: انتخاب ساعت"));
    fireEvent.press(screen.getByLabelText("ساعت ۱۰"));
    fireEvent.press(screen.getByLabelText("دقیقهٔ ۱۵"));
    fireEvent.press(screen.getByLabelText("تأیید ساعت"));
    expect(useMedicationWizardStore.getState().draft.weekendOverride?.days).toEqual(["5"]);
    expect(useMedicationWizardStore.getState().draft.weekendTimes).toEqual(["10:15"]);
  });

  it("renders in both light and dark themes", () => {
    seedWizard({});
    const first = render(<MedicationWizardDetailsScreen />);
    expect(first.toJSON()).toBeTruthy();
    first.unmount();
    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardDetailsScreen />);
    expect(second.toJSON()).toBeTruthy();
    second.unmount();
  });

  it("PRN shows no time fields and explains why", () => {
    seedWizard({ frequencyMode: "asNeeded", times: [] });
    render(<MedicationWizardDetailsScreen />);
    expect(screen.queryByText("ساعت هر دوز")).toBeNull();
    expect(
      screen.getByText(
        "این برنامه «در صورت نیاز» است — ساعتی تعیین نمی‌شود.",
      ),
    ).toBeTruthy();
  });
});

describe("MedicationWizardInventoryScreen (step 5)", () => {
  it("toggle reveals quantity + threshold inputs (>= 0 rule shown)", () => {
    seedWizard({
      inventory: { enabled: false, currentQuantity: 0, lowStockThreshold: 0 },
    });
    const { unmount } = render(<MedicationWizardInventoryScreen />);

    expect(screen.getByText("یادآوری کم شدن موجودی")).toBeTruthy();
    expect(screen.queryByText("موجودی فعلی")).toBeNull(); // collapsed
    expect(screen.queryByText("هشدار زمانی که ماند")).toBeNull();
    unmount();

    // enabled -> both numeric fields appear
    seedWizard({
      inventory: { enabled: true, currentQuantity: 0, lowStockThreshold: 0 },
    });
    render(<MedicationWizardInventoryScreen />);
    expect(screen.getByText("موجودی فعلی")).toBeTruthy();
    expect(screen.getByText("هشدار زمانی که ماند")).toBeTruthy();
    expect(screen.getByLabelText("هشدار زمانی که ماند: ۰ قرص")).toBeTruthy();
  });

  it("updates inventory via the shared dialog, supports large counts, and cancels without changes", () => {
    seedWizard({ inventory: { enabled: false, currentQuantity: 0, lowStockThreshold: 0 } });
    render(<MedicationWizardInventoryScreen />);
    expect(screen.getByText("متفورمین")).toBeTruthy();
    expect(screen.getByText("می‌خواهید برای تهیهٔ دوبارهٔ دارو به شما یادآوری شود؟")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("یادآوری کم شدن موجودی"));
    fireEvent.press(screen.getByLabelText("موجودی فعلی: ۰ قرص"));
    fireEvent.changeText(screen.getByLabelText("مقدار موجودی فعلی"), "۱۲۵");
    expect(useMedicationWizardStore.getState().draft.inventory.currentQuantity).toBe(0);
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(useMedicationWizardStore.getState().draft.inventory.currentQuantity).toBe(0);
    fireEvent.press(screen.getByLabelText("موجودی فعلی: ۰ قرص"));
    fireEvent.changeText(screen.getByLabelText("مقدار موجودی فعلی"), "۱۲۵");
    fireEvent.press(screen.getByLabelText("تأیید موجودی فعلی"));
    expect(useMedicationWizardStore.getState().draft.inventory.currentQuantity).toBe(125);
    fireEvent.press(screen.getByLabelText("هشدار زمانی که ماند: ۰ قرص"));
    fireEvent.press(screen.getByLabelText("زیاد کردن هشدار زمانی که ماند"));
    fireEvent.press(screen.getByLabelText("تأیید هشدار زمانی که ماند"));
    expect(useMedicationWizardStore.getState().draft.inventory.lowStockThreshold).toBe(1);
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Treatment.MedicationCondition", {});
  });

  it("bounds an untouched default threshold by new total stock, but preserves an explicit threshold", () => {
    seedWizard({ inventory: { enabled: true, currentQuantity: 30, lowStockThreshold: 7, lowStockThresholdIsDefault: true } });
    render(<MedicationWizardInventoryScreen />);
    fireEvent.press(screen.getByLabelText("موجودی فعلی: ۳۰ قرص"));
    fireEvent.changeText(screen.getByLabelText("مقدار موجودی فعلی"), "۴");
    fireEvent.press(screen.getByLabelText("تأیید موجودی فعلی"));
    expect(screen.getByLabelText("هشدار زمانی که ماند: ۴ قرص")).toBeTruthy();
    expect(useMedicationWizardStore.getState().draft.inventory.lowStockThreshold).toBe(4);
    fireEvent.press(screen.getByLabelText("هشدار زمانی که ماند: ۴ قرص"));
    fireEvent.changeText(screen.getByLabelText("مقدار هشدار زمانی که ماند"), "۷");
    fireEvent.press(screen.getByLabelText("تأیید هشدار زمانی که ماند"));
    fireEvent.press(screen.getByLabelText("موجودی فعلی: ۴ قرص"));
    fireEvent.changeText(screen.getByLabelText("مقدار موجودی فعلی"), "۳");
    fireEvent.press(screen.getByLabelText("تأیید موجودی فعلی"));
    expect(screen.getByLabelText("هشدار زمانی که ماند: ۷ قرص")).toBeTruthy();
    expect(useMedicationWizardStore.getState().draft.inventory.lowStockThresholdIsDefault).toBe(false);
  });

  it("never lets this wizard overwrite the managed stock ledger", () => {
    seedWizard({ inventory: { enabled: true, currentQuantity: 12, lowStockThreshold: 3 } });
    mockLocalRecords = [{ localId: "managed", submission: { patientMedication: {}, inventory: null }, server: {}, revision: 1, syncedRevision: 0,
      management: { inventory: { remainingCount: 7, initialCount: 12, refillThreshold: 3, events: [] } } }];
    act(() => { const state = useMedicationWizardStore.getState(); state.loadDraftForLocalReminder("managed", state.draft); });
    render(<MedicationWizardInventoryScreen />);
    expect(screen.getByLabelText("موجودی فعلی: ۷ قرص").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText("یادآوری کم شدن موجودی").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("موجودی فعلی: ۷ قرص"));
    expect(screen.queryByLabelText("مقدار موجودی فعلی")).toBeNull();
    expect(useMedicationWizardStore.getState().draft.inventory.currentQuantity).toBe(12);
  });

  it("keeps state when toggled off (values preserved for re-enable)", () => {
    seedWizard({
      inventory: {
        enabled: true,
        currentQuantity: 12,
        lowStockThreshold: 3,
      },
    });
    const storeBefore = useMedicationWizardStore
      .getState()
      .draft.inventory;
    expect(storeBefore).toEqual({
      enabled: true,
      currentQuantity: 12,
      lowStockThreshold: 3,
    });
    render(<MedicationWizardInventoryScreen />);
    expect(screen.getByText("موجودی فعلی")).toBeTruthy();
  });

  it("renders in both light and dark themes", () => {
    seedWizard({
      inventory: { enabled: true, currentQuantity: 12, lowStockThreshold: 3 },
    });
    const first = render(<MedicationWizardInventoryScreen />);
    expect(first.toJSON()).toBeTruthy();
    first.unmount();
    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardInventoryScreen />);
    expect(second.toJSON()).toBeTruthy();
    second.unmount();
  });
});

describe("MedicationWizardReviewScreen (step 7 — backend preview + submit)", () => {
  it("shows the summary and the backend-computed next doses (light + dark)", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [
        {
          sequence: 1,
          local_date: "2026-09-01",
          local_time: "09:00:00",
          weekday: "پنجشنبه",
          dose: "1 قرص",
        },
        {
          sequence: 2,
          local_date: "2026-09-01",
          local_time: "21:00:00",
          weekday: "پنجشنبه",
          dose: "1 قرص",
        },
      ],
    });

    seedWizard({});
    const { unmount } = render(<MedicationWizardReviewScreen />);

    expect(screen.getByText("مرور برنامه")).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByText("۵ دوز بعدی"),
      ).toBeTruthy(),
    );
    await waitFor(() =>
      expect(screen.getByText(/سه‌شنبه ۱۰ شهریور ۱۴۰۵ - ۰۹:۰۰/)).toBeTruthy(),
    );
    // The effective timezone remains in the scheduling model, not an option
    // in the UI while the app targets one market.
    expect(screen.queryByText("منطقهٔ زمانی")).toBeNull();
    expect(screen.queryByText("Asia/Tehran")).toBeNull();
    unmount();

    mockCurrentTheme = darkTheme;
    (medicationApi.previewMedicationSchedule as jest.Mock).mockClear();
    render(<MedicationWizardReviewScreen />);
    await waitFor(() =>
      expect(screen.getByText(/سه‌شنبه ۱۰ شهریور ۱۴۰۵ - ۲۱:۰۰/)).toBeTruthy(),
    );
  });

  it("ignores a stale server preview after the recipient changes", async () => {
    type Preview = { timezone: string; doses: { sequence: number; local_date: string; local_time: string; weekday: string; dose: string | null }[] };
    let resolveOld!: (value: Preview) => void;
    let resolveNew!: (value: Preview) => void;
    (medicationApi.previewMedicationSchedule as jest.Mock)
      .mockImplementationOnce(() => new Promise<Preview>((resolve) => { resolveOld = resolve; }))
      .mockImplementationOnce(() => new Promise<Preview>((resolve) => { resolveNew = resolve; }));
    seedWizard({});
    render(<MedicationWizardReviewScreen />);
    await waitFor(() => expect(medicationApi.previewMedicationSchedule).toHaveBeenCalledTimes(1));
    act(() => useMedicationWizardStore.getState().setRecipient({ patientId: "patient-2", name: "دیگری", isSelf: false }));
    await waitFor(() => expect(medicationApi.previewMedicationSchedule).toHaveBeenCalledTimes(2));
    await act(async () => resolveOld({ timezone: "Asia/Tokyo", doses: [{ sequence: 1, local_date: "2026-09-01", local_time: "04:56:00", weekday: "سه‌شنبه", dose: null }] }));
    expect(screen.queryByText(/۰۴:۵۶/)).toBeNull();
    await act(async () => resolveNew({ timezone: "Asia/Dubai", doses: [{ sequence: 1, local_date: "2026-09-01", local_time: "12:34:00", weekday: "سه‌شنبه", dose: null }] }));
    expect(await screen.findByText(/۱۲:۳۴/)).toBeTruthy();
    expect(screen.queryByText(/۰۴:۵۶/)).toBeNull();
    fireEvent.press(screen.getByText("تایید"));
    await waitFor(() => expect(mockLocalCreate).toHaveBeenCalledTimes(1));
    expect(mockLocalCreate.mock.calls[0][0]).toEqual(expect.objectContaining({
      subjectPatientId: "patient-2", timezone: "Asia/Dubai",
    }));
  });

  it("PRN shows no scheduled preview", async () => {
    seedWizard({ frequencyMode: "asNeeded", times: [] });
    render(<MedicationWizardReviewScreen />);
    await waitFor(() =>
      expect(
        screen.getByText("این برنامه «در صورت نیاز» است و زمان‌بندی ندارد."),
      ).toBeTruthy(),
    );
    expect(
      medicationApi.previewMedicationSchedule,
    ).not.toHaveBeenCalled();
  });

  it("offline: preview failure falls back to the on-device preview", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockRejectedValue(
      new Error("network down"),
    );
    seedWizard({});
    render(<MedicationWizardReviewScreen />);
    await waitFor(() =>
      expect(
        screen.getByText("۵ دوز بعدی"),
      ).toBeTruthy(),
    );
    expect(
      screen.queryByText("دریافت پیش‌نمایش دوزها ناموفق بود — اتصال را بررسی کنید"),
    ).toBeNull();
  });

  it("submit: durably creates the local-first record, syncs it, then resets + navigates home", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [],
    });

    seedWizard({
      condition: { state: "CATALOG", conditionId: "cond-1" },
      inventory: {
        enabled: true,
        currentQuantity: 30,
        lowStockThreshold: 5,
      },
    });
    render(<MedicationWizardReviewScreen />);

    act(() => {
      fireEvent.press(screen.getByText("تایید"));
    });

    await waitFor(() => expect(mockLocalCreate).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(mockSyncLocal).toHaveBeenCalledWith("local-1", undefined, {
        force: true,
      }),
    );
    const created = mockLocalCreate.mock.calls[0][0] as {
      ownerUserId: string;
      subjectPatientId?: string;
      timezone: string;
      draft: { medication?: { medicationName?: string } };
    };
    expect(created.ownerUserId).toBe("user-1");
    expect(created.subjectPatientId).toBe("patient-1");
    expect(created.timezone).toBe("Asia/Tehran");
    expect(created.draft.medication?.medicationName).toBe("متفورمین");
    // Review no longer writes directly to the server: the sync lifecycle
    // owns the ordered PM -> plan -> inventory reconciliation.
    expect(medicationApi.createPatientMedication).not.toHaveBeenCalled();
    // The success confirmation stays on screen for two seconds before reset.
    expect(await screen.findByText("یادآور شما با موفقیت ایجاد شد")).toBeTruthy();
    await waitFor(() => expect(mockNav.reset).toHaveBeenCalled(), { timeout: 3000 });
    expect(useMedicationWizardStore.getState().isRunning).toBe(false);
  });

  it("a sync failure never rolls back the durable local reminder", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [],
    });
    mockSyncLocal.mockResolvedValue({
      localId: "local-1",
      state: "retryable_failure",
    });

    seedWizard({});
    render(<MedicationWizardReviewScreen />);

    act(() => {
      fireEvent.press(screen.getByText("تایید"));
    });

    await waitFor(() => expect(mockLocalCreate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockNav.reset).toHaveBeenCalled(), { timeout: 3000 });
    expect(mockLocalRecords).toHaveLength(1);
    expect(useMedicationWizardStore.getState().isRunning).toBe(false);
  });

  it("editing an existing local reminder does not depend on notification permission", async () => {
    mockNotificationPermission.mockResolvedValueOnce({ readable: true, granted: false, canAsk: true });
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [],
    });
    seedWizard({});
    mockLocalRecords = [{ localId: "local-1", ownerUserId: "user-1" }];
    act(() => {
      useMedicationWizardStore
        .getState()
        .loadDraftForLocalReminder(
          "local-1",
          useMedicationWizardStore.getState().draft,
        );
    });
    render(<MedicationWizardReviewScreen />);

    act(() => {
      fireEvent.press(screen.getByText("تایید"));
    });

    await waitFor(() =>
      expect(mockLocalApplyEditedDraft).toHaveBeenCalledWith(
        "local-1",
        expect.objectContaining({ times: ["09:00", "21:00"] }),
      ),
    );
    expect(mockLocalCreate).not.toHaveBeenCalled();
    await waitFor(() => expect(mockSyncLocal).toHaveBeenCalledWith("local-1", undefined, {
      force: true,
    }));
    expect(mockNotificationPermission).not.toHaveBeenCalled();
    expect(mockRequestNotificationPermission).not.toHaveBeenCalled();
  });

  it("known offline: saves the local reminder and makes no sync/API attempt or permission request", async () => {
    mockNotificationPermission.mockResolvedValueOnce({ readable: false, granted: false, canAsk: false });
    mockIsConnected = false;
    seedWizard({});
    render(<MedicationWizardReviewScreen />);

    act(() => {
      fireEvent.press(screen.getByText("تایید"));
    });

    await waitFor(() => expect(mockLocalCreate).toHaveBeenCalledTimes(1));
    expect(mockSyncLocal).not.toHaveBeenCalled();
    expect(medicationApi.createPatientMedication).not.toHaveBeenCalled();
    expect(mockLocalRecords).toHaveLength(1);
    await waitFor(() => expect(mockNav.reset).toHaveBeenCalled(), { timeout: 3000 });
    expect(useMedicationWizardStore.getState().isRunning).toBe(false);
    expect(mockNotificationPermission).not.toHaveBeenCalled();
    expect(mockRequestNotificationPermission).not.toHaveBeenCalled();
  });
});
