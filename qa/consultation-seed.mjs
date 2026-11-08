/**
 * YARA_APP — Consultation QA SEED (development / manual-testing only).
 *
 * ⚠️ THIS IS NOT THE BACKEND AND NOT PRODUCTION DATA.
 * It is a deterministic, in-memory fixture that speaks the EXACT frozen
 * contract of `YARA_BACKEND@a9b1f70` so a human can exercise every UI state
 * (loading / empty / error / 403 / 401 / 404 / 409 / 429 / terminal /
 * undecided / offline-queue / deep-link) without touching a real database.
 *
 * HARD RULES (owner freeze, 2026-11-07) — never violated below:
 *  - IRR only; 1 toman = 10 IRR.
 *  - single price = 500000 IRR (350000 provider + 150000 platform).
 *  - 2 lifetime non-monetary Free Trials; quotas 8 / 15 / 20.
 *  - Pro plan prices AND durations stay `null`; plans stay `active: false`
 *    because `activatePlan()` fail-closes until both are decided. Therefore
 *    `GET /subscriptions/plans` truthfully returns `[]` in every honest
 *    scenario. Only the explicitly INVALID scenario S18 returns active plans
 *    with null values, to test the UI's defensive rendering — it is labelled
 *    `contractViolation: true` and must never be read as a product state.
 *  - doctor service disabled; no doctor fee.
 *  - `notice_text_fa = null` / `legal_approval_pending = true`; no invented
 *    legal, consent, emergency or safety wording.
 *  - `viewer_ttl_seconds` undecided ⇒ viewer-grants fails with
 *    VIEWER_TTL_NOT_CONFIGURED.
 *  - PSP / signed callback / malware scanner undecided ⇒ cash-top-ups,
 *    payment initiation/verification fail closed; attachments stay
 *    `quarantined`, NEVER `clean`; direct download refused.
 *  - `open_decisions` carries exactly the 27 owner keys after consolidation.
 *  - No token, secret, PHI or request body is ever logged by the server.
 *
 * Run:  node qa/consultation-qa-server.mjs
 * Test: node --test qa/consultation-seed.test.mjs
 */

// ───────────────────────────── frozen owner values ─────────────────────────────
export const FROZEN = Object.freeze({
  IRR_PER_TOMAN: 10,
  CURRENCY: "IRR",
  SINGLE_PRICE_MINOR: 500000, // 50,000 toman
  PROVIDER_SHARE_MINOR: 350000, // 35,000 toman
  PLATFORM_SHARE_MINOR: 150000, // 15,000 toman
  RESERVED_MINOR: 1000000, // 100,000 toman pharmacist reserve
  SETTLEMENT_DAYS: 14,
  INITIAL_TRIALS: 2,
  PLAN_QUOTAS: Object.freeze([8, 15, 20]),
  ALLOWED_MIMES: Object.freeze(["image/jpeg", "image/png", "application/pdf"]),
  SAFE_MIME_WHITELIST: Object.freeze([
    "image/jpeg",
    "image/png",
    "application/pdf",
    "image/webp",
  ]),
  TERMINAL_CASE_STATUSES: Object.freeze(["completed", "cancelled", "refunded"]),
  CASE_STATUSES: Object.freeze([
    "draft",
    "awaiting_payment",
    "submitted",
    "awaiting_assignment",
    "accepted",
    "awaiting_patient",
    "in_consultation",
    "referred",
    "answered",
    "completed",
    "cancelled",
    "refunded",
  ]),
  PAYMENT_METHODS: Object.freeze([
    "free_trial",
    "pro_quota",
    "cash",
    "compensatory",
  ]),
});

/** Decided numeric lifecycle values from consolidated owner document §15. */
export const LIFECYCLE_DEFAULTS = Object.freeze({
  acceptance_due_minutes: 30,
  response_due_minutes: 15,
  chat_duration_hours: 24,
  chat_warning_minutes: 60,
  record_access_hours: 72,
  appeal_window_hours: 72,
  settlement_calendar_days: Object.freeze([14, 28]),
  provider_platform_share: null,
  doctor_enabled: false,
  doctor_fee_minor: null,
  minimum_initial_top_up_minor: null,
  initial_gift_credit_minor: null,
  time_source: "server",
});

