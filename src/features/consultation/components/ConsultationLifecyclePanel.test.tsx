/**
 * Truthful-state tests for the consolidated consultation lifecycle panel.
 * Server policy/access data is mocked at the HTTP seam only; the real React
 * Query hooks, view model, design-system components and component logic run.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";

import { ConsultationLifecyclePanel } from "./ConsultationLifecyclePanel";
import { CONSULTATION_COPY } from "../copy";
import { LIFECYCLE_DEFAULTS } from "../constants";

const mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: jest.fn(async () => ({ data: {} })),
    defaults: { baseURL: "http://test" },
  },
}));

function respond(url: string): unknown {
  if (url === "/consultation-lifecycle/patient/policy") return LIFECYCLE_DEFAULTS;
  if (url.endsWith("/access")) {
    return {
      case_id: "c-1",
      status: "in_consultation",
      closed_at: null,
      access_expires_at: null,
      accessible: true,
    };
  }
  if (url.endsWith("/end-request")) {
    return {
      end_request_id: "e-1",
      reason_code: "ANSWERED",
      status: "pending",
      created_at: "2026-11-07T08:00:00.000Z",
    };
  }
  return {};
}

const liveQueryClients: QueryClient[] = [];

afterEach(() => {
  cleanup();
  for (const qc of liveQueryClients) qc.clear();
  liveQueryClients.length = 0;
});

async function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  liveQueryClients.push(qc);
  const result = render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return result;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockImplementation(async (url: string) => ({ data: respond(url) }));
  mockPost.mockImplementation(async () => ({ data: { status: "open" } }));
  mockPatch.mockImplementation(async () => ({ data: { status: "confirmed" } }));
});

describe("ConsultationLifecyclePanel", () => {
  it("renders server-owned timing values and access state without hardcoded numbers", async () => {
    await wrap(
      <ConsultationLifecyclePanel
        caseId="c-1"
        reportedUserId="p-1"
        caseStatus="in_consultation"
      />,
    );
    await waitFor(() => expect(screen.getByText("۳۰ دقیقه")).toBeTruthy());
    await waitFor(() => expect(screen.getByText(CONSULTATION_COPY.lifecycleAccessOpen)).toBeTruthy());
    expect(screen.getByText("۱۵ دقیقه")).toBeTruthy();
    expect(screen.getByText("۲۴ ساعت")).toBeTruthy();
    expect(screen.getAllByText("۷۲ ساعت").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(CONSULTATION_COPY.lifecycleAccessOpen)).toBeTruthy();
    expect(screen.getByText(/ساختار مشاورهٔ پزشک آماده/)).toBeTruthy();
    expect(screen.getByText(CONSULTATION_COPY.lifecycleShareOpen)).toBeTruthy();
  });

  it("shows a pending provider end request with real confirm/appeal actions", async () => {
    await wrap(<ConsultationLifecyclePanel caseId="c-1" reportedUserId="p-1" />);
    await waitFor(() => expect(screen.getByTestId("lifecycle-confirm-end")).toBeTruthy());
    expect(screen.getByTestId("lifecycle-confirm-end")).toBeTruthy();
    expect(screen.getByTestId("lifecycle-appeal-end")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId("lifecycle-confirm-end"));
      await Promise.resolve();
    });
    await waitFor(() => expect(mockPatch).toHaveBeenCalled());
  });

  it("opens the four-axis survey and submits a real mutation", async () => {
    await wrap(<ConsultationLifecyclePanel caseId="c-1" reportedUserId="p-1" />);
    await waitFor(() => expect(screen.getByTestId("lifecycle-open-survey")).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByTestId("lifecycle-open-survey"));
      await Promise.resolve();
    });
    expect(screen.getByTestId("lifecycle-survey-overall")).toBeTruthy();
    expect(screen.getByTestId("lifecycle-survey-speed")).toBeTruthy();
    expect(screen.getByTestId("lifecycle-survey-behavior")).toBeTruthy();
    expect(screen.getByTestId("lifecycle-survey-usefulness")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId("lifecycle-submit-survey"));
      await Promise.resolve();
    });
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
  });
});
