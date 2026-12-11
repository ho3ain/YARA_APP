/**
 * Care task screens — list, detail, create (finalized UI contract).
 *
 * Pinned: the list opens with the hero image (no intro copy), cancelled
 * tasks are gone from the working list, and «ساخت وظیفهٔ جدید» closes the
 * page; detail centers the title, shows status + Jalali date in one row,
 * assigns via shared Buttons carrying real companion names, and cancels
 * only through the canonical confirmation Dialog, leaving for the task
 * list after the server confirms; create uses the due switch (tomorrow
 * 08:00 by default), a priority selection popup, the app Checkbox, and
 * submits the picked due moment.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme as mockTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { useAccountStore } from "@/src/app/state/accountStore";

import { CareTasksScreen } from "./CareTasksScreen";
import { CareTaskDetailScreen } from "./CareTaskDetailScreen";
import { CareTaskCreateScreen } from "./CareTaskCreateScreen";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";
import type { Connection } from "../types/connection.types";

const mockList = jest.fn();
const mockGetTask = jest.fn();
const mockCancel = jest.fn();
const mockCreate = jest.fn();
const mockListConnections = jest.fn();
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockRouteParams: Record<string, string> = { patientId: "patient-1" };

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  careTasksApi: {
    list: (params: unknown) => mockList(params),
    get: (id: string) => mockGetTask(id),
    cancel: (id: string) => mockCancel(id),
    create: (body: unknown) => mockCreate(body),
    complete: jest.fn(),
    confirm: jest.fn(),
    assign: jest.fn(),
  },
  connectionApi: {
    list: (params: unknown) => mockListConnections(params),
    get: jest.fn(),
    getActivity: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20, total_pages: 0 }),
    updatePermissions: jest.fn(),
    revoke: jest.fn(),
    extend: jest.fn(),
    setNotificationMute: jest.fn().mockResolvedValue({ muted: true }),
  },
  careHandoversApi: { list: jest.fn(), create: jest.fn(), acknowledge: jest.fn(), decline: jest.fn() },
}));

jest.mock("@/src/lib/net/useIsOffline", () => ({
  useIsOffline: () => false,
}));

jest.mock("uuid", () => ({ v4: () => "test-uuid" }));

jest.mock("@/src/features/reminder/components/calendar/CalendarPickerModal", () => ({
  CalendarPickerModal: () => null,
}));
jest.mock("@/src/features/reminder/components/time-picker/ReminderTimePickerModal", () => ({
  ReminderTimePickerModal: () => null,
}));

function task(overrides: Partial<CareTask> = {}): CareTask {
  return {
    id: "task-1",
    patient_id: "patient-1",
    title: "نوار قلب همراه بیمار باشد",
    description: "دستگاه نوار قلب را برای ویزیت فردا آماده کن",
    status: "pending",
    priority: "normal",
    due_at: new Date(Date.now() + 86_400_000).toISOString(),
    created_by_user_id: "user-1",
    assigned_to_user_id: null,
    patient_confirmation_required: false,
    patient_confirmation_status: "not_required",
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
    completed_at: null,
    ...overrides,
  } as CareTask;
}

function renderWithQuery(node: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = { patientId: "patient-1" };
  useAccountStore.setState({
    selfPatient: { patient_id: "patient-1" },
    accountInfo: { userId: "user-1", email: "a@b.c", role: "patient" },
  } as never);
  mockListConnections.mockResolvedValue({ items: [], page: 1, limit: 20, total: 0, total_pages: 0 });
});

describe("CareTasksScreen", () => {
  it("shows the hero image, hides cancelled tasks, create closes the page", async () => {
    mockList.mockResolvedValue({
      items: [task(), task({ id: "task-2", title: "وظیفهٔ لغوشده", status: "cancelled" })],
      page: 1, limit: 50, total: 2, total_pages: 1,
    });
    renderWithQuery(<CareTasksScreen />);

    await waitFor(() => expect(screen.getByText("نوار قلب همراه بیمار باشد")).toBeTruthy());
    expect(screen.getByLabelText("تصویر همراهی در مراقبت")).toBeTruthy();
    expect(screen.queryByText("وظیفهٔ لغوشده")).toBeNull();
    expect(screen.queryByText(/وظیفه‌های مشترکی که خودتان ساخته‌اید/)).toBeNull();
    expect(screen.getByText("ساخت وظیفهٔ جدید")).toBeTruthy();
    expect(screen.getByText("در انتظار")).toBeTruthy();
  });
});

describe("CareTaskDetailScreen", () => {
  beforeEach(() => {
    mockRouteParams = { taskId: "task-1" };
  });

  it("centers the title and puts status + Jalali date in one row", async () => {
    mockGetTask.mockResolvedValue(task());
    renderWithQuery(<CareTaskDetailScreen />);

    const title = await screen.findByText("نوار قلب همراه بیمار باشد");
    expect(title.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ textAlign: "center" })]),
    );
    expect(screen.getByText("در انتظار")).toBeTruthy();
    expect(screen.getByText(/ساعت/)).toBeTruthy();
  });

  it("cancel needs the confirmation Dialog, then leaves for the task list", async () => {
    mockGetTask.mockResolvedValue(task());
    mockCancel.mockResolvedValue(task({ status: "cancelled" }));
    renderWithQuery(<CareTaskDetailScreen />);

    await waitFor(() => expect(screen.getByText("لغو وظیفه")).toBeTruthy());
    fireEvent.press(screen.getByText("لغو وظیفه"));
    await waitFor(() => expect(screen.getByText(/آیا از لغو وظیفهٔ/)).toBeTruthy());
    fireEvent.press(screen.getByText("بله، لغو شود"));
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith("task-1"));
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Tasks),
    );
  });

  it("assign offers shared Buttons with real companion names", async () => {
    mockGetTask.mockResolvedValue(task());
    const conn: Partial<Connection> = {
      id: "conn-1",
      status: "active",
      acceptor_account_id: "acc-2",
      counterparty_display_name: "علی محمدی",
    };
    mockListConnections.mockResolvedValue({ items: [conn], page: 1, limit: 20, total: 1, total_pages: 1 });
    renderWithQuery(<CareTaskDetailScreen />);

    await waitFor(() => expect(screen.getByText("واگذاری به علی محمدی")).toBeTruthy());
    expect(screen.queryByText(/فقط همراهی که از بیمار مجوز/)).toBeNull();
  });
});

describe("CareTaskCreateScreen", () => {
  beforeEach(() => {
    mockRouteParams = { patientId: "patient-1" };
  });

  it("due switch defaults to tomorrow at 08:00 and submits it", async () => {
    mockCreate.mockResolvedValue(task());
    renderWithQuery(<CareTaskCreateScreen />);

    fireEvent.changeText(screen.getByLabelText(/عنوان وظیفه/), "تهیهٔ داروی ماهانه");
    fireEvent.press(screen.getByLabelText(/موعد انجام/));
    await waitFor(() => expect(screen.getByText("۰۸:۰۰")).toBeTruthy());
    fireEvent.press(screen.getByText("ساخت وظیفه"));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    const body = mockCreate.mock.calls[0][0] as { due_at?: string; priority: string };
    const due = new Date(body.due_at ?? "");
    expect(due.getHours()).toBe(8);
    expect(due.getMinutes()).toBe(0);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(due.getDate()).toBe(tomorrow.getDate());
    expect(body.priority).toBe("normal");
  });

  it("priority is chosen from the selection popup", async () => {
    mockCreate.mockResolvedValue(task());
    renderWithQuery(<CareTaskCreateScreen />);

    fireEvent.press(screen.getByLabelText(/اولویت: معمولی/));
    await waitFor(() => expect(screen.getByText("انتخاب اولویت")).toBeTruthy());
    fireEvent.press(screen.getByText("فوری"));
    fireEvent.changeText(screen.getByLabelText(/عنوان وظیفه/), "تماس با پزشک");
    fireEvent.press(screen.getByText("ساخت وظیفه"));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect((mockCreate.mock.calls[0][0] as { priority: string }).priority).toBe("urgent");
  });

  it("selects appointment category and submits with appointment task_type", async () => {
    mockCreate.mockResolvedValue(task({ task_type: "appointment" } as any));
    renderWithQuery(<CareTaskCreateScreen />);

    // Click on appointment category chip
    await waitFor(() => expect(screen.getByText("قرارهای ملاقات و بالینی")).toBeTruthy());
    fireEvent.press(screen.getByText("قرارهای ملاقات و بالینی"));

    fireEvent.changeText(screen.getByLabelText(/عنوان وظیفه/), "ویزیت دکتر قلب");
    fireEvent.press(screen.getByText("ساخت وظیفه"));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    const body = mockCreate.mock.calls[0][0] as { task_type: string; title: string };
    expect(body.task_type).toBe("appointment");
    expect(body.title).toBe("ویزیت دکتر قلب");
  });
});
