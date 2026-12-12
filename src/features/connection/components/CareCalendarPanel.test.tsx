import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CareCalendarPanel } from "./CareCalendarPanel";
import { lightTheme as mockTheme } from "@/src/theme/light";
import { getTodayJalaliDate, getJalaliMonthLabel } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockTasksList = jest.fn();
const mockOccurrencesList = jest.fn();

jest.mock("@/src/lib/api/endpoints", () => ({
  careTasksApi: {
    list: (params: any) => mockTasksList(params),
  },
  connectionApi: {
    list: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 100, total_pages: 1 }),
  },
}));

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    getOccurrenceRange: (from: string, to: string, patientId?: string) =>
      mockOccurrencesList(from, to, patientId),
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
          status: "completed",
          priority: "normal",
          due_at: new Date().toISOString(),
          completed_at: null,
          patient_confirmation_required: false,
          patient_confirmation_status: "none",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
    });
    mockOccurrencesList.mockResolvedValue([]);
  });

  it("renders the current Jalali month and year in the header", async () => {
    const today = getTodayJalaliDate();
    const expectedMonthHeader = `${getJalaliMonthLabel(today.month)} ${toPersianDigits(today.year)}`;

    renderCalendar();

    await waitFor(() => {
      expect(screen.getByText(expectedMonthHeader)).toBeTruthy();
    });
  });

  it("navigates between months using next and previous buttons", async () => {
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

  it("toggles between monthly and weekly view using the 100% width button", async () => {
    renderCalendar();

    expect(screen.getByText("خلاصه‌سازی (تقویم هفتگی)")).toBeTruthy();

    fireEvent.press(screen.getByText("خلاصه‌سازی (تقویم هفتگی)"));
    expect(screen.getByText("مشاهده کامل ماه (تقویم ماهانه)")).toBeTruthy();

    fireEvent.press(screen.getByText("مشاهده کامل ماه (تقویم ماهانه)"));
    expect(screen.getByText("خلاصه‌سازی (تقویم هفتگی)")).toBeTruthy();
  });

  it("renders tasks for the selected day with assignee label and status", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getByText("مصرف قرص ویتامین D")).toBeTruthy();
      expect(screen.getByText("انجام‌شده")).toBeTruthy();
      expect(screen.getByText(/سارا \(من\)/)).toBeTruthy();
    });
  });
});