export const OPEN_DECISION_KEYS = Object.freeze([
  "provider_platform_share",
  "gift_credit_priority",
  "pre_acceptance_hold_management",
  "topic_specialty_catalog",
  "emergency_detection_rules",
  "secure_archive_policy",
  "concurrent_chat_limit",
  "panel_queue_structure",
  "appeal_review_criteria",
  "management_report_details",
  "pro_plan_prices",
  "doctor_fee_minor",
  "doctor_in_pro",
  "pro_quota_compensation_after_expiry",
  "cash_wallet_withdrawal",
  "wallet_legal_structure",
  "psp_provider",
  "callback_signature",
  "malware_scanner_vendor",
  "monitoring_stack",
  "alert_thresholds",
  "on_call_owner",
  "consent_legal_text",
  "notification_templates_locale",
  "staging_production_authorization",
  "pro_plan_duration_days",
  "pro_third_plan_brand_name",
]);

/** Exactly the 11 default-deny (501) routes — deliberately NOT served. */
export const OUT_OF_SCOPE_PATHS = Object.freeze([
  "/service-cases/:id/health-records",
  "/service-cases/:id/health-records/:recordId",
  "/service-cases/:id/medication-review",
  "/service-cases/:id/realtime",
  "/service-cases/:id/voice-sessions",
  "/service-cases/:id/video-sessions",
  "/service-catalog/service-types/medication-review",
  "/service-catalog/service-types/realtime-consultation",
  "/service-catalog/service-types/voice-consultation",
  "/service-catalog/service-types/video-consultation",
]);

// ───────────────────────────── stable QA identities ────────────────────────────
export const QA_USER = Object.freeze({
  user_id: "00000000-0000-4000-8000-000000000001",
  email: "qa-patient@yara.local",
  role: "patient",
  onboarding_completed: true,
  preferred_language: "fa",
  created_at: "2026-11-07T08:00:00.000Z",
});

export const QA_CASE_IDS = Object.freeze({
  deepLink: "11111111-1111-4111-8111-111111111111",
  draft: "22222222-2222-4222-8222-222222222222",
  completed: "33333333-3333-4333-8333-333333333333",
  inConsultation: "44444444-4444-4444-8444-444444444444",
});

function caseId(status, index) {
  const n = FROZEN.CASE_STATUSES.indexOf(status) + 1;
  return `55555555-0000-4000-8000-${String(n).padStart(4, "0")}${String(index).padStart(8, "0")}`;
}

// ───────────────────────────── server-owned catalog ───────────────────────────
export const CATALOG = Object.freeze({
  serviceType: Object.freeze({
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    key: "text_consultation",
    name_fa: "مشاوره متنی داروساز",
    version: 1,
  }),
  topics: Object.freeze([
    Object.freeze({
      id: "bbbbbbbb-0000-4000-8000-000000000001",
      key: "general",
      name_fa: "عمومی",
      parent_topic_id: null,
      group_key: "base",
      sort_order: 1,
      form_schema_id: null,
    }),
    Object.freeze({
      id: "bbbbbbbb-0000-4000-8000-000000000002",
      key: "medication",
      name_fa: "دارو و مصرف",
      parent_topic_id: null,
      group_key: "base",
      sort_order: 2,
      form_schema_id: null,
    }),
    Object.freeze({
      id: "bbbbbbbb-0000-4000-8000-000000000003",
      key: "nutrition",
      name_fa: "تغذیه",
      parent_topic_id: null,
      group_key: "base",
      sort_order: 3,
      form_schema_id: null,
    }),
  ]),
  subtopics: Object.freeze([
    Object.freeze({
      id: "cccccccc-0000-4000-8000-000000000001",
      key: "interaction",
      name_fa: "تداخل دارویی",
      parent_topic_id: "bbbbbbbb-0000-4000-8000-000000000002",
      group_key: "base",
      sort_order: 1,
      form_schema_id: null,
    }),
    Object.freeze({
      id: "cccccccc-0000-4000-8000-000000000002",
      key: "dosage",
      name_fa: "نحوهٔ مصرف",
      parent_topic_id: "bbbbbbbb-0000-4000-8000-000000000002",
      group_key: "base",
      sort_order: 2,
      form_schema_id: null,
    }),
  ]),
  intents: Object.freeze([
    Object.freeze({
      id: "dddddddd-0000-4000-8000-000000000001",
      key: "usage",
      name_fa: "نحوهٔ استفاده",
      group_key: "base",
      sort_order: 1,
      form_schema_id: null,
    }),
    Object.freeze({
      id: "dddddddd-0000-4000-8000-000000000002",
      key: "side_effect",
      name_fa: "عوارض احتمالی",
      group_key: "base",
      sort_order: 2,
      form_schema_id: null,
    }),
  ]),
  pricing: Object.freeze({
    amount_minor: FROZEN.SINGLE_PRICE_MINOR,
    currency: FROZEN.CURRENCY,
    commission_bps: 3000, // reporting only; explicit split is canonical
    provider_share_minor: FROZEN.PROVIDER_SHARE_MINOR,
    platform_share_minor: FROZEN.PLATFORM_SHARE_MINOR,
    version: 1,
  }),
  /** SLA numbers are an OPEN decision ⇒ empty in every honest scenario. */
  sla: Object.freeze({}),
  /** Legal/safety texts are OPEN decisions ⇒ empty in every honest scenario. */
  safety: Object.freeze({}),
  forms: Object.freeze({
    service_type_form: null,
    topic_forms: [],
    intent_forms: [],
  }),
});

