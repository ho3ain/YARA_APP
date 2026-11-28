import { apiClient } from '../client';

export interface ClinicalRecord {
  record_id: string;
  service_case_id: string;
  author_user_id: string;
  author_role: string;
  version: number;
  status: 'DRAFT' | 'FINALIZED' | 'AMENDED' | 'SUPERSEDED';
  reason_for_visit?: string;
  confirmed_history?: string;
  patient_shared_info?: string;
  provider_findings?: string;
  provider_assessment?: string;
  recommendations?: string;
  care_plan?: string;
  prescription_reference_id?: string;
  need_follow_up: boolean;
  referral_specialty?: string;
  finalized_at?: string;
  finalized_by?: string;
  created_at: string;
  updated_at: string;
}

export interface ClinicalFinding {
  finding_id: string;
  record_id: string;
  finding_type: string;
  description: string;
  source: string;
  created_at: string;
}

export interface CarePlanItem {
  plan_id: string;
  record_id: string;
  item_type: string;
  description: string;
  created_at: string;
}

export interface Message {
  message_id: string;
  conversation_id: string;
  case_id: string;
  sender_user_id: string;
  sender_role: string;
  message_type: string;
  content_encrypted: string;
  content?: string;
  conversation_seq: number;
  delivery_state: 'ACCEPTED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  sent_at: string;
  delivered_at?: string;
  read_at?: string;
  created_at?: string;
}

export interface CallSession {
  call_id: string;
  service_case_id: string;
  initiator_user_id: string;
  call_type: 'AUDIO' | 'VIDEO';
  status: string;
  recording_enabled: boolean;
  started_at?: string;
  ended_at?: string;
  created_at: string;
  token?: string;
  token_expires_at?: string;
}

export interface Referral {
  referral_id: string;
  case_id: string;
  actor_user_id: string;
  target_domain: string;
  target_provider_user_id?: string;
  priority: string;
  summary?: string;
  status: string;
  created_at: string;
}

export interface FollowUp {
  follow_up_id: string;
  service_case_id: string;
  follow_up_type: string;
  scheduled_for?: string;
  notes?: string;
  status: string;
  created_at: string;
}

export interface Consent {
  consent_id: string;
  case_id: string;
  patient_user_id: string;
  purpose: string;
  recipient_user_id?: string;
  status: string;
  expires_at?: string;
  created_at: string;
}

export interface Session {
  case_id: string;
  status: string;
  patient_user_id?: string;
  assigned_provider_user_id?: string;
  created_at: string;
  updated_at: string;
}

export interface Attachment {
  attachment_id: string;
  case_id: string;
  owner_user_id: string;
  storage_key: string;
  detected_mime_type: string;
  size_bytes: number;
  scan_state: string;
  created_at: string;
}

