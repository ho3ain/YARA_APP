import React from "react";
import { render } from "@testing-library/react-native";
import { ReminderTimelineItem } from "./ReminderTimelineItem";
import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: any) => selector({ user: { user_id: "user-1" } }),
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector: any) =>
    selector({
      server: { clock_format: "24h", recorded_time_policy: "SCHEDULED" },
    }),
}));

const mockLocalRecords = [
  {
    schemaVersion: 1,
    localId: "local-rec-1",
    ownerUserId: "user-1",
    medicationName: "آموکسی‌سیلین ۵۰۰",
    activeState: "active",
    syncState: "pending",
    revision: 1,
    syncedRevision: 0,
    attemptKey: "att-1",
    isSelfRecipient: true,
    recipientName: "من",
    timezone: "Asia/Tehran",
    occurrenceActions: {},
    draft: {
      step: 7,
      medication: {
        medicationName: "آموکسی‌سیلین ۵۰۰",
        dosageForm: "CAPSULE",
        isCustom: false,
      },
      times: ["08:00"],
      inventory: { enabled: false },
      condition: { state: "PREFER_NOT_TO_SAY" },
    },
    submission: {
      patientId: "patient-1",
      patientMedication: {
        custom_name: "آموکسی‌سیلین ۵۰۰",
        appearance_icon: "tablet_capsule",
        appearance_color: "teal",
      },
      schedule: {
        plan_type: "ONCE_DAILY",
        time_of_day: ["08:00"],
      },
    },
    management: {
      appearanceIcon: "tablet_capsule",
      appearanceColor: "teal",
      intakeAdvice: "همراه آب فراوان",
      criticalReminderEnabled: false,
    },
    server: {},
  },
];

jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => ({
  useLocalMedicationReminderStore: (selector: any) =>
    selector({ records: mockLocalRecords }),
}));

describe("ReminderTimelineItem", () => {
  it("renders medication name and custom icon for local occurrences", () => {
    const item: ReminderOccurrence = {
      occurrence_id: "local:local-rec-1:2026-11-09T08:00:00.000Z",
      reminder_id: "local-local-rec-1",
      patient_id: "patient-1",
      due_at: "2026-11-09T08:00:00.000Z",
      status: "PENDING",
      reminder: {
        entity_type: "medication_plan",
        entity_id: "local-rec-1",
        metadata: {
          appearance_icon: "tablet_capsule",
          appearance_color: "teal",
          medication_name: "آموکسی‌سیلین ۵۰۰",
        },
        entity: {
          custom_name: "آموکسی‌سیلین ۵۰۰",
          appearance_icon: "tablet_capsule",
          appearance_color: "teal",
        },
      },
    };

    const { getByText, getByTestId } = render(
      <ReminderTimelineItem item={item} onPress={jest.fn()} />,
    );

    expect(getByText("آموکسی‌سیلین ۵۰۰")).toBeTruthy();
    expect(
      getByTestId("medication-glyph-tablet_capsule", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
  });

  it("renders medication name and custom icon for server occurrences", () => {
    const item: ReminderOccurrence = {
      occurrence_id: "occ-server-1",
      reminder_id: "rem-server-1",
      patient_id: "patient-1",
      due_at: "2026-11-09T14:00:00.000Z",
      status: "DUE",
      reminder: {
        entity_type: "medication_plan",
        entity_id: "plan-server-1",
        metadata: {
          appearance_icon: "tablet_heart",
          appearance_color: "rose",
        },
        entity: {
          custom_name: "پروپرانولول ۲۰",
          appearance_icon: "tablet_heart",
          appearance_color: "rose",
          medication: {
            name: "پروپرانولول",
            dosage_form: "TABLET",
          },
        },
      },
    };

    const { getByText, getByTestId } = render(
      <ReminderTimelineItem item={item} onPress={jest.fn()} />,
    );

    expect(getByText("پروپرانولول ۲۰")).toBeTruthy();
    expect(
      getByTestId("medication-glyph-tablet_heart", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
  });

  it("renders dose quantity and dosage form unit correctly", () => {
    const item: ReminderOccurrence = {
      occurrence_id: "occ-server-2",
      reminder_id: "rem-server-2",
      patient_id: "patient-1",
      due_at: "2026-11-09T14:00:00.000Z",
      status: "DUE",
      reminder: {
        entity_type: "medication_plan",
        entity_id: "plan-server-2",
        schedule_config: {
          quantity_per_dose: "2",
        },
        entity: {
          custom_name: "متفورمین ۵۰۰",
          medication: {
            name: "متفورمین",
            dosage_form: "TABLET",
          },
        },
      },
    };

    const { getByText } = render(
      <ReminderTimelineItem item={item} onPress={jest.fn()} />,
    );

    expect(getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(getByText("۲ قرص")).toBeTruthy();
  });

  it("renders inventory number with unit and never prints [object Object]", () => {
    const item: ReminderOccurrence = {
      occurrence_id: "occ-server-3",
      reminder_id: "rem-server-3",
      patient_id: "patient-1",
      due_at: "2026-11-09T14:00:00.000Z",
      status: "DUE",
      reminder: {
        entity_type: "medication_plan",
        entity_id: "plan-server-3",
        inventory: {
          remaining_count: 30,
        },
        entity: {
          custom_name: "آسپرین ۸۰",
          medication: {
            name: "آسپرین",
            dosage_form: "TABLET",
          },
        },
      },
    };

    const { getByText, queryByText } = render(
      <ReminderTimelineItem item={item} onPress={jest.fn()} />,
    );

    expect(getByText("آسپرین ۸۰")).toBeTruthy();
    expect(getByText("موجودی: ۳۰ قرص")).toBeTruthy();
    expect(queryByText(/\[object/i)).toBeNull();
  });
});

