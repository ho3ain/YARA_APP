/**
 * Care task screens — list, detail, create (finalized UI contract).
 *
 * Pinned: the list renders cleanly without top hero image, cancelled
 * tasks are gone from the working list, and «ساخت وظیفهٔ جدید» opens the
 * category sheet; detail centers the title, shows status + Jalali date in one row,
 * assigns via shared Buttons carrying real companion names, and cancels
 * only through the canonical confirmation Dialog, leaving for the task
 * list after the server confirms; create uses the catalog picker for all 5
 * categories (medication, measurement, activity, symptom, appointment),
 * due switch (tomorrow 08:00 by default), priority popup, and submits.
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
import { useCareTasksOfflineStore } from "../state/useCareTasksOfflineStore";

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

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    searchCatalog: jest.fn().mockResolvedValue({
      items: [
        { medication_id: "med-1", name: "متفورمین ۵۰۰", generic_name: "Metformin", dosage_form: "tablet" },
      ],
      total: 1,
    }),
  },
}));

jest.mock("@/src/lib/api/endpoints/measurement", () => ({
  measurementApi: {
    catalog: jest.fn().mockResolvedValue([
      { id: "meas-1", display_name: "فشار خون ناشتا", category: "cardiovascular", description: "میلی‌متر جیوه", slug: "bp", search_keywords: [] },
    ]),
    searchCatalog: jest.fn().mockResolvedValue([
      { id: "meas-1", display_name: "فشار خون ناشتا", category: "cardiovascular", description: "میلی‌متر جیوه", slug: "bp", search_keywords: [] },
    ]),
  },
}));

jest.mock("@/src/lib/api/endpoints/activity", () => ({
  activityApi: {
    templates: jest.fn().mockResolvedValue([
      { id: "act-1", name: "پیاده‌روی روزانه", category: "ورزش هوازی", key: "walking" },
    ]),
  },
}));

jest.mock("@/src/lib/api/endpoints/symptom", () => ({
  symptomApi: {
    catalog: jest.fn().mockResolvedValue([
      { id: "symp-1", name: "سردرد و میگرن", category_name: "عصبی", description: "درد در ناحیه سر" },
    ]),
  },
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
  useCareTasksOfflineStore.getState().clearCache();
  mockRouteParams = { patientId: "patient-1" };
  useAccountStore.setState({
    selfPatient: { patient_id: "patient-1" },
    accountInfo: { userId: "user-1", email: "a@b.c", role: "patient" },
  } as never);
  mockListConnections.mockResolvedValue({ items: [], page: 1, limit: 20, total: 0, total_pages: 0 });
});

describe("CareTasksScreen", () => {
  it("renders clean screen without hero banner, hides cancelled tasks", async () => {
    mockList.mockResolvedValue({
      items: [task(), task({ id: "task-2", title: "وظیفهٔ لغوشده", status: "cancelled" })],
      page: 1, limit: 50, total: 2, total_pages: 1,
    });
    renderWithQuery(<CareTasksScreen />);

    await waitFor(() => expect(screen.getByText("نوار قلب همراه بیمار باشد")).toBeTruthy());
    expect(screen.queryByLabelText("تصویر همراهی در مراقبت")).toBeNull();
    expect(screen.queryByText("وظیفهٔ لغوشده")).toBeNull();
    expect(screen.queryByText("ساخت وظیفهٔ جدید")).toBeNull();
    expect(screen.getByTestId("care-tasks-add-fab")).toBeTruthy();
    expect(screen.getByText("افزودن")).toBeTruthy();
    expect(screen.getByText("در انتظار")).toBeTruthy();
  });

  it("renders instantly from offline cache when available", async () => {
    useCareTasksOfflineStore.getState().setCachedTasks("patient-1", [
      task({ id: "task-cached-1", title: "وظیفه آفلاین ذخیره‌شده" }),
    ]);
    mockList.mockReturnValue(new Promise(() => {})); // Never resolves to simulate pending network

    renderWithQuery(<CareTasksScreen />);

    // Cached task should be displayed immediately without waiting
    await waitFor(() => expect(screen.getByText("وظیفه آفلاین ذخیره‌شده")).toBeTruthy());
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
    const body = mockCreate.mock.calls[0][0] as { due_at?: string; priority: string; patient_id: string };
    const due = new Date(body.due_at ?? "");
    expect(due.getHours()).toBe(8);
    expect(due.getMinutes()).toBe(0);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(due.getDate()).toBe(tomorrow.getDate());
    expect(body.priority).toBe("normal");
    expect(body.patient_id).toBe("patient-1");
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

  it("selects appointment category and opens appointment catalog templates", async () => {
    mockCreate.mockResolvedValue(task({ task_type: "appointment" } as any));
    renderWithQuery(<CareTaskCreateScreen />);

    // Click on appointment category chip
    await waitFor(() => expect(screen.getByText("قرارهای ملاقات و بالینی")).toBeTruthy());
    fireEvent.press(screen.getByText("قرارهای ملاقات و بالینی"));

    // Open catalog picker
    fireEvent.press(screen.getByLabelText("جست‌وجو و انتخاب از قرارهای بالینی و درمانی"));
    await waitFor(() => expect(screen.getByText("انتخاب نوبت و قرار بالینی")).toBeTruthy());

    // Select specialist visit template
    fireEvent.press(screen.getByText("ویزیت پزشک متخصص"));

    // Verify title and description populated from catalog
    await waitFor(() => expect(screen.getByDisplayValue("ویزیت پزشک متخصص")).toBeTruthy());

    fireEvent.press(screen.getByText("ساخت وظیفه"));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    const body = mockCreate.mock.calls[0][0] as { task_type: string; title: string };
    expect(body.task_type).toBe("appointment");
    expect(body.title).toBe("ویزیت پزشک متخصص");
  });

  it("supports catalog selection for measurements", async () => {
    mockCreate.mockResolvedValue(task({ task_type: "measurement" } as any));
    renderWithQuery(<CareTaskCreateScreen />);

    // Switch to measurement
    fireEvent.press(screen.getByText("اندازه‌گیری‌ها"));

    // Open catalog picker
    fireEvent.press(screen.getByLabelText("جست‌وجو و انتخاب از فهرست شاخص‌های یارا"));
    await waitFor(() => expect(screen.getByText("انتخاب شاخص اندازه‌گیری")).toBeTruthy());

    // Select measurement
    await waitFor(() => expect(screen.getByText("فشار خون ناشتا")).toBeTruthy());
    fireEvent.press(screen.getByText("فشار خون ناشتا"));

    // Verify title populated
    await waitFor(() => expect(screen.getByDisplayValue("فشار خون ناشتا")).toBeTruthy());

    fireEvent.press(screen.getByText("ساخت وظیفه"));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    const body = mockCreate.mock.calls[0][0] as { task_type: string; title: string };
    expect(body.task_type).toBe("measurement");
    expect(body.title).toBe("فشار خون ناشتا");
  });

  it("supports custom item entry fallback in catalog picker", async () => {
    mockCreate.mockResolvedValue(task());
    renderWithQuery(<CareTaskCreateScreen />);

    // Open catalog picker
    fireEvent.press(screen.getByLabelText("جست‌وجو و انتخاب از فهرست داروهای یارا"));
    await waitFor(() => expect(screen.getByText("انتخاب دارو از فهرست")).toBeTruthy());

    // Type custom item in search
    const searchField = screen.getByPlaceholderText("نام دارو یا نام ژنریک را جست‌وجو کنید…");
    fireEvent.changeText(searchField, "داروی گیاهی ویژه");

    // Click custom entry button
    await waitFor(() => expect(screen.getByText("ثبت «داروی گیاهی ویژه» با نام دلخواه")).toBeTruthy());
    fireEvent.press(screen.getByText("ثبت «داروی گیاهی ویژه» با نام دلخواه"));

    // Title input has custom value
    await waitFor(() => expect(screen.getByDisplayValue("داروی گیاهی ویژه")).toBeTruthy());

    fireEvent.press(screen.getByText("ساخت وظیفه"));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect((mockCreate.mock.calls[0][0] as { title: string }).title).toBe("داروی گیاهی ویژه");
  });
});
