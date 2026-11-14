import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { CareMatchingScreen } from "./screens/CareMatchingScreen";

const mockTheme = lightTheme;
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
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
    put: jest.fn(async () => ({ data: {} })),
    patch: jest.fn(async () => ({ data: {} })),
    delete: jest.fn(async () => ({ data: {} })),
    defaults: { baseURL: "http://test" },
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const dummyNavigation = {
  navigate: mockNavigate,
  goBack: mockGoBack,
  setOptions: jest.fn(),
} as unknown as React.ComponentProps<typeof CareMatchingScreen>["navigation"];

describe("Phase 3 CareMatchingScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/matching/care-requests") return { data: [] };
      return { data: {} };
    });
  });

  it("submits SMART_INSTANT request for IR, confirms sequential offer, and starts CareSession", async () => {
    const reqHydrated = {
      care_request: {
        care_request_id: "req-p3-1",
        request_mode: "SMART_INSTANT",
        requested_provider_type: "pharmacist",
        physical_country_code: "IR",
        service_modality: "text_consultation",
        status: "AWAITING_PATIENT_CONFIRMATION",
        safety_routing_path: "ROUTINE",
      },
      safety_assessment: {
        assessment_id: "sa-1",
        routing_path: "ROUTINE",
        safety_disposition: "CLEAR",
        matching_permitted: true,
      },
      shortlist: [],
      latest_offer: {
        offer_id: "off-1",
        provider_type: "pharmacist",
        allocation_mode: "SEQUENTIAL",
        sequence_no: 1,
        status: "PROVIDER_ACCEPTED",
        expires_at: "2026-11-15T10:00:00Z",
      },
      assignment: null,
    };

    const assignedHydrated = {
      ...reqHydrated,
      care_request: { ...reqHydrated.care_request, status: "ASSIGNED" },
      latest_offer: { ...reqHydrated.latest_offer, status: "PATIENT_CONFIRMED" },
      assignment: {
        assignment_id: "assign-1",
        care_request_id: "req-p3-1",
        provider_type: "pharmacist",
        status: "ASSIGNED",
        service_case_id: null,
      },
    };

    let detailCalls = 0;
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/matching/care-requests") return { data: [] };
      if (url === "/matching/care-requests/req-p3-1") {
        detailCalls += 1;
        return { data: detailCalls >= 2 ? assignedHydrated : reqHydrated };
      }
      return { data: {} };
    });
    mockPost.mockImplementation(async (url: string) => {
      if (url === "/matching/care-requests") return { data: reqHydrated };
      if (url === "/matching/offers/off-1/patient-confirm") {
        return { data: assignedHydrated };
      }
      if (url === "/matching/assignments/assign-1/start-session") {
        return {
          data: {
            assignment: assignedHydrated.assignment,
            service_case: { case_id: "case-p3-1", case_number: "YC-P3-1" },
          },
        };
      }
      return { data: {} };
    });

    renderWithQuery(
      <CareMatchingScreen
        navigation={dummyNavigation}
        route={{
          key: "CareMatching",
          name: Routes.Consultation.CareMatching,
          params: undefined,
        }}
      />,
    );

    fireEvent.press(await screen.findByTestId("care-matching-submit-btn"));

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/matching/care-requests",
        expect.objectContaining({
          request_mode: "SMART_INSTANT",
          physical_country_code: "IR",
          requested_provider_type: "pharmacist",
          idempotency_key: expect.any(String),
        }),
        expect.objectContaining({
          headers: expect.objectContaining({
            "Idempotency-Key": expect.any(String),
          }),
        }),
      ),
    );

    fireEvent.press(await screen.findByTestId("patient-confirm-offer-btn"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/matching/offers/off-1/patient-confirm",
        { decision: "CONFIRM" },
      ),
    );

    fireEvent.press(await screen.findByTestId("start-care-session-btn"));
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(Routes.Consultation.CaseDetail, {
        caseId: "case-p3-1",
      }),
    );
  });

  it("blocks matching and shows 115 emergency stop banner when EMERGENCY routing triggers", async () => {
    const emergencyHydrated = {
      care_request: {
        care_request_id: "req-em-1",
        request_mode: "SMART_INSTANT",
        requested_provider_type: "pharmacist",
        physical_country_code: "IR",
        service_modality: "text_consultation",
        status: "EMERGENCY_STOPPED",
        safety_routing_path: "EMERGENCY",
      },
      safety_assessment: {
        assessment_id: "sa-em-1",
        routing_path: "EMERGENCY",
        safety_disposition: "EMERGENCY_STOP",
        matching_permitted: false,
      },
      emergency_notice_fa: "علائم اورژانسی نیاز به تماس فوری با ۱۱۵ دارد.",
      shortlist: [],
      latest_offer: null,
      assignment: null,
    };

    mockGet.mockImplementation(async (url: string) => {
      if (url === "/matching/care-requests") return { data: [] };
      if (url === "/matching/care-requests/req-em-1") {
        return { data: emergencyHydrated };
      }
      return { data: {} };
    });
    mockPost.mockResolvedValue({ data: emergencyHydrated });

    renderWithQuery(
      <CareMatchingScreen
        navigation={dummyNavigation}
        route={{
          key: "CareMatching",
          name: Routes.Consultation.CareMatching,
          params: undefined,
        }}
      />,
    );

    fireEvent.press(await screen.findByTestId("care-matching-submit-btn"));
    expect(await screen.findByTestId("matching-safety-emergency")).toBeTruthy();
    expect(
      screen.getByText(/توقف فوری — ارجاع به اورژانس \(۱۱۵\)/),
    ).toBeTruthy();
  });

  it("checks SPECIFIC_PROVIDER eligibility and surfaces server-side restrictions", async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/matching/care-requests") return { data: [] };
      if (url === "/matching/providers/by-profile/prof-doc-1/eligibility") {
        return {
          data: {
            provider_type: "doctor",
            public_profile_id: "prof-doc-1",
            display_name: "دکتر رضایی",
            safety_evaluation_required: true,
            eligible_for_specific_selection: false,
            reasons: ["NO_ACTIVE_AVAILABILITY"],
            available_slots_count: 0,
            available_slots: [],
          },
        };
      }
      return { data: {} };
    });

    renderWithQuery(
      <CareMatchingScreen
        navigation={dummyNavigation}
        route={{
          key: "CareMatching",
          name: Routes.Consultation.CareMatching,
          params: {
            initialMode: "SPECIFIC_PROVIDER",
            targetProfileId: "prof-doc-1",
          },
        }}
      />,
    );

    expect(
      await screen.findByText(/NO_ACTIVE_AVAILABILITY/),
    ).toBeTruthy();
  });

  it("displays verified specialty vs declared interest, pricing, and pre-intake notice", async () => {
    const shortlistHydrated = {
      care_request: {
        care_request_id: "req-sl-1",
        request_mode: "SMART_SHORTLIST",
        requested_provider_type: "doctor",
        physical_country_code: "IR",
        service_modality: "text_consultation",
        status: "SHORTLIST_READY",
        safety_routing_path: "ROUTINE",
      },
      safety_assessment: {
        assessment_id: "sa-sl-1",
        routing_path: "ROUTINE",
        safety_disposition: "CLEAR",
        matching_permitted: true,
      },
      shortlist: [
        {
          provider_user_id: "doc-1",
          provider_type: "doctor",
          rank_position: 1,
          total_score: 0.91,
          display_name: "دکتر کریمی",
          verified_specialties: ["internal_medicine"],
          declared_interests: ["diabetes_coaching"],
          experience_summary: "بورد تخصصی داخلی",
          price_minor: 500000,
          currency: "IRR",
          next_slot_id: "slot-9",
          next_slot_starts_at: "2026-11-16T09:00:00Z",
        },
      ],
      latest_offer: null,
      assignment: null,
    };

    mockGet.mockImplementation(async (url: string) => {
      if (url === "/safety/pre-intake-guidance") {
        return {
          data: {
            guidance_key: "ir_pre_intake_v1",
            country_code: "IR",
            emergency_number: "115",
            ai_execution_mode: "DISABLED_DETERMINISTIC_ONLY",
            not_diagnostic_or_emergency_notice_fa:
              "این ارزیابی جایگزین اورژانس ۱۱۵ نیست.",
            red_flag_examples_fa: [],
            requires_acknowledgment: true,
          },
        };
      }
      if (url === "/matching/care-requests") return { data: [] };
      if (url === "/matching/care-requests/req-sl-1") {
        return { data: shortlistHydrated };
      }
      return { data: {} };
    });
    mockPost.mockResolvedValue({ data: shortlistHydrated });

    renderWithQuery(
      <CareMatchingScreen
        navigation={dummyNavigation}
        route={{
          key: "CareMatching",
          name: Routes.Consultation.CareMatching,
          params: { initialMode: "SMART_SHORTLIST" },
        }}
      />,
    );

    expect(
      await screen.findByText(/این ارزیابی جایگزین اورژانس ۱۱۵ نیست/),
    ).toBeTruthy();

    fireEvent.press(await screen.findByTestId("care-matching-submit-btn"));
    expect(
      await screen.findByText(/تخصص تأییدشده: internal_medicine/),
    ).toBeTruthy();
    expect(
      screen.getByText(/حوزه علاقه‌مندی اعلامی \(غیررسمی\): diabetes_coaching/),
    ).toBeTruthy();
    expect(screen.getByText(/بورد تخصصی داخلی/)).toBeTruthy();
    expect(screen.getByText(/IRR/)).toBeTruthy();
  });
});
