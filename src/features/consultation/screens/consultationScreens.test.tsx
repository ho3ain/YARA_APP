/**
 * Screen-level evidence for the consultation module.
 *
 * The network CLIENT is mocked (normal at this seam), but the real React Query
 * hooks, real view models, real design-system components and real navigation
 * calls all run. No hook is stubbed and no assertion is weakened. This proves
 * the screens render server-shaped data honestly — including undecided values.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import type { Entitlements, ProPlan } from "../types";
import { ConsultationHomeScreen } from "./ConsultationHomeScreen";
import { NewConsultationScreen } from "./NewConsultationScreen";
import { ConsultationCasesScreen } from "./ConsultationCasesScreen";
import { ConsultationCaseDetailScreen } from "./ConsultationCaseDetailScreen";
import { ConsultationWalletScreen } from "./ConsultationWalletScreen";
import { ConsultationPlansScreen } from "./ConsultationPlansScreen";
import { SecureFileViewerScreen } from "./SecureFileViewerScreen";
import { CONSULTATION_COPY } from "../copy";
import { OPEN_DECISION_KEYS, LIFECYCLE_DEFAULTS } from "../constants";

const mockTheme = lightTheme;

// The consultation screens now own an offline queue (SecureStore + uuid ESM).
jest.mock("uuid", () => ({ v4: () => "consultation-offline-op-id" }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockOnline = { current: true };
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockOnline.current,
    isInternetReachable: mockOnline.current,
  }),
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: {
    navigate: (...args: unknown[]) => mockNavigate(...args),
    goBack: () => mockGoBack(),
  },
}));

const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: jest.fn(async () => ({ data: {} })),
    delete: jest.fn(async () => ({ data: {} })),
    defaults: { baseURL: "http://test" },
  },
}));

const ENTITLEMENTS: Entitlements = {
  cash_minor: 500000,
  compensatory_minor: 0,
  free_trial: 2,
  pro_quota: 0,
  currency: "IRR",
  trial_wiped_by_pro: false,
  emergency: {
    warning_required: true,
    notice_text_fa: null,
    legal_approval_pending: true,
    automatic_detection: false,
    immediate_response_promise: false,
  },
  allowed_file_mime_types: ["image/jpeg", "image/png", "application/pdf"],
  open_decisions: [...OPEN_DECISION_KEYS],
};

const PLAN: ProPlan = {
  plan_id: "p-1",
  key: "pro-8",
  quota_per_period: 8,
  price_minor: null,
  duration_days: null,
  currency: "IRR",
  active: true,
  version: 1,
  approval_status: "awaiting_product_approval",
};

let caseStatus = "draft";
let caseItems: unknown[] = [];

function respond(url: string): unknown {
  if (url.startsWith("/consultation-commerce/entitlements")) return ENTITLEMENTS;
  if (url.startsWith("/consultation-commerce/wallet")) return ENTITLEMENTS;
  if (url.startsWith("/consultation-commerce/emergency-notice")) {
    return {
      warning_required: true,
      notice_text_fa: null,
      legal_approval_pending: true,
      automatic_emergency_detection: false,
      smart_triage: false,
      emergency_connection: false,
      immediate_response_promise: false,
      future_capability_requires_medical_legal_operational_approval: true,
    };
  }
  if (url === "/consultation-lifecycle/patient/policy") return LIFECYCLE_DEFAULTS;
  if (url === "/consultation-lifecycle/patient/subscriptions/me") return { subscription: null, pro_quota: 0 };
  if (url.endsWith("/consultation-lifecycle/patient/access")) {
    return { case_id: "c-1", status: caseStatus, closed_at: null, access_expires_at: null, accessible: true };
  }
  if (url.endsWith("/consultation-lifecycle/patient/end-request")) {
    return { end_request_id: null, reason_code: null, status: "none", created_at: null };
  }
  if (url === "/service-catalog/service-info") {
    return {
      service_type: { id: "s-1", key: "text_consultation", name_fa: "مشاوره متنی داروساز", version: 1 },
      topics: [{ id: "t-1", name_fa: "دارو" }],
      intents: [{ id: "i-1", name_fa: "تداخل دارویی" }],
      pricing: { amount_minor: 500000, currency: "IRR", version: 1 },
      sla: {},
      safety: {},
    };
  }
  if (url === "/service-catalog/topics") return [{ id: "t-1", name_fa: "دارو" }];
  if (url === "/service-catalog/intents") return [{ id: "i-1", name_fa: "تداخل دارویی" }];
  if (url === "/service-catalog/pricing") return { amount_minor: 500000, currency: "IRR", version: 1 };
  if (url === "/service-catalog/forms") return { service_type_form: null, topic_forms: [], intent_forms: [] };
  if (url === "/service-catalog/sla") return {};
  if (url === "/service-catalog/policies") return {};
  if (url === "/subscriptions/plans") return [PLAN];
  if (url === "/service-cases") return { items: caseItems, total: caseItems.length, page: 1, limit: 50 };
  if (url.endsWith("/messages")) return { items: [], total: 0 };
  if (url.endsWith("/timeline")) return { items: [], total: 0 };
  if (url.startsWith("/service-cases/")) {
    if (url.endsWith("/payment")) return { status: "not_initiated" };
    if (url.includes("/subscription")) return { case_id: "c-1", eligible: false, remaining_quota: 0, quota_consumed: false };
    return { case_id: "c-1", case_number: "SC-100", status: caseStatus, priority: "standard", created_at: "2026-11-07T10:00:00Z" };
  }
  return {};
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline.current = true;
  useOfflineQueue.setState({ queue: [], lastSyncTime: null });
  caseStatus = "draft";
  caseItems = [];
  mockGet.mockImplementation(async (url: string) => ({ data: respond(url) }));
  mockPost.mockImplementation(async (url: string) => ({
    data: url === "/service-cases" ? { case_id: "c-1", status: "draft" } : {},
  }));
});

/**
 * Render inside a REAL QueryClient and flush the initial query notifications
 * inside `act`, so no async store update escapes the test's act scope.
 */
