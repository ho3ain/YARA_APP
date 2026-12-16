/**
 * EditConnectionPermissionsScreen — the merged view+edit permissions page.
 *
 * Regression pin: the wire speaks snake_case (`view_medications`) while the
 * checklist keys are catalog ids. Previously the raw wire values were fed
 * straight into the checklist, so a companion WITH permissions opened this
 * page with nothing checked. Loading must normalize to the catalog.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme as mockTheme } from "@/src/theme/light";

import { EditConnectionPermissionsScreen } from "./EditConnectionPermissionsScreen";
import type { Connection } from "../types/connection.types";

const mockGet = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: { connectionId: "conn-1" } }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    get: (id: string) => mockGet(id),
    updatePermissions: jest.fn(),
    list: jest.fn(),
  },
}));

function wireConnection(): Connection {
  return {
    id: "conn-1",
    requester_person_id: "p-1",
    acceptor_account_id: "a-2",
    acceptor_person_id: "p-2",
    target_person_id: "p-3",
    connection_type: "caregiver",
    counterparty_display_name: "علی محمدی",
    // Wire form, exactly as the API returns it.
    permissions: ["view_medications", "manage_care_tasks"] as unknown as Connection["permissions"],
    status: "active",
    created_at: "2026-08-01T10:00:00Z",
    revoked_at: null,
    expires_at: null,
  };
}

it("checks the boxes the companion actually has (snake_case wire form)", async () => {
  mockGet.mockResolvedValue(wireConnection());
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  render(
    <QueryClientProvider client={qc}>
      <EditConnectionPermissionsScreen />
    </QueryClientProvider>,
  );

  const meds = await screen.findByLabelText(/مشاهده داروها/);
  expect(meds.props.accessibilityState?.checked ?? meds.props["aria-checked"]).toBeTruthy();
  const tasks = await screen.findByLabelText(/مدیریت وظایف مراقبتی/);
  expect(tasks.props.accessibilityState?.checked ?? tasks.props["aria-checked"]).toBeTruthy();
  const reports = await screen.findByLabelText(/مشاهده گزارش‌های سلامت/);
  expect(reports.props.accessibilityState?.checked ?? reports.props["aria-checked"]).toBeFalsy();
});

it("page title is the merged permissions page name", async () => {
  mockGet.mockResolvedValue(wireConnection());
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  render(
    <QueryClientProvider client={qc}>
      <EditConnectionPermissionsScreen />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByText("مدیریت دسترسی‌ها")).toBeTruthy());
});
