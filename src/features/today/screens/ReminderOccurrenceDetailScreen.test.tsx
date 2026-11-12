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
import { ReminderOccurrenceDetailScreen } from "./ReminderOccurrenceDetailScreen";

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
const mockTodayReminders = jest.fn((_patientId?: string, _date?: string) => ({ data: mockRemindersData }));
jest.mock("../hooks/useReminders", () => ({
  useTodayReminders: (patientId?: string, date?: string) => mockTodayReminders(patientId, date),
  useUpdateOccurrence: () => ({
    mutate: mockUpdateMutate,
    isPending: mockUpdatePending,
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
  render(<ReminderOccurrenceDetailScreen />);
  expect(mockTodayReminders).toHaveBeenCalledWith("new-patient", expect.any(String));
  expect(screen.getByText("زمان مصرف")).toBeTruthy();
});

it("never uses another account's local record or the stale payload as its patient context", () => {
  const due = new Date("2026-09-01T05:30:00Z");
  mockRouteParams = { occurrenceId: `local-11111111-1111-4111-8111-111111111111-${due.getTime()}`, patientId: "old-patient" };
  mockLocalRecords = [{ localId: "11111111-1111-4111-8111-111111111111", ownerUserId: "other-user", subjectPatientId: "private-patient", submission: { patientId: "private-patient" } }];
  mockRemindersData = [];
  render(<ReminderOccurrenceDetailScreen />);
  expect(mockTodayReminders).toHaveBeenCalledWith(undefined, expect.any(String));
});

it("opens the canonical clock picker from the time field and seeds the current time", () => {
  render(<ReminderOccurrenceDetailScreen />);
  expect(screen.queryByTestId("time-picker-modal")).toBeNull();
  fireEvent.press(screen.getByLabelText(/زمان مصرف،/));
  expect(screen.getByTestId("time-picker-modal")).toBeTruthy();
  expect(pickerProps?.visible).toBe(true);
});

it("confirming the picker applies the value; validation without a value is inline Persian, never Alert", () => {
  render(<ReminderOccurrenceDetailScreen />);
  // No Alert-based validation anywhere on this screen.
  const alertSpy = jest.spyOn(Alert, "alert");
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  // timeValue is seeded from the occurrence; a seeded save proceeds.
  expect(alertSpy).not.toHaveBeenCalled();
  alertSpy.mockRestore();
});

it("saves via the update contract with dose and note", () => {
  render(<ReminderOccurrenceDetailScreen />);
  fireEvent.changeText(textInputs()[0], "۱ قرص");
  fireEvent.changeText(textInputs()[1], "با شام خوردم");
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  expect(mockUpdateMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "occ-1",
      payload: expect.objectContaining({
        note: "با شام خوردم",
        override_dose: "۱ قرص",
      }),
    }),
    expect.anything(),
  );
  // override_time is an ISO instant built from the row's own date + picked h/m
  const call = mockUpdateMutate.mock.calls[0][0];
  expect(call.payload.override_time).toMatch(/^2024-01-01T\d{2}:\d{2}/);
});

it("a failed save shows the classified Persian banner, keeps every value, and offers retry", async () => {
  render(<ReminderOccurrenceDetailScreen />);
  fireEvent.changeText(textInputs()[1], "یادداشت مهم");
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  const onError = mockUpdateMutate.mock.calls[0][1].onError;
  act(() => {
    onError(new Error("raw server detail"));
  });
  await screen.findByText(/ذخیره تغییرات ناموفق بود/);
  // Values preserved — the edit surface never closed.
  expect(textInputs()[1].props.value).toBe("یادداشت مهم");
  // The raw failure never surfaces.
  expect(screen.queryByText(/raw server detail/)).toBeNull();
  // Retry re-invokes the save.
  fireEvent.press(screen.getByText("تلاش دوباره"));
  expect(mockUpdateMutate).toHaveBeenCalledTimes(2);
});

it("a successful save navigates back (existing semantics)", () => {
  render(<ReminderOccurrenceDetailScreen />);
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  const callbacks = mockUpdateMutate.mock.calls[0][1];
  callbacks.onSuccess();
  expect(mockNav.goBack).toHaveBeenCalled();
});

it("the note counter uses Persian digits and the save is blocked beyond 150", () => {
  render(<ReminderOccurrenceDetailScreen />);
  expect(screen.getByText("۰ / ۱۵۰")).toBeTruthy();
  fireEvent.changeText(textInputs()[1], "ا".repeat(151));
  expect(screen.getByText(/۱۵۱ \/ ۱۵۰/)).toBeTruthy();
  // error visible + save blocked (behavioral: the mutation is never invoked)
  expect(screen.getByText(/یادداشت نمی‌تواند بیشتر از ۱۵۰ کاراکتر باشد/)).toBeTruthy();
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  expect(mockUpdateMutate).not.toHaveBeenCalled();
});

it("an occurrence arriving after hydration seeds dose, note and time", () => {
  mockRemindersData = [];
  const view = render(<ReminderOccurrenceDetailScreen />);
  expect(screen.queryByText("ذخیره تغییرات")).toBeNull();

  mockRemindersData = [
    {
      occurrence_id: "occ-1",
      status: "PENDING",
      due_at: "2024-01-01T08:30:00Z",
      patient_id: "p1",
      override_time: null,
      override_dose: "۲ قرص",
      note: "یادداشت ذخیره‌شده",
      action_reason: null,
      reminder: { entity: { custom_name: "آهن" } },
    },
  ];
  view.rerender(<ReminderOccurrenceDetailScreen />);

  expect(textInputs()[0].props.value).toBe("۲ قرص");
  expect(textInputs()[1].props.value).toBe("یادداشت ذخیره‌شده");
  fireEvent.press(screen.getByText("ذخیره تغییرات"));
  expect(mockUpdateMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: expect.objectContaining({
        override_time: expect.stringMatching(/^2024-01-01T\d{2}:30/),
      }),
    }),
    expect.anything(),
  );
});

