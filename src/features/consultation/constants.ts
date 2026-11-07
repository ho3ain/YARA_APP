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

/** Exactly the 19 keys left open by the owner (§15 / constants.ts). */
export const OPEN_DECISION_KEYS: readonly string[] = [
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
  "medical_archive_retention",
  "sla_numeric_values",
  "notification_templates_locale",
  "staging_production_authorization",
  "pro_plan_duration_days",
  "pro_third_plan_brand_name",
];

/** Persian descriptions of the OPEN keys — descriptions, never decisions. */
export const OPEN_DECISION_LABELS: Record<string, string> = {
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
