import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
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



describe("ReminderTimelineItem inline skip action (ف۱)", () => {
  const occurrence = (status: string) => ({
    occurrence_id: "o1",
    patient_id: "p1",
    status,
    due_at: new Date().toISOString(),
    override_time: null,
    override_dose: null,
    actioned_at: null,
    action_reason: null,
    reminder: {
      reminder_id: "r1",
      entity_type: "medication_plan",
      entity_id: "mp1",
      title: "متفورمین ۵۰۰",
      schedule_config: { times: ["08:00"] },
      metadata: {},
    },
  });

  it("fires onSkip when the inline skip button is pressed on a DUE row", () => {
    const onSkip = jest.fn();
    render(
      <ReminderTimelineItem
        item={occurrence("DUE") as any}
        onPress={jest.fn()}
        onSkip={onSkip}
      />,
    );
    fireEvent.press(screen.getByTestId("skip-action-o1"));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("does not render skip or complete controls for SKIPPED or MISSED rows", () => {
    const onSkip = jest.fn();
    const onComplete = jest.fn();
    const { rerender } = render(
      <ReminderTimelineItem
        item={occurrence("SKIPPED") as any}
        onPress={jest.fn()}
        onSkip={onSkip}
        onComplete={onComplete}
      />,
    );
    expect(screen.queryByTestId("skip-action-o1")).toBeNull();
    expect(screen.queryByTestId("complete-action-o1")).toBeNull();
    rerender(
      <ReminderTimelineItem
        item={occurrence("MISSED") as any}
        onPress={jest.fn()}
        onSkip={onSkip}
        onComplete={onComplete}
      />,
    );
    expect(screen.queryByTestId("skip-action-o1")).toBeNull();
    expect(screen.queryByTestId("complete-action-o1")).toBeNull();
  });
});


describe("ReminderTimelineItem — PM feedback م۷/م۸", () => {
  const makeItem = (remainingCount?: number) =>
    ({
      occurrence_id: "o1",
      patient_id: "p1",
      status: "DUE",
      due_at: new Date().toISOString(),
      override_time: null,
      override_dose: null,
      actioned_at: null,
      action_reason: null,
      reminder: {
        reminder_id: "r1",
        entity_type: "medication_plan",
        entity_id: "mp1",
        title: "متفورمین ۵۰۰",
        inventory:
          remainingCount !== undefined
            ? { remaining_count: remainingCount }
            : undefined,
        schedule_config: { times: ["08:00"] },
        metadata: {},
      },
    }) as any;

  it("م۷: shows a refill warning when remaining stock is at or below the threshold", () => {
    render(
      <ReminderTimelineItem
        item={makeItem(2)}
        onPress={jest.fn()}
        onSkip={jest.fn()}
      />,
    );
    expect(screen.getByTestId("today-low-stock-warning")).toBeTruthy();
    expect(screen.getByText("موجودی رو به اتمام")).toBeTruthy();
  });

  it("م۷: does not warn when stock is healthy", () => {
    render(
      <ReminderTimelineItem
        item={makeItem(20)}
        onPress={jest.fn()}
        onSkip={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("today-low-stock-warning")).toBeNull();
  });

  it("م۸: shows an explicit saving indicator while completion is in flight", () => {
    render(
      <ReminderTimelineItem
        item={makeItem(20)}
        onPress={jest.fn()}
        isCompleting={true}
      />,
    );
    expect(screen.getByTestId("today-saving-indicator")).toBeTruthy();
    expect(screen.getByText("در حال ثبت...")).toBeTruthy();
  });
});

describe("ReminderTimelineItem — FEAT-002 T-08/T-09, R-07", () => {
  const serverItem = (
    overrides: Partial<ReminderOccurrence> = {},
    reminderOverrides: Record<string, unknown> = {},
  ): ReminderOccurrence =>
    ({
      occurrence_id: "occ-feat002-1",
      reminder_id: "rem-feat002-1",
      patient_id: "patient-1",
      due_at: "2026-11-09T08:00:00.000Z",
      status: "DUE",
      reminder: {
        entity_type: "medication_plan",
        entity_id: "plan-feat002-1",
        metadata: { medication_name: "لوزارتان شبانه" },
        patient_medication: {
          patient_medication_id: "pm-feat002-1",
          custom_name: "لوزارتان شبانه",
          appearance_icon: "tablet_capsule",
          appearance_color: "sky",
        },
        schedule_config: { quantity_per_dose: "2" },
        ...reminderOverrides,
      },
      ...overrides,
    }) as ReminderOccurrence;

  it("T-08: shows the real server name, icon, color and amount", () => {
    render(<ReminderTimelineItem item={serverItem()} onPress={jest.fn()} />);
    expect(screen.getByText("لوزارتان شبانه")).toBeTruthy();
    expect(
      screen.getByTestId("medication-glyph-tablet_capsule", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    // Amount from schedule_config.quantity_per_dose (۲), never a placeholder.
    expect(screen.getByText(/۲/)).toBeTruthy();
    expect(screen.queryByText(/داروی تجویزی/)).toBeNull();
  });

  it("T-08: override_dose wins over the scheduled quantity", () => {
    render(
      <ReminderTimelineItem
        item={serverItem({ override_dose: "3" })}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText(/۳/)).toBeTruthy();
  });

  it("T-08: no amount anywhere means NO dose text (never «۱ واحد»)", () => {
    render(
      <ReminderTimelineItem
        item={serverItem(
          {},
          {
            schedule_config: {},
            patient_medication: {
              patient_medication_id: "pm-feat002-1",
              custom_name: "لوزارتان شبانه",
              appearance_icon: "pill",
              appearance_color: "sky",
            },
          },
        )}
        onPress={jest.fn()}
      />,
    );
    expect(screen.queryByText(/واحد/)).toBeNull();
    expect(screen.queryByText(/داروی تجویزی/)).toBeNull();
  });

  it("FEAT-003 fix2: null appearance icon and color render nothing (no fallback glyph)", () => {
    render(
      <ReminderTimelineItem
        item={serverItem(
          {},
          {
            metadata: { medication_name: "لوزارتان شبانه" },
            patient_medication: {
              patient_medication_id: "pm-feat002-1",
              custom_name: "لوزارتان شبانه",
              appearance_icon: null,
              appearance_color: null,
            },
            entity: {
              custom_name: "لوزارتان شبانه",
              medication: { name: "لوزارتان", dosage_form: "TABLET" },
            },
          },
        )}
        onPress={jest.fn()}
      />,
    );
    // No appearance chosen on the treatment record → no icon slot at all:
    // never a dosage-form fallback glyph, never a colored circle. The real
    // medication name still renders.
    expect(screen.queryByTestId("medication-icon-circle-occ-feat002-1")).toBeNull();
    expect(
      screen.queryByTestId("medication-glyph-tablet_capsule", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(screen.getByText("لوزارتان شبانه")).toBeTruthy();
  });

  it("FEAT-003 fix2: scheduled quantity shows with no invented unit word", () => {
    // serverItem() carries quantity_per_dose "2" and no dosage form in its
    // server payload: the amount shows, but never an invented «واحد».
    render(<ReminderTimelineItem item={serverItem()} onPress={jest.fn()} />);
    expect(screen.getByText(/۲/)).toBeTruthy();
    expect(screen.queryByText(/۲ واحد/)).toBeNull();
    expect(screen.queryByText(/واحد/)).toBeNull();
  });

  it("FEAT-003 fix2: dose string already carrying its form is never duplicated", () => {
    render(
      <ReminderTimelineItem
        item={serverItem(
          {},
          {
            schedule_config: { quantity_per_dose: "2 tablets" },
            entity: {
              custom_name: "لوزارتان شبانه",
              medication: { name: "لوزارتان", dosage_form: "TABLET" },
            },
          },
        )}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText("۲ قرص")).toBeTruthy();
    expect(screen.queryByText(/قرص قرص/)).toBeNull();
    expect(screen.queryByText(/واحد/)).toBeNull();
  });

  it("owner direction: dose quantity from the local record shows when the server carries none", () => {
    const schedule = mockLocalRecords[0].submission.schedule as Record<string, unknown>;
    schedule.quantity_per_dose = "2";
    try {
      const item = {
        occurrence_id: "local:local-rec-1:2026-11-09T08:00:00.000Z",
        reminder_id: "local-local-rec-1",
        patient_id: "patient-1",
        due_at: "2026-11-09T08:00:00.000Z",
        status: "DUE",
        reminder: {
          entity_type: "medication_plan",
          entity_id: "local-rec-1",
          schedule_config: {},
          metadata: {},
        },
      } as unknown as ReminderOccurrence;
      render(<ReminderTimelineItem item={item} onPress={jest.fn()} />);
      expect(screen.getByText("آموکسی‌سیلین ۵۰۰")).toBeTruthy();
      // Local quantity (۲) + draft dosage form CAPSULE → کپسول.
      expect(screen.getByText("۲ کپسول")).toBeTruthy();
    } finally {
      delete schedule.quantity_per_dose;
    }
  });

  it("T-08: completed rows show the resolved name and dose, no generic label", () => {
    render(
      <ReminderTimelineItem
        item={serverItem({ status: "COMPLETED" })}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText("لوزارتان شبانه")).toBeTruthy();
    expect(screen.queryByText(/داروی تجویزی/)).toBeNull();
    expect(screen.getByText(/۲/)).toBeTruthy();
  });

  it("owner direction: a completed row's name — and only the name — is struck through", () => {
    render(
      <ReminderTimelineItem
        item={serverItem({ status: "COMPLETED" })}
        onPress={jest.fn()}
      />,
    );
    const flat = StyleSheet.flatten(
      screen.getByText("لوزارتان شبانه").props.style as never,
    ) as unknown as Record<string, unknown>;
    expect(flat.textDecorationLine).toBe("line-through");
  });

  it("overdue/due card is never painted red as a whole box (owner direction)", () => {
    // serverItem() is due in the past relative to the test clock, so the
    // row is due/overdue: the card background must stay the normal surface
    // and the medication name must render in the normal primary text
    // color — only the quick-action circle and the time-label background
    // (screen-level, asserted in TodayScreen.test) turn red.
    render(
      <ReminderTimelineItem item={serverItem()} onPress={jest.fn()} />,
    );
    const card = screen.getByLabelText(/مشاهده جزئیات لوزارتان شبانه/);
    const rawStyle = card.props.style as
      | ((state: { pressed: boolean }) => unknown)
      | unknown;
    const flat = StyleSheet.flatten(
      (typeof rawStyle === "function"
        ? (rawStyle as (state: { pressed: boolean }) => unknown)({
            pressed: false,
          })
        : rawStyle) as never,
    ) as unknown as Record<string, unknown>;
    expect(flat.backgroundColor).toBe(
      lightTheme.colors.background.surface,
    );
    const titleStyle = StyleSheet.flatten(
      screen.getByText("لوزارتان شبانه").props.style as never,
    ) as unknown as Record<string, unknown>;
    expect(titleStyle.color).toBe(lightTheme.colors.text.primary);
  });

  it("R-07: serverRemainingCount shows the inventory badge", () => {
    render(
      <ReminderTimelineItem
        item={serverItem()}
        onPress={jest.fn()}
        serverRemainingCount={12}
      />,
    );
    expect(screen.getByText(/موجودی: ۱۲/)).toBeTruthy();
  });

  it("R-07: serverRemainingCount null (404) hides the inventory label", () => {
    render(
      <ReminderTimelineItem
        item={serverItem()}
        onPress={jest.fn()}
        serverRemainingCount={null}
      />,
    );
    expect(screen.queryByText(/موجودی:/)).toBeNull();
  });
});