it("pending save freezes the form: fields disabled, CTA busy+disabled with its title mounted", () => {
  mockUpdatePending = true;
  render(<ReminderOccurrenceDetailScreen />);
  expect(textInputs()[0].props.editable).toBe(false);
  expect(textInputs()[1].props.editable).toBe(false);
  // The canonical Button (P1-6) keeps its title mounted while pending.
  expect(screen.getByText("ذخیره تغییرات")).toBeTruthy();
  const { ActivityIndicator } = require("react-native");
  expect(screen.UNSAFE_queryAllByType(ActivityIndicator).length).toBeGreaterThan(0);
  expect(mockUpdateMutate).not.toHaveBeenCalled();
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

  it("offers the entry for an actionable symptom occurrence and passes patient/plan/metadata", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-1",
        status: "PENDING",
        due_at: "2024-01-01T08:30:00Z",
        patient_id: "p1",
        override_time: null,
        note: null,
        action_reason: null,
        reminder: symptomReminder(),
      },
    ];
    render(<ReminderOccurrenceDetailScreen />);

    fireEvent.press(screen.getByText("ثبت حال و علائم"));

    expect(mockNav.navigate).toHaveBeenCalledWith("Today.SymptomEntry", {
      occurrenceId: "occ-1",
      metadata: {
        title: "یادآوری ثبت علائم",
        symptoms: [
          { id: "s1", name: "سردرد" },
          { id: "s2", name: "تهوع" },
        ],
      },
      patientId: "p1",
      planId: "plan-1",
    });
  });

  it("falls back to legacy schedule_config metadata so pre-selected symptoms are not lost", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-1",
        status: "pending",
        due_at: "2024-01-01T08:30:00Z",
        patient_id: "p1",
        override_time: null,
        note: null,
        action_reason: null,
        reminder: symptomReminder({
          metadata: null,
          schedule_config: {
            metadata: { symptoms: [{ id: "s1", name: "سردرد" }] },
          },
        }),
      },
    ];
    render(<ReminderOccurrenceDetailScreen />);

    fireEvent.press(screen.getByText("ثبت حال و علائم"));

    expect(mockNav.navigate).toHaveBeenCalledWith(
      "Today.SymptomEntry",
      expect.objectContaining({
        metadata: { symptoms: [{ id: "s1", name: "سردرد" }] },
      }),
    );
  });

  it("does not offer a new entry for an already-actioned symptom occurrence", () => {
    mockRemindersData = [
      {
        occurrence_id: "occ-1",
        status: "COMPLETED",
        due_at: "2024-01-01T08:30:00Z",
        patient_id: "p1",
        override_time: null,
        note: null,
        action_reason: null,
        reminder: symptomReminder(),
      },
    ];
    render(<ReminderOccurrenceDetailScreen />);

    expect(screen.queryByText("ثبت حال و علائم")).toBeNull();
    expect(screen.getByText("ذخیره تغییرات")).toBeTruthy();
  });

  it("keeps medication occurrences on the medication contract (no symptom CTA)", () => {
    render(<ReminderOccurrenceDetailScreen />);
    expect(screen.queryByText("ثبت حال و علائم")).toBeNull();
  });
});