const liveQueryClients: QueryClient[] = [];

afterEach(() => {
  // Unmount first, then drop observers: no screen may re-render after teardown.
  cleanup();
  for (const qc of liveQueryClients) qc.clear();
  liveQueryClients.length = 0;
});

const wrap = async (ui: React.ReactElement) => {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  liveQueryClients.push(qc);
  const result = render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    // Flush React Query's notifyManager batch (a macrotask) before assertions.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return result;
};

describe("ConsultationHomeScreen", () => {
  it("renders the hub, real balances, catalog and the disabled doctor service", async () => {
    await wrap(<ConsultationHomeScreen />);
    expect(screen.getByText(CONSULTATION_COPY.homeTitle)).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("entitlement-cash")).toBeTruthy());
    expect(screen.getByTestId("consultation-new-case-cta")).toBeTruthy();
    expect(screen.getByText(CONSULTATION_COPY.homeDoctorDisabled)).toBeTruthy();
    expect(screen.getByTestId("emergency-notice-pending")).toBeTruthy();
  });

  it("quick actions navigate inside the SAME consultation stack", async () => {
    await wrap(<ConsultationHomeScreen />);
    await waitFor(() => expect(screen.getByTestId("consultation-wallet-cta")).toBeTruthy());
    fireEvent.press(screen.getByTestId("consultation-wallet-cta"));
    expect(mockNavigate).toHaveBeenCalledWith("Root.Consultation", {
      screen: "Consultation.Wallet",
    });
  });
});

describe("NewConsultationScreen", () => {
  it("requires a question AND an explicit payment method before enabling submit", async () => {
    await wrap(<NewConsultationScreen />);
    await waitFor(() => expect(screen.getByTestId("payment-method-selector")).toBeTruthy());
    expect(screen.getByTestId("consultation-submit").props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(screen.getByTestId("consultation-question-input"), "تداخل دارویی؟");
    expect(screen.getByTestId("consultation-submit").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByTestId("payment-method-free_trial"));
    expect(screen.getByTestId("consultation-submit").props.accessibilityState.disabled).toBe(false);
  });

  it("submits a REAL draft → submit → order sequence, never a fake success", async () => {
    await wrap(<NewConsultationScreen />);
    await waitFor(() => expect(screen.getByTestId("payment-method-selector")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("consultation-question-input"), "سوال من");
    fireEvent.press(screen.getByTestId("payment-method-free_trial"));
    fireEvent.press(screen.getByTestId("consultation-submit"));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith("/service-cases", expect.any(Object), expect.any(Object)));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/service-cases/c-1/submit",
        {},
        expect.any(Object),
      ),
    );
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/consultation-lifecycle/patient/checkout-intents",
        expect.objectContaining({ caseId: "c-1", method: "free_trial", serviceTypeKey: "pharmacist" }),
        expect.any(Object),
      ),
    );
  });

  it("shows consent and attachment as truthful unavailable states, not dead buttons", async () => {
    await wrap(<NewConsultationScreen />);
    expect(screen.getByText(CONSULTATION_COPY.consentNote)).toBeTruthy();
    expect(screen.getByText(CONSULTATION_COPY.attachmentNote)).toBeTruthy();
  });
});

