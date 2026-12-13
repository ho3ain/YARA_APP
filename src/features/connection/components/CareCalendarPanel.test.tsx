import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CareCalendarPanel } from "./CareCalendarPanel";
import { lightTheme as mockTheme } from "@/src/theme/light";
import { getTodayJalaliDate, getJalaliMonthLabel } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import Toast from "react-native-toast-message";
import { Routes } from "@/src/navigation";

const mockNavigate = jest.fn();

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: jest.fn() }),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: jest.fn(),
  }),
  useRoute: () => ({ params: {} }),
  useIsFocused: () => true,
  useFocusEffect: (cb: any) => cb(),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("react-native-toast-message", () => ({
  show: jest.fn(),
  hide: jest.fn(),
}));

const mockTasksList = jest.fn();
const mockOccurrencesList = jest.fn();
const mockCompleteTask = jest.fn();
const mockConfirmTask = jest.fn();
const mockCompleteOccurrence = jest.fn();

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
    list: jest.fn().mockResolvedValue({
      items: [
        {
          id: "user-companion-d",
          counterparty_display_name: "علی رضایی",
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
      total_pages: 1,
    }),
  },
}));

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    getOccurrenceRange: (from: string, to: string, patientId?: string) =>
      mockOccurrencesList(from, to, patientId),
    completeOccurrence: (id: string) => mockCompleteOccurrence(id),
  },
}));

// Default authenticated actor is Companion C (user-companion-c)
let currentAuthenticatedUser = {
  user_id: "user-companion-c",
  patient_id: "patient-self-c",
  first_name: "مریم",
  last_name: "همراه",
};

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: any) =>
    selector({
      selfPatient: currentAuthenticatedUser,
      accountInfo: {
        userId: "user-companion-c",
        role: "caregiver",
      },
    }),
}));