export const EMERGENCY_NOTICE = Object.freeze({
  warning_required: true,
  notice_text_fa: null,
  legal_approval_pending: true,
  automatic_emergency_detection: false,
  smart_triage: false,
  emergency_connection: false,
  immediate_response_promise: false,
  future_capability_requires_medical_legal_operational_approval: true,
});

/** The 3 seeded, NOT-active, NOT-sellable plans (mirrors migration 2003). */
export const ADMIN_PLANS = Object.freeze(
  FROZEN.PLAN_QUOTAS.map((quota, i) =>
    Object.freeze({
      plan_id: `99999999-0000-4000-8000-00000000000${i + 1}`,
      key: `pro_${quota}`,
      quota_per_period: quota,
      price_minor: null,
      duration_days: null,
      currency: FROZEN.CURRENCY,
      active: false,
      version: 1,
      approval_status: "awaiting_product_approval",
      created_at: "2026-11-07T08:00:00.000Z",
    }),
  ),
);

export function entitlements(overrides = {}) {
  return {
    cash_minor: 0,
    compensatory_minor: 0,
    free_trial: FROZEN.INITIAL_TRIALS,
    pro_quota: 0,
    currency: FROZEN.CURRENCY,
    trial_wiped_by_pro: false,
    emergency: {
      warning_required: EMERGENCY_NOTICE.warning_required,
      notice_text_fa: EMERGENCY_NOTICE.notice_text_fa,
      legal_approval_pending: EMERGENCY_NOTICE.legal_approval_pending,
      automatic_detection: EMERGENCY_NOTICE.automatic_emergency_detection,
      immediate_response_promise: EMERGENCY_NOTICE.immediate_response_promise,
    },
    allowed_file_mime_types: [...FROZEN.ALLOWED_MIMES],
    open_decisions: [...OPEN_DECISION_KEYS],
    ...overrides,
  };
}

// ───────────────────────────── case records ────────────────────────────────────
function makeCase(status, overrides = {}) {
  const id = overrides.case_id ?? caseId(status, 1);
  return {
    case_id: id,
    case_number: `QA-${String(FROZEN.CASE_STATUSES.indexOf(status) + 1).padStart(3, "0")}`,
    domain: "pharmacist_services",
    service_type_key: "text_consultation",
    status,
    priority: "standard",
    topic_id: CATALOG.topics[0].id,
    intent_id: CATALOG.intents[0].id,
    catalog_snapshot: { service_type: CATALOG.serviceType, topic: CATALOG.topics[0], intent: CATALOG.intents[0] },
    policy_snapshot: { captured_at: "2026-11-07T08:00:00.000Z" },
    policy_snapshot_version: 1,
    price_snapshot: {
      amount_minor: FROZEN.SINGLE_PRICE_MINOR,
      currency: FROZEN.CURRENCY,
      provider_share_minor: FROZEN.PROVIDER_SHARE_MINOR,
      platform_share_minor: FROZEN.PLATFORM_SHARE_MINOR,
      pricing_config_version: 1,
      captured_at: "2026-11-07T08:00:00.000Z",
    },
    payment_id: null,
    conversation_id: `conv-${id.slice(0, 8)}`,
    assigned_provider_user_id: null,
    follow_up_count: 0,
    acceptance_due_at: null,
    first_response_due_at: null,
    final_answer_due_at: null,
    patient_reply_due_at: null,
    sla_warning_at: null,
    sla_breached_at: null,
    submitted_at: null,
    accepted_at: null,
    completed_at: null,
    created_at: "2026-11-07T08:00:00.000Z",
    ...overrides,
  };
}

