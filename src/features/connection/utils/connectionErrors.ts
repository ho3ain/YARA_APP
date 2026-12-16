/**
 * Connection error classifier — Persian UX copy per real API error code.
 *
 * Introduced in Phase 8 when the accept/reject actions in
 * ConnectionConfirmationScreen were moved off raw `err.message` (§36):
 * a user reviewing a connection request must always learn what happened
 * and what they can do now, never a raw server string.
 *
 * The code-specific screens (EnterCode / ScanQR) keep their own, context-
 * specific copy — deliberately untouched here so their existing wording
 * does not drift.
 */

import { isConnectivityError } from "@/src/features/auth/utils/authErrors";
import { SalamatError } from "@/src/lib/api/errors";

export function connectionErrorToMessage(err: unknown, fallback: string): string {
  if (isConnectivityError(err)) {
    return "اتصال به سرور برقرار نیست — دوباره تلاش کنید";
  }
  if (err instanceof SalamatError) {
    switch (err.code) {
      case "NOT_FOUND":
        return "این درخواست اتصال یافت نشد یا معتبر نیست.";
      case "CONNECTION_REQUEST_EXPIRED":
        return "مهلت زمانی این کد (۱۰ دقیقه) به پایان رسیده است. از فرستنده درخواست کد جدید کنید.";
      case "CONNECTION_REQUEST_ALREADY_ACCEPTED":
        return "این دعوت‌نامه قبلاً پذیرفته و فعال شده است.";
      case "CONNECTION_REQUEST_ALREADY_REJECTED":
        return "این دعوت‌نامه قبلاً رد شده است.";
      case "CONNECTION_REQUEST_REVOKED":
        return "این دعوت‌نامه توسط ایجادکننده لغو شده است.";
      case "CONNECTION_ALREADY_EXISTS":
        return "شما هم‌اکنون به این کاربر متصل هستید.";
      case "CANNOT_CONNECT_TO_SELF":
        return "امکان اتصال به حساب کاربری خودتان وجود ندارد.";
      case "PRO_SUBSCRIPTION_REQUIRED":
      case "PRO_NOT_ENTITLED":
        return "برای افزودن بیش از یک همراه درمان، نیاز به ارتقا به اشتراک پرو دارید.";
      case "CONFLICT":
        return "این درخواست قبلاً پاسخ داده شده است.";
      case "FORBIDDEN":
        return "شما اجازهٔ تغییر این درخواست را ندارید.";
      case "RATE_LIMITED":
        return "تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.";
      case "SERVICE_UNAVAILABLE":
        return "سرور موقتاً در دسترس نیست — دوباره تلاش کنید";
      case "UNAUTHORIZED":
        return "نشست شما منقضی شده است. لطفاً دوباره وارد شوید.";
      // Care Circle (spec §9): a lost grant is not a generic failure — the
      // relationship or its consent changed, and only the patient can
      // restore it. Never invite a blind retry.
      case "PERMISSION_REVOKED":
        return "این دسترسی دیگر فعال نیست. بیمار آن را تغییر داده یا پس گرفته است.";
      case "CONSENT_WITHDRAWN":
        return "رضایت این رابطهٔ مراقبتی پس گرفته شده است. برای ادامه، بیمار باید دوباره رضایت بدهد.";
      case "CONSENT_POLICY_CHANGED":
      case "CONSENT_SCOPE_CHANGED":
        return "شرایط رضایت این رابطه تغییر کرده است. بیمار باید آن را دوباره تأیید کند.";
      case "CONNECTION_PERMISSION_NOT_ALLOWED":
        return "این دسترسی برای این نوع رابطه قابل انتخاب نیست.";
      case "SUBJECT_ACCESS_DENIED":
        return "به اطلاعات این بیمار دسترسی ندارید.";
      case "RELATIONSHIP_AMBIGUOUS":
        return "رابطهٔ مراقبتی مشخص نیست. از فهرست همراهان دوباره وارد شوید.";
      default:
        return fallback;
    }
  }
  return fallback;
}