function renderCalendar(patientId = "patient-a-id") {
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
    mockCompleteTask.mockResolvedValue({});
    mockConfirmTask.mockResolvedValue({});
    mockCompleteOccurrence.mockResolvedValue({});

    // Patient A's tasks:
    // 1. Task assigned to Companion C (Authenticated Actor -> "بر عهده من")
    // 2. Task assigned to Companion D (Other Caregiver -> "بر عهده دیگران")
    // 3. Task unassigned (No assignee -> "بدون مسئول")
    mockTasksList.mockResolvedValue({
      items: [
        {
          id: "task-1",
          patient_id: "patient-a-id",
          created_by_user_id: "user-companion-c",
          assigned_to_user_id: "user-companion-c",
          title: "خرید داروی انسولین",
          description: "از داروخانه دکتر اکبری",
          task_type: "medication",
          status: "pending",
          priority: "high",
          due_at: new Date().toISOString(),
          completed_at: null,
          patient_confirmation_required: false,
          patient_confirmation_status: "none",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: "task-2",
          patient_id: "patient-a-id",
          created_by_user_id: "user-companion-c",
          assigned_to_user_id: "user-companion-d",
          title: "همراهی بیمار در مطب قلب",
          description: "ساعت ۱۶:۰۰",
          task_type: "appointment",
          status: "pending",
          priority: "urgent",
          due_at: new Date().toISOString(),
          completed_at: null,
          patient_confirmation_required: true,
          patient_confirmation_status: "requested",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: "task-3",
          patient_id: "patient-a-id",
          created_by_user_id: "patient-a-id",
          assigned_to_user_id: null,
          title: "تهیه دستگاه فشارسنج",
          description: "بررسی مدل‌های استاندارد",
          task_type: "general",
          status: "pending",
          priority: "normal",
          due_at: new Date().toISOString(),
          completed_at: null,
          patient_confirmation_required: false,
          patient_confirmation_status: "none",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
      total: 3,
      page: 1,
      limit: 100,
    });

    mockOccurrencesList.mockResolvedValue([
      {
        id: "occ-1",
        reminder_id: "rem-1",
        patient_id: "patient-a-id",
        occurrence_time: new Date().toISOString(),
        status: "pending",
        reminder_title: "تزریق متفورمین",
        dosage: "۵۰۰ میلی‌گرم",
      },
    ]);
  });

  it("renders the current Jalali month and year in the header", async () => {
    const today = getTodayJalaliDate();
    const expectedMonthHeader = `${getJalaliMonthLabel(today.month)} ${toPersianDigits(today.year)}`;

    renderCalendar();

    await waitFor(() => {
      expect(screen.getByText(expectedMonthHeader)).toBeTruthy();
    });
  });

  it("toggles between weekly and monthly view using the button with dynamic text", async () => {
    renderCalendar();

    // Default is weekly view -> button offers to expand to monthly
    expect(screen.getByText("مشاهده ماهیانه")).toBeTruthy();

    fireEvent.press(screen.getByText("مشاهده ماهیانه"));
    expect(screen.getByText("مشاهده هفتگی")).toBeTruthy();

    fireEvent.press(screen.getByText("مشاهده هفتگی"));
    expect(screen.getByText("مشاهده ماهیانه")).toBeTruthy();
  });

  it("navigates between months in monthly mode and returns to today", async () => {
    renderCalendar();

    // Switch to monthly mode
    fireEvent.press(screen.getByText("مشاهده ماهیانه"));

    const prevButton = screen.getByLabelText("ماه قبل");
    const nextButton = screen.getByLabelText("ماه بعد");

    fireEvent.press(prevButton);
    expect(screen.getByLabelText("بازگشت به ماه جاری")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("بازگشت به ماه جاری"));
    expect(screen.queryByLabelText("بازگشت به ماه جاری")).toBeNull();

    fireEvent.press(nextButton);
    expect(screen.getByLabelText("بازگشت به ماه جاری")).toBeTruthy();
  });

  it("Scenario C & D: Correctly evaluates responsibility for Authenticated Actor Companion C", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText(/خرید داروی انسولین/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/همراهی بیمار در مطب قلب/).length).toBeGreaterThanOrEqual(1);
    });

    // Filter by "بر عهده من" -> Only Companion C's task should be visible
    const myTasksFilter = screen.getByRole("button", { name: /^بر عهده من،/ });
    fireEvent.press(myTasksFilter);

    expect(screen.getByText(/خرید داروی انسولین/)).toBeTruthy();
    expect(screen.queryByText(/همراهی بیمار در مطب قلب/)).toBeNull();

    // Filter by "بر عهده دیگران" -> Companion D's task and Patient's reminder should be visible
    const otherTasksFilter = screen.getByRole("button", { name: /^بر عهده دیگران،/ });
    fireEvent.press(otherTasksFilter);

    expect(screen.getByText(/همراهی بیمار در مطب قلب/)).toBeTruthy();
    expect(screen.queryByText(/خرید داروی انسولین/)).toBeNull();

    // Filter by "بدون مسئول" -> Unassigned task should be visible
    const unassignedFilter = screen.getByRole("button", { name: /^بدون مسئول،/ });
    fireEvent.press(unassignedFilter);

    expect(screen.getByText(/تهیه دستگاه فشارسنج/)).toBeTruthy();
    expect(screen.queryByText(/خرید داروی انسولین/)).toBeNull();
  });

  it("filters items by program type (Medications vs Tasks)", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText(/خرید داروی انسولین/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/تزریق متفورمین/)).toBeTruthy();
    });

    // Tap on Medications filter
    const medsFilter = screen.getByRole("button", { name: /^داروها،/ });
    fireEvent.press(medsFilter);

    expect(screen.getByText(/تزریق متفورمین/)).toBeTruthy();
    expect(screen.queryByText(/خرید داروی انسولین/)).toBeNull();

    // Tap on Tasks filter
    const tasksFilter = screen.getByRole("button", { name: /^وظایف مراقبتی،/ });
    fireEvent.press(tasksFilter);

    expect(screen.getByText(/خرید داروی انسولین/)).toBeTruthy();
    expect(screen.queryByText(/تزریق متفورمین/)).toBeNull();
  });

  it("renders Prioritized Attention Section for items needing confirmation or urgent priority", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText("نیازمند پیگیری").length).toBeGreaterThanOrEqual(1);
    });
  });

  it("reverts Optimistic UI completion and shows Error Toast if API call fails", async () => {
    mockCompleteTask.mockRejectedValueOnce(new Error("Network timeout"));

    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText(/خرید داروی انسولین/).length).toBeGreaterThanOrEqual(1);
    });

    const completeBtn = screen.getAllByRole("button", { name: /ثبت انجام خرید داروی انسولین/ })[0];
    fireEvent.press(completeBtn);

    await waitFor(() => {
      expect(mockCompleteTask).toHaveBeenCalledWith("task-1");
    });

    await waitFor(() => {
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "error",
          text1: "خطا در ثبت وضعیت",
        }),
      );
    });
  });

  it("allows patient confirmation on tasks requiring it with error rollback on failure", async () => {
    mockConfirmTask.mockRejectedValueOnce(new Error("Server error"));

    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText("تأیید بیمار").length).toBeGreaterThanOrEqual(1);
    });

    const confirmBtn = screen.getAllByRole("button", { name: /تأیید انجام .* توسط بیمار/ })[0];
    fireEvent.press(confirmBtn);

    await waitFor(() => {
      expect(mockConfirmTask).toHaveBeenCalledWith("task-2");
    });

    await waitFor(() => {
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "error",
          text1: "خطا در تأیید بیمار",
        }),
      );
    });
  });

  it("navigates to CareTaskDetailScreen when a care task card is pressed", async () => {
    renderCalendar();

    await waitFor(() => {
      expect(screen.getAllByText(/خرید داروی انسولین/).length).toBeGreaterThanOrEqual(1);
    });

    const taskCard = screen.getByRole("button", { name: /^خرید داروی انسولین،/ });
    fireEvent.press(taskCard);

    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.TaskDetail, {
      taskId: "task-1",
    });
  });
});
