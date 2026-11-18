/**
 * Phase 7 Full Product Integration Mobile Contract Tests.
 *
 * Verifies that YARA_APP endpoint clients correctly match backend REST contracts
 * across the complete consultation lifecycle, intake, matching, booking,
 * consultation room, chat, calls, records, attachments, referrals, and notifications.
 */

import { apiClient } from "../client";
import { consultationApi } from "./consultation";
import { bookingApi } from "./booking";
import { careMatchingApi } from "./careMatching";
import { intakeApi } from "./intake";
import { notificationApi } from "./notification";

jest.mock("../client", () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe("Phase 7 Full Product Integration Mobile Contracts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Workstream 1 & 5: My Consultations & Details", () => {
    it("fetches consultation session details by serviceCaseId", async () => {
      const mockSession = {
        case_id: "case-123",
        status: "ACTIVE",
        patient_user_id: "patient-1",
        assigned_provider_user_id: "doctor-1",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { data: mockSession },
      });

      const res = await consultationApi.getSession("case-123");
      expect(apiClient.get).toHaveBeenCalledWith("/consultation/sessions/case-123");
      expect(res.case_id).toBe("case-123");
      expect(res.status).toBe("ACTIVE");
    });

    it("fetches consultation history and journey for patient", async () => {
      const mockJourney = [
        { stage: "INTAKE_COMPLETED", timestamp: new Date().toISOString() },
        { stage: "MATCHED", timestamp: new Date().toISOString() },
      ];
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { data: mockJourney },
      });

      const res = await consultationApi.getJourney("patient-1");
      expect(apiClient.get).toHaveBeenCalledWith("/consultation/journeys/patient-1");
      expect(res).toHaveLength(2);
    });
  });

  describe("Workstream 2: Dynamic Patient Intake & Consents", () => {
    it("submits intake session answers with Layer 2 data sharing consent", async () => {
      const mockResponse = {
        session_id: "session-123",
        status: "COMPLETED",
        created_case_id: "case-999",
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: mockResponse,
      });

      const res = await intakeApi.submitSession("session-123", {
        confirm_accuracy: true,
        consent_granted: true,
        purpose: "PHYSICIAN_CONSULTATION",
      });
      expect(apiClient.post).toHaveBeenCalledWith(
        "/intake/sessions/session-123/submit",
        expect.objectContaining({
          confirm_accuracy: true,
          consent_granted: true,
        }),
        undefined,
      );
      expect((res as any).status).toBe("COMPLETED");
    });
  });

  describe("Workstream 4: Matching Experience", () => {
    it("initiates SMART_INSTANT sequential allocation request", async () => {
      const mockOffer = {
        request_id: "req-1",
        request_mode: "SMART_INSTANT",
        status: "MATCHED",
        provider_id: "prov-1",
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: mockOffer,
      });

      const res = await careMatchingApi.createCareRequest({
        request_mode: "SMART_INSTANT",
        physical_country_code: "IR",
        patient_age_band: "18_39",
      });
      expect(apiClient.post).toHaveBeenCalledWith(
        "/matching/care-requests",
        expect.objectContaining({ request_mode: "SMART_INSTANT" }),
        undefined,
      );
      expect((res as any).status).toBe("MATCHED");
    });
  });

  describe("Workstream 6: Consultation Room, Chat & Calls", () => {
    it("creates an audio/video call session and receives short-lived credentials", async () => {
      const mockCall = {
        call_id: "call-1",
        service_case_id: "case-123",
        call_type: "AUDIO",
        status: "RINGING",
        token: "jwt-rtc-token-xyz",
        token_expires_at: new Date(Date.now() + 3600000).toISOString(),
        created_at: new Date().toISOString(),
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockCall },
      });

      const res = await consultationApi.createCall({
        service_case_id: "case-123",
        call_type: "AUDIO",
      });
      expect(apiClient.post).toHaveBeenCalledWith("/consultation/calls", {
        service_case_id: "case-123",
        call_type: "AUDIO",
      });
      expect(res.token).toBe("jwt-rtc-token-xyz");
    });

    it("sends a secure in-room chat message with dedupe key", async () => {
      const mockMsg = {
        message_id: "msg-1",
        conversation_id: "conv-1",
        case_id: "case-123",
        sender_role: "PATIENT",
        content_encrypted: "Hello Doctor",
        delivery_state: "SENT",
        sent_at: new Date().toISOString(),
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockMsg },
      });

      const res = await consultationApi.sendMessage("conv-1", {
        content: "Hello Doctor",
        dedupe_key: "dedupe-123",
      });
      expect(apiClient.post).toHaveBeenCalledWith(
        "/consultation/conversations/conv-1/messages",
        { content: "Hello Doctor", dedupe_key: "dedupe-123" },
      );
      expect(res.delivery_state).toBe("SENT");
    });

    it("marks message as delivered and read", async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: { message_id: "msg-1", delivery_state: "READ" } },
      });

      const res = await consultationApi.markRead("msg-1");
      expect(apiClient.post).toHaveBeenCalledWith("/consultation/messages/msg-1/read");
      expect(res.delivery_state).toBe("READ");
    });
  });

  describe("Workstream 5 & 6: Clinical Records & Amendments", () => {
    it("updates and finalizes clinical record by authorized doctor", async () => {
      const mockRecord = {
        record_id: "rec-1",
        service_case_id: "case-123",
        status: "FINALIZED",
        version: 1,
        reason_for_visit: "Chest pain check",
        provider_assessment: "Non-cardiac chest pain",
        recommendations: "Rest and hydration",
        finalized_at: new Date().toISOString(),
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockRecord },
      });

      const res = await consultationApi.finalizeClinicalRecord("rec-1");
      expect(apiClient.post).toHaveBeenCalledWith("/consultation/clinical-records/rec-1/finalize");
      expect(res.status).toBe("FINALIZED");
    });

    it("creates structured clinical findings and care plans", async () => {
      const mockFinding = {
        finding_id: "f-1",
        record_id: "rec-1",
        finding_type: "OBSERVATION",
        description: "Normal BP 120/80",
        source: "CLINICIAN",
        created_at: new Date().toISOString(),
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockFinding },
      });

      const res = await consultationApi.createFinding("rec-1", {
        finding_type: "OBSERVATION",
        description: "Normal BP 120/80",
      });
      expect(apiClient.post).toHaveBeenCalledWith("/consultation/clinical-records/rec-1/findings", {
        finding_type: "OBSERVATION",
        description: "Normal BP 120/80",
      });
      expect(res.finding_id).toBe("f-1");
    });
  });

  describe("Workstream 5: Medical Attachments & Scan States", () => {
    it("lists attachments for case and requests short-lived signed download URL", async () => {
      const mockAttachments = [
        {
          attachment_id: "att-1",
          case_id: "case-123",
          storage_key: "cases/case-123/lab.pdf",
          detected_mime_type: "application/pdf",
          size_bytes: 102400,
          scan_state: "CLEAN",
          created_at: new Date().toISOString(),
        },
      ];
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { data: mockAttachments },
      });

      const list = await consultationApi.listAttachments("case-123");
      expect(apiClient.get).toHaveBeenCalledWith("/consultation/attachments/case/case-123");
      expect(list).toHaveLength(1);
      expect(list[0].scan_state).toBe("CLEAN");

      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { data: { url: "https://signed.storage.url/file.pdf", expiresAt: "2026-11-20" } },
      });
      const signed = await consultationApi.getSignedUrl("att-1");
      expect(apiClient.get).toHaveBeenCalledWith("/consultation/attachments/att-1/signed-url");
      expect(signed.url).toContain("https://");
    });
  });

  describe("Workstream 5: Referrals & Follow-ups", () => {
    it("creates specialist referral", async () => {
      const mockReferral = {
        referral_id: "ref-1",
        case_id: "case-123",
        target_domain: "CARDIOLOGY",
        priority: "routine",
        status: "PENDING",
        created_at: new Date().toISOString(),
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockReferral },
      });

      const res = await consultationApi.createReferral({
        case_id: "case-123",
        target_domain: "CARDIOLOGY",
        priority: "routine",
      });
      expect(apiClient.post).toHaveBeenCalledWith("/consultation/referrals", {
        case_id: "case-123",
        target_domain: "CARDIOLOGY",
        priority: "routine",
      });
      expect(res.target_domain).toBe("CARDIOLOGY");
    });

    it("creates follow-up recommendation", async () => {
      const mockFollowUp = {
        follow_up_id: "fu-1",
        service_case_id: "case-123",
        follow_up_type: "RECOMMENDATION",
        status: "SCHEDULED",
        created_at: new Date().toISOString(),
      };
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockFollowUp },
      });

      const res = await consultationApi.createFollowUp({
        service_case_id: "case-123",
        follow_up_type: "RECOMMENDATION",
      });
      expect(apiClient.post).toHaveBeenCalledWith("/consultation/follow-ups", {
        service_case_id: "case-123",
        follow_up_type: "RECOMMENDATION",
      });
      expect(res.follow_up_type).toBe("RECOMMENDATION");
    });
  });

  describe("Workstream 8: Unified Notifications", () => {
    it("queries unread count and paginated notification center list", async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: 3,
      });

      const count = await notificationApi.getUnreadCount();
      expect(apiClient.get).toHaveBeenCalledWith("/notifications/unread-count");
      expect(count).toBe(3);

      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          data: [
            {
              notification_id: "notif-1",
              user_id: "u-1",
              custom_subject: "نوبت مشاوره تأیید شد",
              custom_body: "نوبت شما برای فردا ساعت ۱۰ رزرو گردید.",
              status: "SENT",
              type: "CONSULTATION_CONFIRMED",
              created_at: new Date().toISOString(),
            },
          ],
          total: 1,
        },
      });

      const list = await notificationApi.listNotifications(1, 20);
      expect(apiClient.get).toHaveBeenCalledWith("/notifications", {
        params: { page: 1, limit: 20 },
      });
      expect(list.data).toHaveLength(1);
    });

    it("marks notification as read", async () => {
      (apiClient.put as jest.Mock).mockResolvedValueOnce({
        data: {
          notification_id: "notif-1",
          status: "READ",
          read_at: new Date().toISOString(),
        },
      });

      const res = await notificationApi.markAsRead("notif-1");
      expect(apiClient.put).toHaveBeenCalledWith("/notifications/notif-1/read");
      expect(res.status).toBe("READ");
    });
  });
});
