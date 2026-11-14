import { careMatchingApi } from "./careMatching";
import { apiClient } from "../client";

jest.mock("../client", () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

describe("Phase 3 careMatchingApi contract", () => {
  beforeEach(() => jest.clearAllMocks());

  it("checks provider specific selection eligibility by public profile ID", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({
      data: {
        provider_type: "pharmacist",
        public_profile_id: "prof-1",
        display_name: "دکتر نمونه",
        safety_evaluation_required: true,
        eligible_for_specific_selection: true,
        reasons: [],
        available_slots_count: 1,
        available_slots: [],
      },
    });

    const res = await careMatchingApi.checkProviderEligibilityByProfile("prof-1");
    expect(apiClient.get).toHaveBeenCalledWith(
      "/matching/providers/by-profile/prof-1/eligibility",
    );
    expect(res.eligible_for_specific_selection).toBe(true);
  });

  it("creates care request with backend SMART_INSTANT enum and IR scope", async () => {
    const payload = {
      request_mode: "SMART_INSTANT" as const,
      requested_provider_type: "pharmacist" as const,
      physical_country_code: "IR",
      service_modality: "text_consultation" as const,
      auto_evaluate: true,
    };
    (apiClient.post as jest.Mock).mockResolvedValue({
      data: {
        care_request: {
          care_request_id: "req-1",
          request_mode: "SMART_INSTANT",
          status: "AWAITING_PROVIDER_RESPONSE",
        },
        shortlist: [],
      },
    });

    const out = await careMatchingApi.createCareRequest(payload);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/matching/care-requests",
      payload,
      undefined,
    );
    expect(out.care_request.request_mode).toBe("SMART_INSTANT");
  });

  it("supports shortlist selection, sequential patient confirm, and start-session", async () => {
    (apiClient.post as jest.Mock).mockResolvedValue({ data: {} });

    await careMatchingApi.selectShortlistCandidate("req-1", {
      provider_user_id: "prov-1",
      slot_id: "slot-1",
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/matching/care-requests/req-1/shortlist/select",
      { provider_user_id: "prov-1", slot_id: "slot-1" },
    );

    await careMatchingApi.patientConfirmOffer("off-1", { decision: "CONFIRM" });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/matching/offers/off-1/patient-confirm",
      { decision: "CONFIRM" },
    );

    await careMatchingApi.startCareSession("assign-1");
    expect(apiClient.post).toHaveBeenCalledWith(
      "/matching/assignments/assign-1/start-session",
    );
  });

  it("supports Phase 3.1 pre-intake guidance, in-session deterioration, followups, and safety complaints", async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        guidance_key: "ir_pre_intake_v1",
        country_code: "IR",
        emergency_number: "115",
        ai_execution_mode: "DISABLED_DETERMINISTIC_ONLY",
        not_diagnostic_or_emergency_notice_fa: "هشدار ۱۱۵",
        red_flag_examples_fa: [],
        requires_acknowledgment: true,
      },
    });
    const guidance = await careMatchingApi.getPreIntakeGuidance();
    expect(apiClient.get).toHaveBeenCalledWith("/safety/pre-intake-guidance");
    expect(guidance.ai_execution_mode).toBe("DISABLED_DETERMINISTIC_ONLY");

    (apiClient.post as jest.Mock).mockResolvedValue({ data: {} });
    await careMatchingApi.reportInSessionDeterioration("case-1", {
      severity: "CRITICAL",
      deterioration_signals: ["chest_pain"],
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/safety/sessions/case-1/deterioration",
      { severity: "CRITICAL", deterioration_signals: ["chest_pain"] },
    );

    await careMatchingApi.respondFollowup("fu-1", {
      deterioration_reported: true,
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/safety/followups/fu-1/respond",
      { deterioration_reported: true },
    );

    await careMatchingApi.reportSafetyComplaint({
      service_case_id: "case-1",
      severity: "HIGH",
      summary_non_phi: "گزارش ایمنی",
    });
    expect(apiClient.post).toHaveBeenCalledWith("/safety/incidents/report", {
      service_case_id: "case-1",
      severity: "HIGH",
      summary_non_phi: "گزارش ایمنی",
    });
  });
});