export const consultationApi = {
  // Clinical Records
  createClinicalRecord: async (data: {
    service_case_id: string;
    reason_for_visit?: string;
    provider_assessment?: string;
    recommendations?: string;
  }): Promise<ClinicalRecord> => {
    const res = await apiClient.post('/consultation/clinical-records', data);
    return res.data.data;
  },

  getClinicalRecord: async (recordId: string): Promise<ClinicalRecord> => {
    const res = await apiClient.get(`/consultation/clinical-records/${recordId}`);
    return res.data.data;
  },

  listClinicalRecordVersions: async (recordId: string): Promise<ClinicalRecord[]> => {
    const res = await apiClient.get(`/consultation/clinical-records/${recordId}/versions`);
    return res.data.data;
  },

  updateClinicalRecord: async (
    recordId: string,
    data: Partial<ClinicalRecord>,
  ): Promise<ClinicalRecord> => {
    const res = await apiClient.post(`/consultation/clinical-records/${recordId}/update`, data);
    return res.data.data;
  },

  finalizeClinicalRecord: async (recordId: string): Promise<ClinicalRecord> => {
    const res = await apiClient.post(`/consultation/clinical-records/${recordId}/finalize`);
    return res.data.data;
  },

  amendClinicalRecord: async (
    recordId: string,
    data: Partial<ClinicalRecord>,
  ): Promise<ClinicalRecord> => {
    const res = await apiClient.post(`/consultation/clinical-records/${recordId}/amend`, data);
    return res.data.data;
  },

  // Clinical Findings
  createFinding: async (
    recordId: string,
    data: { finding_type: string; description: string; source?: string },
  ): Promise<ClinicalFinding> => {
    const res = await apiClient.post(`/consultation/clinical-records/${recordId}/findings`, data);
    return res.data.data;
  },

  listFindings: async (recordId: string): Promise<ClinicalFinding[]> => {
    const res = await apiClient.get(`/consultation/clinical-records/${recordId}/findings`);
    return res.data.data;
  },

  // Care Plans
  createCarePlanItem: async (
    recordId: string,
    data: { item_type: string; description: string },
  ): Promise<CarePlanItem> => {
    const res = await apiClient.post(`/consultation/clinical-records/${recordId}/care-plans`, data);
    return res.data.data;
  },

  listCarePlanItems: async (recordId: string): Promise<CarePlanItem[]> => {
    const res = await apiClient.get(`/consultation/clinical-records/${recordId}/care-plans`);
    return res.data.data;
  },

  // Communication
  sendMessage: async (
    conversationId: string,
    data: { content: string; dedupe_key?: string },
  ): Promise<Message> => {
    const res = await apiClient.post(
      `/consultation/conversations/${conversationId}/messages`,
      data,
    );
    return res.data.data;
  },

  listMessages: async (conversationId: string): Promise<Message[]> => {
    const res = await apiClient.get(
      `/consultation/conversations/${conversationId}/messages`,
    );
    return res.data.data.messages;
  },

  closeConversation: async (conversationId: string, reason: string): Promise<void> => {
    await apiClient.post(`/consultation/conversations/${conversationId}/close`, { reason });
  },

  markDelivered: async (messageId: string, conversationId: string): Promise<Message> => {
    const res = await apiClient.post(`/consultation/messages/${messageId}/delivered`, {
      conversation_id: conversationId,
    });
    return res.data.data;
  },

  markRead: async (messageId: string): Promise<Message> => {
    const res = await apiClient.post(`/consultation/messages/${messageId}/read`);
    return res.data.data;
  },

  // Call Sessions
  createCall: async (data: {
    service_case_id: string;
    call_type: 'AUDIO' | 'VIDEO';
  }): Promise<CallSession> => {
    const res = await apiClient.post('/consultation/calls', data);
    return res.data.data;
  },

  transitionCall: async (
    callId: string,
    data: { to: string },
  ): Promise<CallSession> => {
    const res = await apiClient.post(`/consultation/calls/${callId}/transition`, data);
    return res.data.data;
  },

  // Referrals
  createReferral: async (data: {
    case_id: string;
    target_domain: string;
    priority?: string;
    summary?: string;
  }): Promise<Referral> => {
    const res = await apiClient.post('/consultation/referrals', data);
    return res.data.data;
  },

  transitionReferral: async (
    referralId: string,
    data: { to: string; consent_id?: string },
  ): Promise<Referral> => {
    const res = await apiClient.post(`/consultation/referrals/${referralId}/transition`, data);
    return res.data.data;
  },

  // Follow-ups
  createFollowUp: async (data: {
    service_case_id: string;
    follow_up_type: string;
    notes?: string;
  }): Promise<FollowUp> => {
    const res = await apiClient.post('/consultation/follow-ups', data);
    return res.data.data;
  },

  transitionFollowUp: async (
    followUpId: string,
    data: { to: string },
  ): Promise<FollowUp> => {
    const res = await apiClient.post(`/consultation/follow-ups/${followUpId}/transition`, data);
    return res.data.data;
  },

  // Consent
  createConsent: async (data: {
    case_id: string;
    purpose: string;
    recipient_user_id?: string;
  }): Promise<Consent> => {
    const res = await apiClient.post('/consultation/consents', data);
    return res.data.data;
  },

  revokeConsent: async (consentId: string): Promise<Consent> => {
    const res = await apiClient.post(`/consultation/consents/${consentId}/revoke`);
    return res.data.data;
  },

  // Session Lifecycle
  startSession: async (serviceCaseId: string): Promise<Session> => {
    const res = await apiClient.post(`/consultation/sessions/${serviceCaseId}/start`);
    return res.data.data;
  },

  endSession: async (serviceCaseId: string, reason?: string): Promise<Session> => {
    const res = await apiClient.post(`/consultation/sessions/${serviceCaseId}/end`, { reason });
    return res.data.data;
  },

  getSession: async (serviceCaseId: string): Promise<Session> => {
    const res = await apiClient.get(`/consultation/sessions/${serviceCaseId}`);
    return res.data.data;
  },

  // Attachments
  uploadAttachment: async (data: {
    case_id: string;
    file_name: string;
    declared_mime_type: string;
    size_bytes: number;
    file_content_base64: string;
  }): Promise<Attachment> => {
    const res = await apiClient.post('/consultation/attachments/upload', data);
    return res.data.data;
  },

  getSignedUrl: async (attachmentId: string): Promise<{ url: string; expiresAt: string }> => {
    const res = await apiClient.get(`/consultation/attachments/${attachmentId}/signed-url`);
    return res.data.data;
  },

  listAttachments: async (caseId: string): Promise<Attachment[]> => {
    const res = await apiClient.get(`/consultation/attachments/case/${caseId}`);
    return res.data.data;
  },

  // No-show, Delay & Recovery
  recordAttendance: async (
    serviceCaseId: string,
    data: { patient_present: boolean; provider_present: boolean },
  ): Promise<Record<string, unknown>> => {
    const res = await apiClient.post(`/consultation/sessions/${serviceCaseId}/attendance`, data);
    return res.data.data;
  },

  recordDelay: async (
    serviceCaseId: string,
    data: { delayed_by: 'patient' | 'provider'; delay_minutes: number },
  ): Promise<Record<string, unknown>> => {
    const res = await apiClient.post(`/consultation/sessions/${serviceCaseId}/delay`, data);
    return res.data.data;
  },

  recordInterruption: async (
    serviceCaseId: string,
    data?: { call_id?: string; reason?: string },
  ): Promise<Record<string, unknown>> => {
    const res = await apiClient.post(`/consultation/sessions/${serviceCaseId}/interruption`, data);
    return res.data.data;
  },

  recordRecovery: async (
    serviceCaseId: string,
    data?: { call_id?: string },
  ): Promise<Record<string, unknown>> => {
    const res = await apiClient.post(`/consultation/sessions/${serviceCaseId}/recovery`, data);
    return res.data.data;
  },

  // Care Journey
  getJourney: async (patientUserId: string): Promise<Record<string, unknown>[]> => {
    const res = await apiClient.get(`/consultation/journeys/${patientUserId}`);
    return res.data.data;
  },
};
