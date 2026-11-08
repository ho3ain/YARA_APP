/**
 * Frozen vocabularies mirrored from `YARA_BACKEND` (no invented values).
 *
 * Sources:
 *  - `src/modules/service-case/constants.ts` → CASE_STATUSES, TERMINAL_CASE_STATUSES,
 *    MESSAGE_WRITABLE_STATUSES.
 *  - `src/modules/consultation-commerce/constants.ts` → PAYMENT_METHODS,
 *    DEFAULT_ALLOWED_MEDICAL_MIMES, OPEN_DECISION_KEYS, IRR_PER_TOMAN.
 * Labels below are Persian UI wording ONLY; they never assert a business value.
 */

export const IRR_PER_TOMAN = 10;

export const PAYMENT_METHODS = [
  "free_trial",
  "pro_quota",
  "cash",
  "compensatory",
] as const;

export const CASE_STATUSES = [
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
] as const;

export const TERMINAL_CASE_STATUSES: readonly string[] = [
  "completed",
  "cancelled",
  "refunded",
];

export const MESSAGE_WRITABLE_STATUSES: readonly string[] = [
  "accepted",
  "awaiting_patient",
  "in_consultation",
  "answered",
];

export const DEFAULT_ALLOWED_MEDICAL_MIMES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];

/** Exactly the 27 keys left open after the consolidated owner document. */
export const OPEN_DECISION_KEYS: readonly string[] = [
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
];

/** Persian descriptions of the OPEN keys — descriptions, never decisions. */
export const OPEN_DECISION_LABELS: Record<string, string> = {
  provider_platform_share: "سهم پلتفرم و متخصص",
  gift_credit_priority: "اولویت مصرف اعتبار هدیه",
  pre_acceptance_hold_management: "مدیریت رزرو پیش از پذیرش",
  topic_specialty_catalog: "فهرست نهایی موضوعات و تخصص‌ها",
  emergency_detection_rules: "قواعد شناسایی اورژانس",
  secure_archive_policy: "سیاست نگهداری امن سوابق",
  concurrent_chat_limit: "سقف گفتگوهای همزمان",
  panel_queue_structure: "ساختار صف پنل عملیات",
  appeal_review_criteria: "معیارهای بررسی اعتراض",
  management_report_details: "جزئیات گزارش‌های مدیریتی",
  pro_plan_prices: "قیمت پلن‌های Pro",
  doctor_fee_minor: "حق الزحمهٔ پزشک",
  doctor_in_pro: "قرارگرفتن خدمت پزشک در Pro",
  pro_quota_compensation_after_expiry: "جبران سهمیه پس از انقضای اشتراک",
  cash_wallet_withdrawal: "برداشت نقدی از کیف پول",
  wallet_legal_structure: "ساختار حقوقی کیف پول",
  psp_provider: "درگاه پرداخت",
  callback_signature: "امضای بازگشت درگاه",
  malware_scanner_vendor: "اسکنر امنیتی فایل",
  monitoring_stack: "سامانهٔ پایش",
  alert_thresholds: "آستانهٔ هشدارها",
  on_call_owner: "مسئول شیفت",
  consent_legal_text: "متن حقوقی رضایت",
  medical_archive_retention: "مدت نگهداری پروندهٔ پزشکی",
  sla_numeric_values: "مقادیر عددی SLA",
  notification_templates_locale: "قالب و زبان اعلان‌ها",
  staging_production_authorization: "مجوز انتشار",
  pro_plan_duration_days: "مدت اشتراک",
  pro_third_plan_brand_name: "نام پلن سوم",
};

export const CASE_STATUS_LABELS: Record<string, string> = {
  draft: "پیش نویس",
  awaiting_payment: "در انتظار پرداخت",
  submitted: "ارسال شده",
  awaiting_assignment: "در انتظار تخصیص",
  accepted: "پذیرفته شده",
  awaiting_patient: "در انتظار پاسخ شما",
  in_consultation: "در حال مشاوره",
  referred: "ارجاع داده شده",
  answered: "پاسخ داده شده",
  completed: "پایان یافته",
  cancelled: "لغو شده",
  refunded: "بازپرداخت شده",
};

export const CASE_PRIORITY_LABELS: Record<string, string> = {
  standard: "عادی",
  priority: "اولویت دار",
  guaranteed: "تضمینی",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  free_trial: "مشاورهٔ رایگان",
  pro_quota: "سهمیهٔ Pro",
  cash: "موجودی نقدی",
  compensatory: "اعتبار جبرانی",
};

export const MIME_LABELS: Record<string, string> = {
  "image/jpeg": "JPG / JPEG",
  "image/png": "PNG",
  "application/pdf": "PDF",
  "image/webp": "WebP",
};

export const SCAN_STATE_LABELS: Record<string, string> = {
  quarantined: "در قرنطینه",
  pending: "در انتظار اسکن",
  scanning: "در حال اسکن",
  clean: "تأیید شده",
  scan_failed: "اسکن ناموفق",
  dead: "اسکن متوقف شد",
};

/** Decided numeric lifecycle values from consolidated owner document §15. */
export const LIFECYCLE_DEFAULTS = {
  acceptance_due_minutes: 30,
  response_due_minutes: 15,
  chat_duration_hours: 24,
  chat_warning_minutes: 60,
  record_access_hours: 72,
  appeal_window_hours: 72,
  settlement_calendar_days: [14, 28],
  doctor_enabled: false,
  doctor_fee_minor: null,
  minimum_initial_top_up_minor: null,
  initial_gift_credit_minor: null,
  provider_platform_share: null,
  time_source: "server",
} as const;

/** Persian labels for structured lifecycle codes — descriptions, not decisions. */
export const END_REASON_LABELS: Record<string, string> = {
  ANSWERED: "پرسش پاسخ داده شده است",
  IN_PERSON_VISIT: "نیاز به مراجعهٔ حضوری",
  OUT_OF_SCOPE: "خارج از حیطهٔ تخصص",
  REFERRED_SPECIALIST: "ارجاع به متخصص دیگر",
  MORE_EXAMINATION: "نیاز به بررسی یا معاینهٔ بیشتر",
  PATIENT_INACTIVE: "عدم پاسخگویی بیمار",
  OTHER: "سایر موارد",
};

export const APPEAL_REASON_LABELS: Record<string, string> = {
  NO_RESPONSE_IN_TIME: "عدم پاسخ در مهلت تعیینشده",
  INCOMPLETE_OR_UNCLEAR_ANSWER: "پاسخ ناقص یا نامفهوم",
  IRRELEVANT_ANSWER: "پاسخ نامرتبط",
  INAPPROPRIATE_BEHAVIOR: "رفتار نامناسب",
  UNANSWERED_QUESTIONS: "پرسشهای بیتپاسخ",
  SCIENTIFICALLY_INCORRECT: "پاسخ نادرست از نظر علمی",
  OTHER: "سایر موارد",
};

export const REPORT_REASON_LABELS: Record<string, string> = {
  INSULT_OR_DISRESPECT: "توهین یا بیتاحترامی",
  ADVERTISING_OR_SPAM: "تبلیغات یا پیامهای مزاحم",
  IRRELEVANT_OR_HARASSMENT: "محتوای نامرتبط یا آزاردهنده",
  INAPPROPRIATE_INFORMATION: "اطلاعات نامناسب",
  THREAT_OR_ABUSE: "تهدید یا سوءرفتار",
  OTHER: "سایر موارد",
};

