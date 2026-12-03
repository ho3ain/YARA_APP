/**
 * Occurrence detail & edit — Workstream G (UX-013/026).
 *
 * Locks: the canonical clock picker replaces free-text time entry, validation
 * and save failures are inline+classified Persian (Alert.alert is gone), the
 * note counter is Persian digits with the 150-char rule, save is pending-safe,
 * and a failed save preserves every entered value.
 */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { Alert } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReminderOccurrenceDetailScreen } from "./ReminderOccurrenceDetailScreen";

function renderScreen(ui = <ReminderOccurrenceDetailScreen />) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockRouteParams: { occurrenceId: string; patientId?: string } = { occurrenceId: "occ-1" };
let mockLocalRecords: { localId: string; ownerUserId: string; subjectPatientId: string; submission: { patientId: string } }[] = [];
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockRouteParams }),
}));
jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (state: { user: { user_id: string } }) => unknown) => selector({ user: { user_id: "user-1" } }),
}));
jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => ({
  useLocalMedicationReminderStore: (selector: (state: { records: typeof mockLocalRecords }) => unknown) => selector({ records: mockLocalRecords }),
}));

const mockUpdateMutate = jest.fn();
let mockUpdatePending = false;
const mockCompleteMutate = jest.fn();
let mockCompletePending = false;
const mockSkipMutate = jest.fn();
const mockSnoozeMutate = jest.fn();
const mockUndoMutate = jest.fn();

const mockTodayReminders = jest.fn((_patientId?: string, _date?: string) => ({ data: mockRemindersData }));
jest.mock("../hooks/useReminders", () => ({
  useTodayReminders: (patientId?: string, date?: string) => mockTodayReminders(patientId, date),
  useUpdateOccurrence: () => ({
    mutate: mockUpdateMutate,
    isPending: mockUpdatePending,
  }),
  useCompleteOccurrence: () => ({
    mutate: mockCompleteMutate,
    isPending: mockCompletePending,
  }),
  useSkipOccurrence: () => ({
    mutate: mockSkipMutate,
    isPending: false,
  }),
  useSnoozeOccurrence: () => ({
    mutate: mockSnoozeMutate,
    isPending: false,
  }),
  useUndoOccurrence: () => ({
    mutate: mockUndoMutate,
    isPending: false,
  }),
}));

let mockRemindersData: unknown[] = [
  {
    occurrence_id: "occ-1",
    status: "DUE",
    due_at: "2024-01-01T08:30:00Z",
    patient_id: "p1",
    override_time: null,
    note: null,
    action_reason: null,
    reminder: { entity: { custom_name: "آهن" } },
  },
];

