/**
 * Phase-2 completion evidence: legacy Pro consistency, offline sync states,
 * full visibility of the 19 open decisions, and the backend-precondition
 * notice. No renderer is stubbed; only the HTTP client is mocked.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import type { Entitlements } from "./types";
import { useAuthStore } from "@/src/app/state/authStore";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useProStore } from "@/src/features/pro/state/proStore";
import { useProEntitlementSync } from "@/src/features/pro/hooks/useProEntitlementSync";
import { OpenDecisionsNotice } from "./components/OpenDecisionsNotice";
import { BackendPreconditionsNotice, BACKEND_PRECONDITIONS } from "./components/BackendPreconditionsNotice";
import { ConsultationSyncStatusChip } from "./components/ConsultationSyncStatusChip";
import { OPEN_DECISION_KEYS, OPEN_DECISION_LABELS } from "./constants";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));

jest.mock("uuid", () => ({ v4: () => "phase2-op-id" }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const mockEntitlements = jest.fn();
jest.mock("@/src/lib/api/endpoints", () => ({
  consultationCommerceApi: { entitlements: (...args: unknown[]) => mockEntitlements(...args) },
  consultationSubscriptionsApi: { plans: jest.fn(async () => []) },
  consultationCatalogApi: { serviceTypes: jest.fn(async () => []) },
  consultationCasesApi: {},
}));

const entitlements = (proQuota: number): Entitlements => ({
  cash_minor: 0,
  compensatory_minor: 0,
  free_trial: 2,
  pro_quota: proQuota,
  currency: "IRR",
  trial_wiped_by_pro: false,
  emergency: {
    warning_required: true,
    notice_text_fa: null,
    legal_approval_pending: true,
    automatic_detection: false,
    immediate_response_promise: false,
  },
  allowed_file_mime_types: ["image/png"],
  open_decisions: [...OPEN_DECISION_KEYS],
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
  >
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  jest.clearAllMocks();
  useProStore.getState().clearEntitlement();
  useOfflineQueue.setState({ queue: [], lastSyncTime: null });
  useAuthStore.getState().setSessionUser({
    user_id: "user-1",
    email: null,
    role: "patient",
    onboarding_completed: true,
  } as never);
});

describe("legacy Pro card — connected to the real backend", () => {
  it("reports «not_entitled» when the server answers with no Pro quota", async () => {
    mockEntitlements.mockResolvedValue(entitlements(0));
    renderHook(() => useProEntitlementSync(), { wrapper });
    await waitFor(() =>
      expect(useProStore.getState().entitlement.status).toBe("not_entitled"),
    );
    expect(useProStore.getState().entitlement.plan).toBeNull();
  });

  it("reports «active» only when the server reports remaining quota, inventing no dates", async () => {
    mockEntitlements.mockResolvedValue(entitlements(8));
    renderHook(() => useProEntitlementSync(), { wrapper });
    await waitFor(() =>
      expect(useProStore.getState().entitlement.status).toBe("active"),
    );
    const state = useProStore.getState().entitlement;
    expect(state.status).toBe("active");
    expect(state.current_period_end).toBeNull();
    expect(state.renews_at).toBeNull();
  });

  it("does not query the commerce endpoint for a non-patient role", () => {
    useAuthStore.getState().setSessionUser({
      user_id: "user-2",
      email: null,
      role: "caregiver",
      onboarding_completed: true,
    } as never);
    mockEntitlements.mockResolvedValue(entitlements(0));
    renderHook(() => useProEntitlementSync(), { wrapper });
    expect(mockEntitlements).not.toHaveBeenCalled();
  });
});

describe("all 19 open decisions are reachable in the UI", () => {
  it("shows a preview and expands to every server key", () => {
    render(<OpenDecisionsNotice entitlements={entitlements(0)} />);
    expect(screen.getByTestId("open-decisions-notice")).toBeTruthy();
    expect(screen.getByTestId("open-decisions-toggle")).toBeTruthy();
    fireEvent.press(screen.getByTestId("open-decisions-toggle"));
    for (const key of OPEN_DECISION_KEYS) {
      expect(screen.getByText(`• ${OPEN_DECISION_LABELS[key] ?? key}`)).toBeTruthy();
    }
  });
});

describe("backend preconditions are visible, not hidden", () => {
  it("lists every backend gap without offering a fake action", () => {
    render(<BackendPreconditionsNotice />);
    expect(screen.getByTestId("backend-preconditions-notice")).toBeTruthy();
    for (const item of BACKEND_PRECONDITIONS) {
      expect(screen.getByText(`• ${item}`)).toBeTruthy();
    }
  });
});

describe("offline sync status — pending, blocked, retrying", () => {
  it("pending items are never presented as «ثبت شد»", () => {
    useOfflineQueue.setState({
      queue: [
        {
          operationId: "op-1",
          ownerUserId: "user-1",
          action: "CREATE_CONSULTATION_CASE",
          payload: {},
          idempotencyKey: "k-1",
          createdAt: Date.now(),
          retryCount: 0,
        },
      ],
      lastSyncTime: null,
    });
    render(<ConsultationSyncStatusChip action="CREATE_CONSULTATION_CASE" />);
    expect(screen.getByText(/در صف همگامسازی/)).toBeTruthy();
    expect(screen.queryByText(/ثبت شد/)).toBeNull();
  });

  it("a deterministic server rejection is shown as a permanent block", () => {
    useOfflineQueue.setState({
      queue: [
        {
          operationId: "op-2",
          ownerUserId: "user-1",
          action: "CREATE_CONSULTATION_CASE",
          payload: {},
          idempotencyKey: "k-2",
          createdAt: Date.now(),
          retryCount: 1,
          blockedStatus: 409,
        },
      ],
      lastSyncTime: null,
    });
    render(<ConsultationSyncStatusChip action="CREATE_CONSULTATION_CASE" />);
    expect(screen.getByText(/رد دائمی توسط سرور/)).toBeTruthy();
  });

  it("another account's queued item is not shown", () => {
    useOfflineQueue.setState({
      queue: [
        {
          operationId: "op-3",
          ownerUserId: "someone-else",
          action: "CREATE_CONSULTATION_CASE",
          payload: {},
          idempotencyKey: "k-3",
          createdAt: Date.now(),
          retryCount: 0,
        },
      ],
      lastSyncTime: null,
    });
    render(<ConsultationSyncStatusChip action="CREATE_CONSULTATION_CASE" />);
    expect(screen.queryByText(/در صف همگامسازی/)).toBeNull();
  });
});
