/**
 * Mobile ↔ backend contract for Phase 5 consultation operations.
 * Pins exact method + path + body for all 30+ Phase 5 endpoints.
 */

import { consultationApi } from './consultation';

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock('@/src/lib/api/client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

describe('Phase 5 consultation contract', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ data: { data: {} } });
    mockPost.mockResolvedValue({ data: { data: {} } });
  });

  describe('Clinical Records', () => {
    it('creates clinical record', async () => {
      await consultationApi.createClinicalRecord({
        service_case_id: '00000000-0000-0000-0000-000000000001',
        reason_for_visit: 'Headache',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/clinical-records',
        expect.objectContaining({ service_case_id: '00000000-0000-0000-0000-000000000001' }),
      );
    });

    it('gets clinical record', async () => {
      await consultationApi.getClinicalRecord('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/consultation/clinical-records/00000000-0000-0000-0000-000000000001',
      );
    });

    it('finalizes clinical record', async () => {
      await consultationApi.finalizeClinicalRecord('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/clinical-records/00000000-0000-0000-0000-000000000001/finalize',
      );
    });

    it('amends clinical record', async () => {
      await consultationApi.amendClinicalRecord('00000000-0000-0000-0000-000000000001', {
        provider_assessment: 'Updated',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/clinical-records/00000000-0000-0000-0000-000000000001/amend',
        expect.objectContaining({ provider_assessment: 'Updated' }),
      );
    });
  });

  describe('Clinical Findings', () => {
    it('creates finding', async () => {
      await consultationApi.createFinding('00000000-0000-0000-0000-000000000001', {
        finding_type: 'SYMPTOM',
        description: 'Headache',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/clinical-records/00000000-0000-0000-0000-000000000001/findings',
        expect.objectContaining({ finding_type: 'SYMPTOM' }),
      );
    });

    it('lists findings', async () => {
      await consultationApi.listFindings('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/consultation/clinical-records/00000000-0000-0000-0000-000000000001/findings',
      );
    });
  });

  describe('Care Plans', () => {
    it('creates care plan item', async () => {
      await consultationApi.createCarePlanItem('00000000-0000-0000-0000-000000000001', {
        item_type: 'MEDICATION',
        description: 'Take paracetamol',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/clinical-records/00000000-0000-0000-0000-000000000001/care-plans',
        expect.objectContaining({ item_type: 'MEDICATION' }),
      );
    });
  });

  describe('Communication', () => {
    it('sends message', async () => {
      await consultationApi.sendMessage('00000000-0000-0000-0000-000000000001', {
        content: 'Hello',
        dedupe_key: 'msg-001',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/conversations/00000000-0000-0000-0000-000000000001/messages',
        expect.objectContaining({ content: 'Hello' }),
      );
    });

    it('lists messages', async () => {
      await consultationApi.listMessages('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/consultation/conversations/00000000-0000-0000-0000-000000000001/messages',
      );
    });

    it('closes conversation', async () => {
      await consultationApi.closeConversation('00000000-0000-0000-0000-000000000001', 'Session ended');
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/conversations/00000000-0000-0000-0000-000000000001/close',
        { reason: 'Session ended' },
      );
    });

    it('marks message delivered', async () => {
      await consultationApi.markDelivered(
        '00000000-0000-0000-0000-000000000001',
        '00000000-0000-0000-0000-000000000002',
      );
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/messages/00000000-0000-0000-0000-000000000001/delivered',
        { conversation_id: '00000000-0000-0000-0000-000000000002' },
      );
    });

    it('marks message read', async () => {
      await consultationApi.markRead('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/messages/00000000-0000-0000-0000-000000000001/read',
      );
    });
  });

  describe('Call Sessions', () => {
    it('creates call', async () => {
      await consultationApi.createCall({
        service_case_id: '00000000-0000-0000-0000-000000000001',
        call_type: 'VIDEO',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/calls',
        expect.objectContaining({ call_type: 'VIDEO' }),
      );
    });

    it('transitions call', async () => {
      await consultationApi.transitionCall('00000000-0000-0000-0000-000000000001', {
        to: 'ACTIVE',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/calls/00000000-0000-0000-0000-000000000001/transition',
        { to: 'ACTIVE' },
      );
    });
  });

  describe('Referrals', () => {
    it('creates referral', async () => {
      await consultationApi.createReferral({
        case_id: '00000000-0000-0000-0000-000000000001',
        target_domain: 'cardiology',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/referrals',
        expect.objectContaining({ target_domain: 'cardiology' }),
      );
    });

    it('transitions referral', async () => {
      await consultationApi.transitionReferral('00000000-0000-0000-0000-000000000001', {
        to: 'SENT',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/referrals/00000000-0000-0000-0000-000000000001/transition',
        { to: 'SENT' },
      );
    });
  });

  describe('Follow-ups', () => {
    it('creates follow-up', async () => {
      await consultationApi.createFollowUp({
        service_case_id: '00000000-0000-0000-0000-000000000001',
        follow_up_type: 'RECOMMENDATION',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/follow-ups',
        expect.objectContaining({ follow_up_type: 'RECOMMENDATION' }),
      );
    });
  });

  describe('Consent', () => {
    it('creates consent', async () => {
      await consultationApi.createConsent({
        case_id: '00000000-0000-0000-0000-000000000001',
        purpose: 'referral_transfer',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/consents',
        expect.objectContaining({ purpose: 'referral_transfer' }),
      );
    });

    it('revokes consent', async () => {
      await consultationApi.revokeConsent('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/consents/00000000-0000-0000-0000-000000000001/revoke',
      );
    });
  });

  describe('Session Lifecycle', () => {
    it('starts session', async () => {
      await consultationApi.startSession('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/sessions/00000000-0000-0000-0000-000000000001/start',
      );
    });

    it('ends session', async () => {
      await consultationApi.endSession('00000000-0000-0000-0000-000000000001', 'Completed');
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/sessions/00000000-0000-0000-0000-000000000001/end',
        { reason: 'Completed' },
      );
    });

    it('gets session', async () => {
      await consultationApi.getSession('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/consultation/sessions/00000000-0000-0000-0000-000000000001',
      );
    });
  });

  describe('Attachments', () => {
    it('uploads attachment', async () => {
      await consultationApi.uploadAttachment({
        case_id: '00000000-0000-0000-0000-000000000001',
        file_name: 'test.pdf',
        declared_mime_type: 'application/pdf',
        size_bytes: 1024,
        file_content_base64: 'base64content',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/attachments/upload',
        expect.objectContaining({ file_name: 'test.pdf' }),
      );
    });

    it('gets signed URL', async () => {
      await consultationApi.getSignedUrl('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/consultation/attachments/00000000-0000-0000-0000-000000000001/signed-url',
      );
    });
  });

  describe('No-show/Delay/Recovery', () => {
    it('records attendance', async () => {
      await consultationApi.recordAttendance('00000000-0000-0000-0000-000000000001', {
        patient_present: true,
        provider_present: true,
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/sessions/00000000-0000-0000-0000-000000000001/attendance',
        { patient_present: true, provider_present: true },
      );
    });

    it('records delay', async () => {
      await consultationApi.recordDelay('00000000-0000-0000-0000-000000000001', {
        delayed_by: 'provider',
        delay_minutes: 10,
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/consultation/sessions/00000000-0000-0000-0000-000000000001/delay',
        { delayed_by: 'provider', delay_minutes: 10 },
      );
    });
  });

  describe('Care Journey', () => {
    it('gets journey', async () => {
      await consultationApi.getJourney('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/consultation/journeys/00000000-0000-0000-0000-000000000001',
      );
    });
  });
});