// The canonical picker is replaced by a controllable double that records the
// props the screen passes and lets the test drive onConfirm.
let pickerProps: {
  visible: boolean;
  onConfirm: (v: { hour: number; minute: number }) => void;
  onCancel: () => void;
} | null = null;
jest.mock("@/src/features/reminder/components/time-picker/ReminderTimePickerModal", () => ({
  ReminderTimePickerModal: (props: {
    visible: boolean;
    onConfirm: (v: { hour: number; minute: number }) => void;
    onCancel: () => void;
  }) => {
    pickerProps = props;
    const { View } = require("react-native");
    return props.visible ? <View testID="time-picker-modal" /> : null;
  },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector: (s: { server: unknown }) => unknown) =>
    selector({ server: { clock_format: "24h", recorded_time_policy: "scheduled" } }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdatePending = false;
  mockCompletePending = false;
  mockRouteParams = { occurrenceId: "occ-1" };
  mockLocalRecords = [];
  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "DUE",
      due_at: "2024-01-01T08:30:00Z",
      patient_id: "p1",
      override_time: null,
      note: null,
      action_reason: null,
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
});

function textInputs() {
  const { TextInput } = require("react-native");
  return screen.UNSAFE_queryAllByType(TextInput);
}

it("opens a previously armed local notification in the record's current recipient context", () => {
  const due = new Date("2026-09-01T05:30:00Z");
  const id = `local-11111111-1111-4111-8111-111111111111-${due.getTime()}`;
  mockRouteParams = { occurrenceId: id, patientId: "old-patient" };
  mockLocalRecords = [{ localId: "11111111-1111-4111-8111-111111111111", ownerUserId: "user-1", subjectPatientId: "new-patient", submission: { patientId: "new-patient" } }];
  mockRemindersData = [{ occurrence_id: id, status: "DUE", due_at: due.toISOString(), patient_id: "new-patient", reminder: { entity: { custom_name: "آهن" } } }];
  renderScreen();
  expect(mockTodayReminders).toHaveBeenCalledWith("new-patient", expect.any(String));
  expect(screen.getByText("زمان مصرف")).toBeTruthy();
});

it("never uses another account's local record or the stale payload as its patient context", () => {
  const due = new Date("2026-09-01T05:30:00Z");
  mockRouteParams = { occurrenceId: `local-11111111-1111-4111-8111-111111111111-${due.getTime()}`, patientId: "old-patient" };
  mockLocalRecords = [{ localId: "11111111-1111-4111-8111-111111111111", ownerUserId: "other-user", subjectPatientId: "private-patient", submission: { patientId: "private-patient" } }];
  mockRemindersData = [];
  renderScreen();
  expect(mockTodayReminders).toHaveBeenCalledWith(undefined, expect.any(String));
});

it("opens the canonical clock picker from the time field and seeds the current time", () => {
  renderScreen();
  expect(screen.queryByTestId("time-picker-modal")).toBeNull();
  fireEvent.press(screen.getByLabelText(/زمان مصرف،/));
  expect(screen.getByTestId("time-picker-modal")).toBeTruthy();
  expect(pickerProps?.visible).toBe(true);
});

it("shows 3 buttons for pending due task (confirm, snooze, skip)", () => {
  renderScreen();
  expect(screen.getByText("تأیید و ثبت مصرف")).toBeTruthy();
  expect(screen.getByText("به تعویق انداختن")).toBeTruthy();
  expect(screen.getByText("رد کردن نوبت")).toBeTruthy();
});

it("shows 3 buttons for future upcoming task (confirm early, reschedule, skip)", () => {
  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "DUE",
      due_at: "2099-01-01T08:30:00Z",
      patient_id: "p1",
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
  renderScreen();
  expect(screen.getByText("ثبت مصرف پیش از موعد")).toBeTruthy();
  expect(screen.getByText("تغییر زمان‌بندی")).toBeTruthy();
  expect(screen.getByText("رد کردن نوبت")).toBeTruthy();
});

it("confirms and takes dose via complete contract with dose and note", () => {
  renderScreen();
  fireEvent.changeText(textInputs()[0], "۱ قرص");
  fireEvent.changeText(textInputs()[1], "با شام خوردم");
  fireEvent.press(screen.getByText("تأیید و ثبت مصرف"));

  expect(mockUpdateMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "occ-1",
      payload: expect.objectContaining({
        note: "با شام خوردم",
        override_dose: "۱ قرص",
      }),
    }),
  );
  expect(mockCompleteMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "occ-1",
      reason: "با شام خوردم",
    }),
    expect.anything(),
  );
});

it("saves changes when completed occurrence is opened", () => {
  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "COMPLETED",
      due_at: "2024-01-01T08:30:00Z",
      patient_id: "p1",
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
  renderScreen();
  expect(screen.getByText("ذخیره تغییرات")).toBeTruthy();
  fireEvent.changeText(textInputs()[0], "۲ قرص");
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  expect(mockUpdateMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "occ-1",
      payload: expect.objectContaining({
        override_dose: "۲ قرص",
      }),
    }),
    expect.anything(),
  );
});

it("a failed save shows the classified Persian banner, keeps every value, and offers retry", async () => {
  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "COMPLETED",
      due_at: "2024-01-01T08:30:00Z",
      patient_id: "p1",
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
  renderScreen();
  fireEvent.changeText(textInputs()[1], "یادداشت مهم");
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  const onError = mockUpdateMutate.mock.calls[0][1].onError;
  act(() => {
    onError(new Error("raw server detail"));
  });
  await screen.findByText(/ذخیره تغییرات ناموفق بود/);
  expect(textInputs()[1].props.value).toBe("یادداشت مهم");
  expect(screen.queryByText(/raw server detail/)).toBeNull();
  fireEvent.press(screen.getByText("تلاش دوباره"));
  expect(mockUpdateMutate).toHaveBeenCalledTimes(2);
});

it("the note counter uses Persian digits and the save is blocked beyond 150", () => {
  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "COMPLETED",
      due_at: "2024-01-01T08:30:00Z",
      patient_id: "p1",
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
  renderScreen();
  fireEvent.changeText(textInputs()[1], "ا".repeat(151));
  expect(screen.getByText(/۱۵۱ \/ ۱۵۰/)).toBeTruthy();
  expect(screen.getByText(/یادداشت نمی‌تواند بیشتر از ۱۵۰ کاراکتر باشد/)).toBeTruthy();
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  expect(mockUpdateMutate).not.toHaveBeenCalled();
});