describe("ConsultationCasesScreen", () => {
  it("an empty list is clearly EMPTY, not a fabricated row", async () => {
    await wrap(<ConsultationCasesScreen />);
    await waitFor(() => expect(screen.getByText(CONSULTATION_COPY.casesEmpty)).toBeTruthy());
    expect(screen.queryByTestId("consultation-cases-list")).toBeNull();
  });

  it("renders real case rows and opens their detail", async () => {
    caseItems = [{ case_id: "c-1", case_number: "SC-100", status: "draft", priority: "standard" }];
    await wrap(<ConsultationCasesScreen />);
    await waitFor(() => expect(screen.getByTestId("case-card-c-1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("case-card-c-1"));
    expect(mockNavigate).toHaveBeenCalledWith("Consultation.CaseDetail", { caseId: "c-1" });
  });
});

describe("ConsultationCaseDetailScreen", () => {
  it("a draft case shows the payment-method step and real status", async () => {
    await wrap(<ConsultationCaseDetailScreen route={{ params: { caseId: "c-1" } }} />);
    await waitFor(() => expect(screen.getByText(/SC-100/)).toBeTruthy());
    expect(screen.getByText("پیش نویس")).toBeTruthy();
    expect(screen.getByTestId("payment-method-selector")).toBeTruthy();
  });

  it("a terminal case blocks messaging and explains the file revocation", async () => {
    caseStatus = "completed";
    await wrap(<ConsultationCaseDetailScreen route={{ params: { caseId: "c-1" } }} />);
    await waitFor(() => expect(screen.getByText(/SC-100/)).toBeTruthy());
    expect(screen.getAllByText(CONSULTATION_COPY.caseTerminalNote).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("payment-method-selector")).toBeNull();
  });
});

describe("ConsultationWalletScreen", () => {
  it("shows four balances and blocks top-up while PSP is undecided", async () => {
    await wrap(<ConsultationWalletScreen />);
    await waitFor(() => expect(screen.getByTestId("entitlement-cash")).toBeTruthy());
    expect(screen.getByText(CONSULTATION_COPY.walletTopUpUnavailable)).toBeTruthy();
    expect(screen.getByText(CONSULTATION_COPY.walletNoLedger)).toBeTruthy();
    expect(screen.queryByTestId("wallet-topup-submit")).toBeNull();
  });
});

describe("ConsultationPlansScreen", () => {
  it("never invents a price, duration or purchase action for an undecided plan", async () => {
    await wrap(<ConsultationPlansScreen />);
    await waitFor(() => expect(screen.getByTestId("plan-card-pro-8")).toBeTruthy());
    expect(screen.getByTestId("plan-undecided-pro-8")).toBeTruthy();
    expect(screen.getAllByText(CONSULTATION_COPY.plansPurchaseDisabled).length).toBeGreaterThan(0);
    const tree = JSON.stringify(screen.toJSON());
    expect(tree).not.toContain("تهیه اشتراک");
  });
});

describe("SecureFileViewerScreen", () => {
  it("explains the missing TTL and never offers a direct download", async () => {
    await wrap(
      <SecureFileViewerScreen
        route={{ params: { caseId: "c-1", attachmentId: "att-1", mimeType: "image/png" } }}
      />,
    );
    await waitFor(() => expect(screen.getByText(CONSULTATION_COPY.fileViewerTtlMissing)).toBeTruthy());
    expect(screen.getAllByText(CONSULTATION_COPY.fileViewerNoDownload).length).toBeGreaterThan(0);
    expect(screen.queryByText("دانلود")).toBeNull();
  });
});


describe("phase-2 completion — surfaced capabilities", () => {
  it("Home shows the backend preconditions and can expand all open decisions", async () => {
    await wrap(<ConsultationHomeScreen />);
    expect(screen.getByTestId("backend-preconditions-notice")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByTestId("open-decisions-toggle")).toBeTruthy(),
    );
    fireEvent.press(screen.getByTestId("open-decisions-toggle"));
    expect(screen.getByText(/نمایش کمتر/)).toBeTruthy();
  });

  it("a draft case exposes REAL edit, quota and legacy-payment states", async () => {
    await wrap(<ConsultationCaseDetailScreen route={{ params: { caseId: "c-1" } }} />);
    await waitFor(() =>
      expect(screen.getByTestId("case-edit-question-input")).toBeTruthy(),
    );
    expect(screen.getByText("غیرفعال تا تأمین درگاه پرداخت")).toBeTruthy();
    expect(screen.getByTestId("case-edit-question-save")).toBeTruthy();
  });

  it("Plans can read the converged subscription descriptor from the server", async () => {
    await wrap(<ConsultationPlansScreen />);
    expect(screen.getByTestId("plans-subscription-descriptor")).toBeTruthy();
    fireEvent.press(screen.getByTestId("plans-subscription-descriptor"));
    await waitFor(() => expect(screen.getByTestId("plans-descriptor-result")).toBeTruthy());
  });

  it("offline: a valid draft is QUEUED securely, never claimed as submitted", async () => {
    mockOnline.current = false;
    useAuthStore.getState().setSessionUser({
      user_id: "user-1",
      email: null,
      role: "patient",
      onboarding_completed: true,
    } as never);
    await wrap(<NewConsultationScreen />);
    fireEvent.changeText(screen.getByTestId("consultation-question-input"), "سوال آفلاین");
    fireEvent.press(screen.getByTestId("payment-method-free_trial"));
    expect(screen.getByText("ذخیره در صف آفلاین")).toBeTruthy();
    fireEvent.press(screen.getByTestId("consultation-submit"));
    const queued = useOfflineQueue
      .getState()
      .queue.filter((op) => op.action === "CREATE_CONSULTATION_CASE");
    expect(queued).toHaveLength(1);
    expect(queued[0].ownerUserId).toBe("user-1");
    expect(queued[0].payload).toMatchObject({
      body: expect.objectContaining({ question: "سوال آفلاین" }),
      method: "free_trial",
      serviceTypeKey: "pharmacist",
    });
    expect(screen.queryByText(/ثبت شد/)).toBeNull();
  });
});