export const FULL_CASES = Object.freeze(
  FROZEN.CASE_STATUSES.map((status) => Object.freeze(makeCase(status))),
);

export const MESSAGES = Object.freeze([
  Object.freeze({
    message_id: "eeeeeeee-0000-4000-8000-000000000001",
    conversation_id: `conv-${QA_CASE_IDS.inConsultation.slice(0, 8)}`,
    case_id: QA_CASE_IDS.inConsultation,
    conversation_seq: 1,
    sender_user_id: QA_USER.user_id,
    sender_role: "patient",
    message_type: "text",
    content: "پرسش آزمایشی: آیا این فرمول باید همراه غذا مصرف شود؟",
    read_at: null,
    created_at: "2026-11-07T08:05:00.000Z",
  }),
  Object.freeze({
    message_id: "eeeeeeee-0000-4000-8000-000000000002",
    conversation_id: `conv-${QA_CASE_IDS.inConsultation.slice(0, 8)}`,
    case_id: QA_CASE_IDS.inConsultation,
    conversation_seq: 2,
    sender_user_id: "00000000-0000-4000-8000-000000000099",
    sender_role: "pharmacist",
    message_type: "text",
    content: "پاسخ آزمایشی داروساز: لطفاً برچسب دارو را ارسال کنید.",
    read_at: null,
    created_at: "2026-11-07T08:10:00.000Z",
  }),
  Object.freeze({
    message_id: "eeeeeeee-0000-4000-8000-000000000003",
    conversation_id: `conv-${QA_CASE_IDS.inConsultation.slice(0, 8)}`,
    case_id: QA_CASE_IDS.inConsultation,
    conversation_seq: 3,
    sender_user_id: "00000000-0000-4000-8000-000000000099",
    sender_role: "pharmacist",
    message_type: "final_answer",
    content: "پاسخ نهایی آزمایشی: مصرف همراه غذا توصیه میشود.",
    read_at: null,
    created_at: "2026-11-07T08:20:00.000Z",
  }),
]);

export const TIMELINE = Object.freeze([
  Object.freeze({ event_id: "f0000001", event_type: "case.created", created_at: "2026-11-07T08:00:00.000Z" }),
  Object.freeze({ event_id: "f0000002", event_type: "case.submitted", created_at: "2026-11-07T08:01:00.000Z" }),
  Object.freeze({ event_id: "f0000003", event_type: "case.accepted", created_at: "2026-11-07T08:04:00.000Z" }),
  Object.freeze({ event_id: "f0000004", event_type: "case.answered", created_at: "2026-11-07T08:20:00.000Z" }),
]);

/** NEVER clean: the malware scanner is an open decision. */
export const ATTACHMENTS = Object.freeze([
  Object.freeze({
    attachment_id: "ab000000-0000-4000-8000-000000000001",
    case_id: QA_CASE_IDS.inConsultation,
    detected_mime_type: "image/png",
    size_bytes: 20480,
    scan_status: "quarantined",
    scan_state: "quarantined",
    scan_attempts: 0,
    created_at: "2026-11-07T08:06:00.000Z",
  }),
  Object.freeze({
    attachment_id: "ab000000-0000-4000-8000-000000000002",
    case_id: QA_CASE_IDS.inConsultation,
    detected_mime_type: "application/pdf",
    size_bytes: 51200,
    scan_status: "scan_failed",
    scan_state: "scan_failed",
    scan_attempts: 3,
    created_at: "2026-11-07T08:07:00.000Z",
  }),
]);

