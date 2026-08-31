import { isValidEmail } from "@/src/features/auth/constants/validation";
import { toLatinDigits } from "@/src/utils/digits";

/** RFC 5321 cap, mirrored from the backend `@MaxLength(254)` on the export DTO. */
export const MAX_EMAIL_LENGTH = 254;

export type EmailValidation = { ok: boolean; message?: string };

/**
 * Export-destination email check.
 *
 * Reuses the app's shared `isValidEmail` (same rule as login/register) and adds
 * only the length cap the backend DTO enforces, so a user never learns about an
 * over-long address from a 400.
 */
export function validateExportEmail(value: string): EmailValidation {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return { ok: false, message: "آدرس ایمیل را وارد کنید" };
  if (trimmed.length > MAX_EMAIL_LENGTH) {
    return { ok: false, message: `آدرس ایمیل نباید بیشتر از ${toFa(MAX_EMAIL_LENGTH)} کاراکتر باشد` };
  }
  if (!isValidEmail(trimmed)) return { ok: false, message: "قالب ایمیل درست نیست (مثال: name@example.com)" };
  return { ok: true };
}

function toFa(value: number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

/**
 * Digits only, latin, separators dropped.
 *
 * The UI shows Persian digits everywhere, so a code copied out of a message
 * arrives as «۴۸۰۲۱۳»; `toLatinDigits` normalises it before the format check so
 * paste works, while what goes on the wire stays `^\d{6}$` (the shape
 * `RedeemProgressShareCodeDto` validates).
 */
function codeDigits(value: string): string {
  return toLatinDigits(value ?? "").replace(/\D/g, "");
}

/** A 6-digit code, exactly as `RedeemProgressShareCodeDto` requires. */
export function isProgressCodeFormat(value: string): boolean {
  return /^\d{6}$/.test(codeDigits(value));
}

/** Keeps typing a code forgiving: digits only, max 6. */
export function sanitizeCodeInput(value: string): string {
  return codeDigits(value).slice(0, 6);
}
