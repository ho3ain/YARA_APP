/**
 * Consultation-specific error classification.
 *
 * Verified against `YARA_BACKEND/src/common/filters/all-exceptions.filter.ts`:
 * most commerce exceptions are thrown with a DOMAIN STRING as the message, so
 * the HTTP envelope carries a GENERIC `code` (BAD_REQUEST / CONFLICT /
 * FORBIDDEN / SERVICE_UNAVAILABLE) and the domain reason in `message`.
 * Only object-shaped exceptions (e.g. PermissionGuard) keep a structured
 * `code`. Therefore this classifier reads `status + message + details`,
 * and NEVER renders a raw technical string to the patient.
 */

import { describeApiError } from "@/src/lib/api/errorMessages";
import { CONSULTATION_COPY } from "../copy";

type ErrorLike = {
  code?: unknown;
  message?: unknown;
  status?: unknown;
  details?: unknown;
};

const DOMAIN_MESSAGES: readonly { match: string; text: string }[] = [
  { match: "PAYMENT_METHOD_EXPLICIT_CHOICE_REQUIRED", text: CONSULTATION_COPY.paymentExplicit },
  { match: "DOCTOR_SERVICE_NOT_ENABLED", text: CONSULTATION_COPY.homeDoctorDisabled },
  { match: "CURRENCY_MISMATCH", text: CONSULTATION_COPY.errorGeneric },
  { match: "ORDER_ALREADY_EXISTS_FOR_CASE", text: "برای این پرونده پیشتر سفارش ثبت شده است." },
  { match: "CALLBACK_VERIFICATION_FAILED", text: CONSULTATION_COPY.paymentGatewayUnavailable },
  { match: "PAYMENT_VERIFICATION_FAILED", text: CONSULTATION_COPY.paymentGatewayUnavailable },
  { match: "VIEWER_TTL_NOT_CONFIGURED", text: CONSULTATION_COPY.fileViewerTtlMissing },
  { match: "PRO_PLAN_NOT_SELLABLE", text: CONSULTATION_COPY.plansUndecidedNote },
  { match: "ORDER_NOT_FOUND_OR_NOT_OWNED", text: "سفارش معتبری برای این خرید یافت نشد." },
  { match: "ORDER_NOT_ELIGIBLE_FOR_PRO", text: "این سفارش برای خرید پلن واجد شرایط نیست." },
  { match: "ORDER_AMOUNT_MISMATCH", text: "مبلغ سفارش با پلن همخوانی ندارد." },
  { match: "NO_ACTIVE_PRO_QUOTA", text: CONSULTATION_COPY.paymentQuotaUnavailable },
  { match: "PRO_QUOTA_EXHAUSTED", text: CONSULTATION_COPY.paymentQuotaUnavailable },
  { match: "INSUFFICIENT_BALANCE", text: CONSULTATION_COPY.paymentCashUnavailable },
  { match: "WALLET_WITHDRAWAL_BLOCKED_LEGAL_REVIEW", text: CONSULTATION_COPY.entitlementNoWithdrawal },
  { match: "WALLET_TRANSFER_NOT_SUPPORTED", text: CONSULTATION_COPY.entitlementNoWithdrawal },
  { match: "CASE_CLOSED_FILE_ACCESS_REVOKED", text: CONSULTATION_COPY.fileViewerRevoked },
  { match: "MEDICAL_FILE_GRANT_REVOKED", text: CONSULTATION_COPY.fileViewerRevoked },
  { match: "DIRECT_DOWNLOAD_DISABLED_USE_VIEWER", text: CONSULTATION_COPY.fileViewerNoDownload },
  { match: "FILE_TYPE_NOT_ALLOWED", text: "این نوع فایل مجاز نیست." },
  { match: "CLINICAL_CONTENT_ACCESS_DENIED", text: CONSULTATION_COPY.errorPermission },
  { match: "CAPABILITY_OUT_OF_SCOPE", text: CONSULTATION_COPY.errorUnavailable },
  { match: "ATTACHMENT_TOKEN_REQUIRED", text: CONSULTATION_COPY.fileViewerNoDownload },
  { match: "CATALOG_ITEM_NOT_FOUND", text: CONSULTATION_COPY.errorNotFound },
  { match: "CASE_NOT_FOUND", text: CONSULTATION_COPY.errorNotFound },
  { match: "NOTIFICATION_TEMPLATE_NOT_APPROVED", text: CONSULTATION_COPY.errorUnavailable },
  { match: "SUBSCRIPTION_GATEWAY_NOT_CONFIGURED", text: CONSULTATION_COPY.errorUnavailable },
  { match: "PERMISSION_DENIED", text: CONSULTATION_COPY.errorPermission },
  { match: "EMERGENCY_RED_FLAG_TRIGGERED", text: "علائم خطر اورژانسی شناسایی شد. لطفاً فوری با اورژانس (۱۱۵) تماس بگیرید." },
  { match: "OUT_OF_SCOPE_CLINICAL_TOPIC", text: "این موضوع خارج از حیطه مشاوره آنلاین این پلتفرم است." },
  { match: "ACCURACY_CONFIRMATION_REQUIRED", text: "تایید صحت اطلاعات ثبت‌شده پیش از ارسال نهایی الزامی است." },
  { match: "NO_ACTIVE_PUBLISHED_QUESTIONNAIRE", text: "پرسشنامه فعالی برای این موضوع منتشر نشده است." },
  { match: "SERVICE_TYPE_NOT_ACTIVE", text: "نوع خدمت انتخاب‌شده در حال حاضر غیرفعال است." },
  { match: "DATA_SHARING_GRANT_REVOKED", text: "دسترسی اشتراک‌گذاری داده با موفقیت لغو شد." },
  { match: "INTAKE_SESSION_ALREADY_SUBMITTED", text: "این جلسه شرح‌حال پیش‌تر ارسال نهایی شده است." },
];

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStatus(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * Returns a Persian, user-facing sentence. Technical codes/English strings
 * never reach the screen. Unknown errors fall through to the app's canonical
 * `describeApiError` mapping.
 */
export function describeConsultationError(
  error: unknown,
  fallback: string = CONSULTATION_COPY.errorGeneric,
): string {
  if (!error) return fallback;
  const err = error as ErrorLike;
  const code = asString(err.code);
  const message = asString(err.message);
  const status = asStatus(err.status);

  for (const entry of DOMAIN_MESSAGES) {
    if (message.includes(entry.match) || code === entry.match) return entry.text;
  }

  if (status === 403 || code === "FORBIDDEN") return CONSULTATION_COPY.errorPermission;
  if (status === 404 || code === "NOT_FOUND") return CONSULTATION_COPY.errorNotFound;
  if (status === 501 || code === "NOT_IMPLEMENTED") return CONSULTATION_COPY.errorUnavailable;
  if (status === 503 || code === "SERVICE_UNAVAILABLE") {
    return CONSULTATION_COPY.errorUnavailable;
  }
  if (status === 409 || code === "CONFLICT") {
    return "درخواست با وضعیت فعلی پرونده همخوانی ندارد.";
  }

  return describeApiError(error, fallback);
}

/** True when the failure is a permanent (non-retryable) client verdict. */
export function isDeterministicConsultationError(error: unknown): boolean {
  const status = asStatus((error as ErrorLike | null)?.status);
  return status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;
}
