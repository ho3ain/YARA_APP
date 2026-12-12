/**
 * Care task screens — list, detail, and wizard navigation.
 *
 * Pinned: the list renders cleanly without top hero image, cancelled
 * tasks are gone from the working list, and «افزودن» FAB opens the
 * category sheet navigating directly to the respective wizard;
 * detail centers the title, shows status + Jalali date in one row,
 * assigns via shared Buttons carrying real companion names, and cancels
 * only through the canonical confirmation Dialog.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme as mockTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { useAccountStore } from "@/src/app/state/accountStore";

import { CareTasksScreen } from "./CareTasksScreen";
import { CareTaskDetailScreen } from "./CareTaskDetailScreen";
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

jest.mock("@/src/lib/net/useIsOffline", () => ({
  useIsOffline: () => false,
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

  it("opens add sheet and navigates to medication wizard when selecting medication", async () => {
    mockList.mockResolvedValue({ items: [], page: 1, limit: 50, total: 0, total_pages: 0 });
    renderWithQuery(<CareTasksScreen />);

    fireEvent.press(screen.getByTestId("care-tasks-add-fab"));
    await waitFor(() => expect(screen.getByLabelText("افزودن وظیفه در دسته‌بندی داروها و تزریقات")).toBeTruthy());
    fireEvent.press(screen.getByLabelText("افزودن وظیفه در دسته‌بندی داروها و تزریقات"));

    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.SelectMedication, {
      patientId: "patient-1",
    });
  });

  it("navigates to measurement wizard when selecting measurement", async () => {
    mockList.mockResolvedValue({ items: [], page: 1, limit: 50, total: 0, total_pages: 0 });
    renderWithQuery(<CareTasksScreen />);

    fireEvent.press(screen.getByTestId("care-tasks-add-fab"));
    await waitFor(() => expect(screen.getByLabelText("افزودن وظیفه در دسته‌بندی اندازه‌گیری‌ها")).toBeTruthy());
    fireEvent.press(screen.getByLabelText("افزودن وظیفه در دسته‌بندی اندازه‌گیری‌ها"));

    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.SelectMeasurement, {
      patientId: "patient-1",
    });
  });

  it("navigates to activity wizard when selecting activity", async () => {
    mockList.mockResolvedValue({ items: [], page: 1, limit: 50, total: 0, total_pages: 0 });
    renderWithQuery(<CareTasksScreen />);

    fireEvent.press(screen.getByTestId("care-tasks-add-fab"));
    await waitFor(() => expect(screen.getByLabelText("افزودن وظیفه در دسته‌بندی فعالیت‌ها و تمرینات")).toBeTruthy());
    fireEvent.press(screen.getByLabelText("افزودن وظیفه در دسته‌بندی فعالیت‌ها و تمرینات"));

    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.SelectActivity, {
      patientId: "patient-1",
    });
  });

  it("navigates to symptom wizard when selecting symptom", async () => {
    mockList.mockResolvedValue({ items: [], page: 1, limit: 50, total: 0, total_pages: 0 });
    renderWithQuery(<CareTasksScreen />);

    fireEvent.press(screen.getByTestId("care-tasks-add-fab"));
    await waitFor(() => expect(screen.getByLabelText("افزودن وظیفه در دسته‌بندی علائم و حال‌روحی")).toBeTruthy());
    fireEvent.press(screen.getByLabelText("افزودن وظیفه در دسته‌بندی علائم و حال‌روحی"));

    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.SelectSymptom, {
      patientId: "patient-1",
    });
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