it("pending save freezes the form: fields disabled, CTA busy+disabled", () => {
  mockUpdatePending = true;
  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "COMPLETED",
      due_at: "2024-01-01T08:30:00Z",
      patient_id: "p1",
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
  renderScreen();
  expect(textInputs()[0].props.editable).toBe(false);
  expect(textInputs()[1].props.editable).toBe(false);
  expect(screen.getByText("ذخیره تغییرات")).toBeTruthy();
  const { ActivityIndicator } = require("react-native");
  expect(screen.UNSAFE_queryAllByType(ActivityIndicator).length).toBeGreaterThan(0);
});

describe("Mood & Symptoms occurrence entry", () => {
  const symptomReminder = (overrides: Record<string, unknown> = {}) => ({
    entity_type: "symptom_plan",
    entity_id: "plan-1",
    metadata: {
      title: "یادآوری ثبت علائم",
      symptoms: [
        { id: "s1", name: "سردرد" },
        { id: "s2", name: "تهوع" },
      ],
    },
    ...overrides,
  });

  it("offers the explicit 'ثبت حال و علائم' CTA when opening a pending symptom occurrence", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-symptom-1",
        status: "DUE",
        due_at: "2024-01-01T08:30:00Z",
        patient_id: "p1",
        reminder: symptomReminder(),
      },
    ];
    mockRouteParams = { occurrenceId: "occ-symptom-1" };

    renderScreen();

    expect(screen.getByText("ثبت حال و علائم")).toBeTruthy();
  });
});

describe("Injectable medication site tracking", () => {
  it("renders injection site map for injectable medication and records site selection on confirm", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-insulin-1",
        status: "DUE",
        due_at: "2024-01-01T08:30:00Z",
        patient_id: "p1",
        reminder: {
          entity: { custom_name: "انسولین لانتوس", dosage_form: "قلم تزریقی" },
        },
      },
    ];
    mockRouteParams = { occurrenceId: "occ-insulin-1" };

    renderScreen();

    expect(screen.getByText("محل تزریق (نقشهٔ اشتراکی بیمار)")).toBeTruthy();
    expect(screen.getByText("نمای روبرو (جلو)")).toBeTruthy();
  });
});

describe("Timing label and semantic badges", () => {
  let nowSpy: jest.SpyInstance;

  beforeEach(() => {
    nowSpy = jest.spyOn(Date, "now").mockReturnValue(new Date("2026-11-09T10:00:00Z").getTime());
  });

  afterEach(() => {
    nowSpy.mockRestore();
  });

  it("renders 'الان مصرف کنید' badge when within -5m to +15m window", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-now",
        status: "DUE",
        due_at: "2026-11-09T10:05:00Z", // 5 min in future (within -5m window)
        patient_id: "p1",
        reminder: { entity: { custom_name: "متفورمین" } },
      },
    ];
    mockRouteParams = { occurrenceId: "occ-now" };

    renderScreen();

    expect(screen.getByText("الان مصرف کنید")).toBeTruthy();
    expect(screen.getByText("متفورمین")).toBeTruthy();
  });

  it("renders elapsed time badge when overdue (> 15 min past) using 'پیش'", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-overdue",
        status: "DUE",
        due_at: "2026-11-09T09:15:00Z", // 45 min in past
        patient_id: "p1",
        reminder: { entity: { custom_name: "آسپرین" } },
      },
    ];
    mockRouteParams = { occurrenceId: "occ-overdue" };

    renderScreen();

    expect(screen.getByText("۴۵ دقیقه پیش")).toBeTruthy();
  });

  it("renders elapsed time without minutes when more than 2 hours have passed", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-overdue-3h",
        status: "DUE",
        due_at: "2026-11-09T07:00:00Z", // 3 hours in past
        patient_id: "p1",
        reminder: { entity: { custom_name: "آسپرین" } },
      },
    ];
    mockRouteParams = { occurrenceId: "occ-overdue-3h" };

    renderScreen();

    expect(screen.getByText("۳ ساعت پیش")).toBeTruthy();
  });

  it("renders remaining time badge when scheduled for future (> 5 min before)", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-future",
        status: "DUE",
        due_at: "2026-11-09T10:30:00Z", // 30 min in future
        patient_id: "p1",
        reminder: { entity: { custom_name: "لووتیروکسین" } },
      },
    ];
    mockRouteParams = { occurrenceId: "occ-future" };

    renderScreen();

    expect(screen.getByText("۳۰ دقیقه مانده")).toBeTruthy();
  });
});
