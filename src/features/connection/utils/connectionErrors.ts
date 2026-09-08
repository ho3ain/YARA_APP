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
        return "این درخواست اتصال دیگر در دسترس نیست.";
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
      default:
        return fallback;
    }
  }
  return fallback;
}
