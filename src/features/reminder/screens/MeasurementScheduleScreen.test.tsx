import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { validateReminderDraft } from "../engine/reminderValidation";
import { buildReminderSummary } from "../engine/reminderSummary";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { MeasurementScheduleScreen } from "./MeasurementScheduleScreen";
const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
const mockNext = jest.fn();
beforeEach(() => {
  mockNext.mockClear();
  useReminderDraftStore.getState().startDraft("measurement");
  useReminderDraftStore.getState().setMeasurementDetails({ definitionId: "def", displayName: "وزن", valueType: "single", unitCode: "kg" });
  useReminderDraftStore.getState().setRecipient({ id: "me", name: "من" });
});
it("writes the visible default day and time before navigating to review", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  expect(screen.getByText("چه زمانی یادآوری شود؟")).toBeTruthy();
  fireEvent.press(screen.getByText("ادامه"));
  const draft = useReminderDraftStore.getState().draft;
  expect(draft.pattern).toBe("daily");
  expect(draft.schedule?.times).toEqual([{ hour: 8, minute: 0 }]);
  expect(validateReminderDraft(draft).valid).toBe(true);
  expect(mockNext).toHaveBeenCalledTimes(1);
});
it("maps a week to seven days and includes its actual time in the summary", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("هفته"));
  fireEvent.press(screen.getByText("ادامه"));
  const draft = useReminderDraftStore.getState().draft;
  expect(draft.pattern).toBe("everyXDays");
  expect(draft.schedule).toEqual({ everyXDays: 7, times: [{ hour: 8, minute: 0 }] });
  expect(validateReminderDraft(draft).valid).toBe(true);
  expect(buildReminderSummary(draft)).toContain("۷ روز");
  expect(buildReminderSummary(draft)).toContain("۰۸:۰۰");
});
it("retains the existing specific-weekdays capability", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("روزهای هفته"));
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft.schedule).toEqual({ daysOfWeek: [6, 1, 3], times: [{ hour: 8, minute: 0 }] });
  expect(useReminderDraftStore.getState().draft.pattern).toBe("weekly");
});
it("does not discard additional daily times when switching to a multiday interval", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByText("افزودن ساعت"));
  fireEvent.press(screen.getByLabelText("هفته"));
  expect(screen.getByRole("button", { name: "ادامه" }).props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText("برای فاصلهٔ بیشتر از یک روز، فقط یک ساعت قابل ثبت است.")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("حذف ساعت ۲"));
  fireEvent.press(screen.getByText("ادامه"));
  expect(mockNext).toHaveBeenCalledTimes(1);
});
