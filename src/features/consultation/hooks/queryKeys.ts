/** One key namespace for the whole consultation module (cache invalidation). */

export const consultationKeys = {
  all: ["consultation"] as const,
  entitlements: ["consultation", "entitlements"] as const,
  wallet: ["consultation", "wallet"] as const,
  walletTransactions: ["consultation", "wallet", "transactions"] as const,
  emergencyNotice: ["consultation", "emergency-notice"] as const,
  catalog: ["consultation", "catalog"] as const,
  serviceInfo: ["consultation", "catalog", "service-info"] as const,
  topics: ["consultation", "catalog", "topics"] as const,
  intents: ["consultation", "catalog", "intents"] as const,
  forms: ["consultation", "catalog", "forms"] as const,
  pricing: ["consultation", "catalog", "pricing"] as const,
  sla: ["consultation", "catalog", "sla"] as const,
  policies: ["consultation", "catalog", "policies"] as const,
  plans: ["consultation", "plans"] as const,
  cases: ["consultation", "cases"] as const,
  caseList: (params: { page?: number; limit?: number; status?: string }) =>
    ["consultation", "cases", "list", params] as const,
  caseDetail: (caseId: string) => ["consultation", "case", caseId] as const,
  caseMessages: (caseId: string) =>
    ["consultation", "case", caseId, "messages"] as const,
  caseTimeline: (caseId: string) =>
    ["consultation", "case", caseId, "timeline"] as const,
  caseAssignment: (caseId: string) =>
    ["consultation", "case", caseId, "assignment"] as const,
  casePayment: (caseId: string) =>
    ["consultation", "case", caseId, "payment"] as const,
  caseRefund: (caseId: string) =>
    ["consultation", "case", caseId, "refund"] as const,
  caseQuota: (caseId: string) =>
    ["consultation", "case", caseId, "quota"] as const,
  lifecycleAccess: (caseId: string) =>
    ["consultation", "case", caseId, "lifecycle-access"] as const,
  caseEndRequest: (caseId: string) =>
    ["consultation", "case", caseId, "end-request"] as const,
  lifecycle: ["consultation", "lifecycle"] as const,
  lifecyclePolicy: ["consultation", "lifecycle", "policy"] as const,
  intakeTopics: ["consultation", "intake", "topics"] as const,
  intakeCountries: ["consultation", "intake", "countries"] as const,
  intakeSubjects: ["consultation", "intake", "subjects"] as const,
  intakeSessions: ["consultation", "intake", "sessions"] as const,
  intakeSession: (sessionId: string) =>
    ["consultation", "intake", "session", sessionId] as const,
  intakeSessionAttachments: (sessionId: string) =>
    ["consultation", "intake", "session", sessionId, "attachments"] as const,
  intakeRevisions: (sessionId: string) =>
    ["consultation", "intake", "revisions", sessionId] as const,
  caseAttachments: (caseId: string) =>
    ["consultation", "case", caseId, "attachments"] as const,
  dataSharingMe: ["consultation", "data-sharing", "me"] as const,
  caseDataSharing: (caseId: string) =>
    ["consultation", "case", caseId, "data-sharing"] as const,
} as const;
