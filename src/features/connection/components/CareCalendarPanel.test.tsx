import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CareCalendarPanel } from "./CareCalendarPanel";
import { lightTheme as mockTheme } from "@/src/theme/light";
import { getTodayJalaliDate, getJalaliMonthLabel } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import Toast from "react-native-toast-message";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("react-native-toast-message", () => ({
  show: jest.fn(),
  hide: jest.fn(),
}));

const mockTasksList = jest.fn();
const mockOccurrencesList = jest.fn();
const mockCompleteTask = jest.fn().mockResolvedValue({});
const mockConfirmTask = jest.fn().mockResolvedValue({});
const mockCompleteOccurrence = jest.fn().mockResolvedValue({});

jest.mock("@/src/lib/api/endpoints/careTasks", () => ({
  careTasksApi: {
    list: (params: any) => mockTasksList(params),
    complete: (id: string) => mockCompleteTask(id),
    confirm: (id: string) => mockConfirmTask(id),
  },
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  careTasksApi: {
    list: (params: any) => mockTasksList(params),
    complete: (id: string) => mockCompleteTask(id),
    confirm: (id: string) => mockConfirmTask(id),
  },
  connectionApi: {
    list: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 100, total_pages: 1 }),
  },
}));

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    getOccurrenceRange: (from: string, to: string, patientId?: string) =>
      mockOccurrencesList(from, to, patientId),
    completeOccurrence: (id: string) => mockCompleteOccurrence(id),
  },
}));

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: any) =>
    selector({
      selfPatient: { patient_id: "patient-1", first_name: "سارا", last_name: "محمدی" },
    }),
}));

function renderCalendar(patientId = "patient-1") {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
    },
  });
  return render(
    <QueryClientProvider client={qc}>
      <CareCalendarPanel patientId={patientId} />
    </QueryClientProvider>,
  );
}

describe("CareCalendarPanel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTasksList.mockResolvedValue({
      items: [
        {
          id: "task-1",
          patient_id: "patient-1",
          created_by_user_id: "patient-1",
          assigned_to_user_id: "patient-1",
          title: "مصرف قرص ویتامین D",
          description: "همراه با ناهار",
          task_type: "medication",
          status: "pending",
          priority: "high",
          due_at: new Date().toISOString(),
          completed_at: null,
          patient_confirmation_required: true,
          patient_confirmation_status: "requested",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
    });
    mockOccurrencesList.mockResolvedValue([
      {
        occurrence_id: "occ-1",
        reminder_id: "rem-1",
        patient_id: "patient-1",
        due_at: new Date().toISOString(),
        status: "DUE",
        reminder: { title: "تزریق انسولین لانتوس" },
      },
    ]);
  });

  it("renders the current Jalali month, year, and doctor export button", async () => {
    const today = getTodayJalaliDate();
    const expectedMonthHeader = `${getJalaliMonthLabel(today.month)} ${toPersianDigits(today.year)}`;

    renderCalendar();

    await waitFor(() => {
      expect(screen.getByText(expectedMonthHeader)).toBeTruthy();
      expect(screen.getByLabelText("دریافت گزارش پزشک و خروجی تقویم")).toBeTruthy();
    });

    fireEvent.press(screen.getByLabelText("دریافت گزارش پزشک و خروجی تقویم"));
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "info",
        text1: "گزارش پزشک",
      }),
    );
  });

  it("navigates between months and returns to today", async () => {
    renderCalendar();

    const prevButton = screen.getByLabelText("ماه قبلی");
    const nextButton = screen.getByLabelText("ماه بعدی");

    fireEvent.press(prevButton);
    expect(screen.getByLabelText("رفتن به امروز")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("رفتن به امروز"));
    expect(screen.queryByLabelText("رفتن به امروز")).toBeNull();

    fireEvent.press(nextButton);
    expect(screen.getByLabelText("رفتن به امروز")).toBeTruthy();
  });

  it("toggles between monthly and weekly view using the full-width button", async () => {
    renderCalendar();

    expect(screen.getByText("خلاصه‌سازی (تقویم هفتگی)")).toBeTruthy();

    fireEvent.press(screen.getByText("خلاصه‌سازی (تقویم هفتگی)"));
    expect(screen.getByText("مشاهده کامل ماه (تقویم ماهانه)")).toBeTruthy();

    fireEvent.press(screen.getByText("مشاهده کامل ماه (تقویم ماهانه)"));
    expect(screen.getByText("خلاصه‌سازی (تقویم هفتگی)")).toBeTruthy();
  });

  it("renders Smart Filter Chips and filters items accordingly", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText(/مصرف قرص ویتامین D/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/تزریق انسولین لانتوس/)).toBeTruthy();
    });

    // Tap on Medications filter
    const medsFilter = screen.getByRole("button", { name: /^داروها،/ });
    fireEvent.press(medsFilter);

    // Only the medication occurrence should remain visible
    expect(screen.getByText(/تزریق انسولین لانتوس/)).toBeTruthy();
    expect(screen.queryByText(/مصرف قرص ویتامین D/)).toBeNull();

    // Tap on Tasks filter
    const tasksFilter = screen.getByRole("button", { name: /^وظایف،/ });
    fireEvent.press(tasksFilter);

    expect(screen.getByText(/مصرف قرص ویتامین D/)).toBeTruthy();
    expect(screen.queryByText(/تزریق انسولین لانتوس/)).toBeNull();
  });

  it("renders Next Up Focus Banner and allows quick completion", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getByText("نزدیک‌ترین برنامه پیش‌رو")).toBeTruthy();
    });

    const quickCompleteBtn = screen.getAllByRole("button", { name: /ثبت سریع انجام/ })[0];
    fireEvent.press(quickCompleteBtn);

    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "success",
        text1: "ثبت با موفقیت انجام شد",
      }),
    );
  });

  it("allows completing a task with optimistic update and reaction sending", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText(/مصرف قرص ویتامین D/).length).toBeGreaterThanOrEqual(1);
    });

    // Checkbox press
    const checkbox = screen.getByRole("checkbox", { name: /تکمیل مصرف قرص ویتامین D/ });
    fireEvent.press(checkbox);

    expect(mockCompleteTask).toHaveBeenCalledWith("task-1");

    // Open reaction tray
    const reactionBtn = screen.getAllByRole("button", { name: "ارسال واکنش سریع" })[0];
    fireEvent.press(reactionBtn);

    expect(screen.getByText("❤️ ممنون عزیزم")).toBeTruthy();

    fireEvent.press(screen.getByText("❤️ ممنون عزیزم"));
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "success",
        text1: "واکنش ثبت شد",
      }),
    );
  });

  it("allows patient confirmation on tasks requiring it", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getByText("تأیید بیمار")).toBeTruthy();
    });

    const confirmBtn = screen.getByRole("button", { name: "تأیید انجام وظیفه توسط بیمار" });
    fireEvent.press(confirmBtn);

    expect(mockConfirmTask).toHaveBeenCalledWith("task-1");
  });
});