// ───────────────────────────── scenarios ───────────────────────────────────────
/**
 * Each scenario describes a COMPLETE, deterministic state. `errors` maps a
 * route pattern to an HTTP verdict so the UI's error states can be reproduced.
 * `latencyMs` / `drop` are modifiers controlled at runtime, not scenarios.
 */
function baseScenario(overrides = {}) {
  return {
    catalog: "full",
    cases: [],
    entitlements: entitlements(),
    plans: [], // truthful: no active plan can exist yet
    messages: [],
    timeline: [],
    attachments: [],
    assignment: { status: "unassigned", provider_user_id: null },
    payment: { status: "not_initiated" },
    refund: { items: [], total: 0 },
    quota: null,
    lifecycle: {
      policy: LIFECYCLE_DEFAULTS,
      endRequests: [],
      appeals: [],
      surveys: [],
      reports: [],
      notices: [],
    },
    errors: {},
    notes: [],
    contractViolation: false,
    ...overrides,
  };
}

export const SCENARIOS = Object.freeze([
  Object.freeze({
    id: "S01-empty",
    title: "خالی / اولین ورود",
    description:
      "هیچ پرونده، ۲ مشاورهٔ رایگان، بدون سهمیه و موجودی، پلنها خالی، همهٔ مقادیر باز.",
    state: baseScenario({ notes: ["فهرست پروندهها Empty State", "کارت gateway خلاصهٔ ۲ / ۰"] }),
  }),
  Object.freeze({
    id: "S02-full",
    title: "دادهٔ کامل (۱۲ وضعیت پرونده)",
    description:
      "همهٔ ۱۲ وضعیت CASE_STATUSES، پیامها، روند، فایلهای قرنطینهای، موجودی نقدی و جبرانی.",
    state: baseScenario({
      cases: FULL_CASES,
      entitlements: entitlements({ cash_minor: 1500000, compensatory_minor: 500000 }),
      messages: MESSAGES,
      timeline: TIMELINE,
      attachments: ATTACHMENTS,
      lifecycle: {
        policy: LIFECYCLE_DEFAULTS,
        endRequests: [{
          end_request_id: "eeeeeeee-0000-4000-8000-000000000001",
          case_id: QA_CASE_IDS.inConsultation,
          reason_code: "ANSWERED",
          status: "pending",
          created_at: "2026-11-07T08:00:00.000Z",
        }],
        appeals: [],
        surveys: [],
        reports: [],
        notices: [],
      },
      notes: ["هر ۱۲ چیپ وضعیت", "دو روش پرداخت نقدی/جبرانی در دسترس"],
    }),
  }),
  Object.freeze({
    id: "S03-pro-active",
    title: "Pro فعال",
    description:
      "سهمیهٔ Pro = ۸، Trial حذفشده، بدون موجودی نقدی؛ کارت پروفایل «فعال» میشود.",
    state: baseScenario({
      cases: [makeCase("in_consultation", { case_id: QA_CASE_IDS.inConsultation })],
      entitlements: entitlements({ pro_quota: 8, free_trial: 0, trial_wiped_by_pro: true }),
      messages: MESSAGES,
      timeline: TIMELINE,
      quota: { case_id: QA_CASE_IDS.inConsultation, eligible: true, remaining_quota: 8, quota_consumed: false },
      notes: ["کارت Pro: اشتراک Pro فعال است", "دکمهٔ مصرف سهمیه در جزئیات"],
    }),
  }),
  Object.freeze({
    id: "S04-no-funds",
    title: "بدون هیچ اعتباری",
    description:
      "Trial = ۰، Pro = ۰، نقدی = ۰، جبرانی = ۰ ⇒ هر ۴ روش پرداخت غیرفعال با دلیل واقعی.",
    state: baseScenario({
      entitlements: entitlements({ free_trial: 0, pro_quota: 0, cash_minor: 0, compensatory_minor: 0 }),
      notes: ["هیچ روش پرداختی قابل انتخاب نیست", "دکمهٔ ثبت غیرفعال میماند"],
    }),
  }),
  Object.freeze({
    id: "S05-cash-rich",
    title: "موجودی نقدی کافی",
    description: "cash_minor = ۵٬۰۰۰٬۰۰۰ IRR ⇒ «موجودی نقدی» در دسترس؛ شارژ همچنان مسدود.",
    state: baseScenario({
      entitlements: entitlements({ cash_minor: 5000000 }),
      notes: ["شارژ کیف پول همچنان «درگاه پیکربندی نشده»"],
    }),
  }),
  Object.freeze({
    id: "S06-compensatory",
    title: "اعتبار جبرانی کافی",
    description: "compensatory_minor = ۲٬۰۰۰٬۰۰۰ IRR ⇒ «اعتبار جبرانی» در دسترس.",
    state: baseScenario({ entitlements: entitlements({ compensatory_minor: 2000000 }) }),
  }),
  Object.freeze({
    id: "S07-terminal",
    title: "پروندهٔ پایانیافته",
    description:
      "یک پروندهٔ completed ⇒ بنر ترمینال، قطع دسترسی فایل، عدم نمایش فرم پیام و انتخاب پرداخت.",
    state: baseScenario({
      cases: [makeCase("completed", { case_id: QA_CASE_IDS.completed, completed_at: "2026-11-07T09:00:00.000Z" })],
      messages: MESSAGES,
      timeline: TIMELINE,
      attachments: ATTACHMENTS,
      notes: ["CASE_CLOSED_FILE_ACCESS_REVOKED"],
    }),
  }),
  Object.freeze({
    id: "S08-permission-denied",
    title: "عدم دسترسی (۴۰۳)",
    description:
      "فهرست و جزئیات پروندهها ۴۰۳ PERMISSION_DENIED؛ اعتبارها ۲۰۰ ⇒ «عدم دسترسی ≠ فقدان داده».",
    state: baseScenario({
      errors: {
        "GET /service-cases": { status: 403, code: "FORBIDDEN", message: "PERMISSION_DENIED" },
        "GET /service-cases/:id": { status: 403, code: "FORBIDDEN", message: "PERMISSION_DENIED" },
      },
      notes: ["Empty State نباید دیده شود"],
    }),
  }),
  Object.freeze({
    id: "S09-server-error",
    title: "خطای سرور (۵۰۰) + تلاش مجدد",
    description: "کاتالوگ، پروندهها، پلنها و اعتبارها ۵۰۰ ⇒ ErrorState با دکمهٔ تلاش مجدد.",
    state: baseScenario({
      errors: {
        "GET /service-cases": { status: 500, code: "INTERNAL_ERROR", message: "QA fixture 500" },
        "GET /service-catalog/*": { status: 500, code: "INTERNAL_ERROR", message: "QA fixture 500" },
        "GET /subscriptions/plans": { status: 500, code: "INTERNAL_ERROR", message: "QA fixture 500" },
        "GET /consultation-commerce/entitlements": { status: 500, code: "INTERNAL_ERROR", message: "QA fixture 500" },
      },
      notes: ["پس از سوییچ به S02 و تلاش مجدد، داده برگردد"],
    }),
  }),
  Object.freeze({
    id: "S10-unauthorized",
    title: "نشست منقضی (۴۰۱)",
    description: "همهٔ درخواستها ۴۰۱ ⇒ refresh تکپرواز، سپس خروج اجباری به صفحهٔ ورود.",
    state: baseScenario({
      errors: { "*": { status: 401, code: "UNAUTHORIZED", message: "SESSION_EXPIRED" } },
      notes: ["حلقهٔ refresh بینهایت ممنوع است"],
    }),
  }),
  Object.freeze({
    id: "S11-not-found",
    title: "پرونده یافت نشد (۴۰۴)",
    description: "فهرست یک پرونده دارد ولی جزئیات آن ۴۰۴ ⇒ ErrorState، نه صفحهٔ خالی.",
    state: baseScenario({
      cases: [makeCase("draft", { case_id: QA_CASE_IDS.draft })],
      errors: {
        "GET /service-cases/:id": { status: 404, code: "NOT_FOUND", message: "CASE_NOT_FOUND" },
      },
    }),
  }),
  Object.freeze({
    id: "S12-conflict",
    title: "تعارض (۴۰۹)",
    description: "ساخت پرونده / سفارش / پیام ۴۰۹ ⇒ پیام فارسی طبقهبندیشده، بدون موفقیت جعلی.",
    state: baseScenario({
      errors: {
        "POST /service-cases": { status: 409, code: "CONFLICT", message: "ORDER_ALREADY_EXISTS_FOR_CASE" },
        "POST /consultation-lifecycle/patient/checkout-intents": { status: 409, code: "CONFLICT", message: "ORDER_ALREADY_EXISTS_FOR_CASE" },
      },
    }),
  }),
  Object.freeze({
    id: "S13-rate-limited",
    title: "محدودیت نرخ (۴۲۹)",
    description: "۴۲۹ ⇒ قابل تلاش مجدد؛ نباید بهعنوان شکست دائمی نمایش داده شود.",
    state: baseScenario({
      errors: {
        "GET /service-catalog/*": { status: 429, code: "TOO_MANY_REQUESTS", message: "RATE_LIMITED" },
      },
    }),
  }),
  Object.freeze({
    id: "S14-undecided",
    title: "همهٔ مقادیر تعییننشده",
    description:
      "کاتالوگ مینیمال، SLA خالی، متون حقوقی خالی، پلنها خالی، اعتبارها صفر، ۱۹ کلید باز.",
    state: baseScenario({
      catalog: "minimal",
      notes: ["همهجا «تعیین نشده»", "هیچ دکمهٔ خرید/پرداخت"],
    }),
  }),
  Object.freeze({
    id: "S15-deep-link",
    title: "دیپلینک و نمایشگر امن",
    description:
      "یک پرونده با شناسهٔ ثابت 1111… برای تست salamat://consultation/case/<id> و نمایشگر فایل.",
    state: baseScenario({
      cases: [makeCase("in_consultation", { case_id: QA_CASE_IDS.deepLink })],
      messages: MESSAGES.map((m) => ({ ...m, case_id: QA_CASE_IDS.deepLink })),
      timeline: TIMELINE,
      attachments: ATTACHMENTS.map((a) => ({ ...a, case_id: QA_CASE_IDS.deepLink })),
      entitlements: entitlements({ cash_minor: 1000000 }),
      notes: ["viewer-grants ⇒ VIEWER_TTL_NOT_CONFIGURED"],
    }),
  }),
  Object.freeze({
    id: "S16-case-draft",
    title: "فقط یک پیشنویس",
    description: "یک پروندهٔ draft ⇒ ویرایش پرسش، ثبت سفارش، ارسال پرونده، لغو، Dialog قرمز.",
    state: baseScenario({
      cases: [makeCase("draft", { case_id: QA_CASE_IDS.draft })],
      entitlements: entitlements({ cash_minor: 1000000 }),
    }),
  }),
  Object.freeze({
    id: "S17-profiles",
    title: "کارت Pro قدیمی + پیشنیازهای بکاند",
    description:
      "بدون سهمیه ⇒ کارت پروفایل «اشتراک Pro فعالی ندارید»؛ لیست پیشنیازهای بکاند قابل مشاهده.",
    state: baseScenario({
      entitlements: entitlements({ pro_quota: 0 }),
      notes: ["PRO_NOT_ENTITLED", "BackendPreconditionsNotice"],
    }),
  }),
  Object.freeze({
    id: "S18-plans-invalid",
    title: "⚠️ منفی / غیرمعتبر — فقط مقاومت UI",
    description:
      "پلنهای active با price/duration برابر null. بکاند فریزشده هرگز چنین حالتی نمیدهد؛ صرفاً بررسی میکند UI باز هم «تعیین نشده» و غیرقابلخرید نشان دهد.",
    state: baseScenario({
      plans: ADMIN_PLANS.map((p) => ({ ...p, active: true })),
      contractViolation: true,
      notes: ["contractViolation=true", "هیچ قیمتی جعل نشده است"],
    }),
  }),
]);

export const DEFAULT_SCENARIO_ID = "S02-full";

export function getScenario(id) {
  return SCENARIOS.find((s) => s.id === id) ?? null;
}

/** Deep clone so the in-memory mutation store can never mutate the frozen seed. */
export function buildScenarioState(id) {
  const scenario = getScenario(id) ?? getScenario(DEFAULT_SCENARIO_ID);
  return structuredClone(scenario.state);
}

export function scenarioCatalogue() {
  return SCENARIOS.map(({ id, title, description, state }) => ({
    id,
    title,
    description,
    contractViolation: state.contractViolation,
    caseCount: state.cases.length,
    notes: state.notes,
  }));
}
