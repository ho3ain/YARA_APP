/**
 * TodayCareTasks — care tasks belong to the patient's day.
 *
 * Pinned: open tasks due on the selected date (and overdue open ones on
 * today's own view) appear on Today; completed/cancelled never do; tapping
 * opens the real task detail. This is the user-visible half of "whatever a
 * companion creates must show up in that user's Today".
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme as mockTheme } from "@/src/theme/light";
import { useAccountStore } from "@/src/app/state/accountStore";

import { TodayCareTasks } from "./TodayCareTasks";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";

const mockList = jest.fn();
const mockRefNavigate = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  careTasksApi: { list: (params: unknown) => mockList(params) },
  connectionApi: { list: jest.fn() },
  careHandoversApi: { list: jest.fn() },
}));

jest.mock("@/src/navigation", () => ({
  navigationRef: { navigate: (...args: unknown[]) => mockRefNavigate(...args) },
  Routes: {
    Root: { CareNetwork: "Root.CareNetwork" },
    CareNetwork: { TaskDetail: "CareNetwork.TaskDetail" },
  },
}));

function task(overrides: Partial<CareTask> = {}): CareTask {
  return {
    id: "task-1",
    patient_id: "patient-1",
    title: "نوار قلب همراه بیمار باشد",
    description: null,
    status: "pending",
    priority: "normal",
    due_at: new Date().toISOString(),
    created_by_user_id: "companion-user",
    assigned_to_user_id: null,
    patient_confirmation_required: false,
    patient_confirmation_status: "not_required",
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
    completed_at: null,
    ...overrides,
  } as CareTask;
}

function renderSection() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <TodayCareTasks selectedDate={new Date()} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useAccountStore.setState({
    selfPatient: { patient_id: "patient-1" },
    accountInfo: { userId: "user-1", email: "a@b.c", role: "patient" },
  } as never);
});

it("shows today's open companion-created task and opens its detail", async () => {
  mockList.mockResolvedValue({
    items: [
      task(),
      task({ id: "t2", title: "انجام‌شده", status: "completed" }),
      task({ id: "t3", title: "لغوشده", status: "cancelled" }),
      task({ id: "t4", title: "هفتهٔ بعد", due_at: new Date(Date.now() + 7 * 86_400_000).toISOString() }),
    ],
    page: 1, limit: 50, total: 4, total_pages: 1,
  });
  renderSection();

  await waitFor(() => expect(screen.getByText("نوار قلب همراه بیمار باشد")).toBeTruthy());
  expect(screen.getByText("وظایف مراقبتی")).toBeTruthy();
  expect(screen.getByTestId("today-care-tasks-explanation")).toBeTruthy();
  expect(screen.getByText(/جدا از یادآورهای دارو و اندازه‌گیری/)).toBeTruthy();
  expect(screen.queryByText("انجام‌شده")).toBeNull();
  expect(screen.queryByText("لغوشده")).toBeNull();
  expect(screen.queryByText("هفتهٔ بعد")).toBeNull();

  fireEvent.press(screen.getByText("نوار قلب همراه بیمار باشد"));
  expect(mockRefNavigate).toHaveBeenCalledWith("Root.CareNetwork", {
    screen: "CareNetwork.TaskDetail",
    params: { taskId: "task-1" },
  });
});

it("renders nothing when the day has no open care tasks", async () => {
  mockList.mockResolvedValue({ items: [], page: 1, limit: 50, total: 0, total_pages: 0 });
  renderSection();
  await waitFor(() => expect(mockList).toHaveBeenCalled());
  expect(screen.queryByText("وظایف مراقبتی")).toBeNull();
});

it("T-10: care cards carry the medication-card chrome (radius/border/padding) and RTL", async () => {
  mockList.mockResolvedValue({
    items: [task()],
    page: 1, limit: 50, total: 1, total_pages: 0,
  });
  renderSection();

  const row = await screen.findByLabelText(/وظیفه: نوار قلب همراه بیمار باشد/);
  const rawStyle = row.props.style as
    | ((state: { pressed: boolean }) => unknown)
    | unknown;
  const flat = StyleSheet.flatten(
    (typeof rawStyle === "function"
      ? (rawStyle as (state: { pressed: boolean }) => unknown)({
          pressed: false,
        })
      : rawStyle) as never,
  ) as Record<string, unknown>;

  // Same chrome tokens as ReminderTimelineItem cards on Today.
  expect(flat.borderRadius).toBe(mockTheme.radius["2xl"]);
  expect(flat.borderColor).toBe(mockTheme.colors.border.secondary);
  expect(flat.padding).toBe(mockTheme.spacing.md);
  expect(flat.direction).toBe("rtl");
});
