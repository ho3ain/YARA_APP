/**
 * Canonical authentication error classification (§15 of the Phase 6 prompt).
 *
 * The API layer (`lib/api/errors.ts`) normalizes every failure into
 * `SalamatError` / `NetworkError` / `TimeoutError`. What the auth screens must
 * NEVER do is render `err.message` directly: the message is a server-authored,
 * English, technical string ("Session expired. Please log in again.").
 *
 * This module is the single mapping point from those typed failures to
 * human Persian copy. It answers the two questions every visible error must
 * answer: what happened, and what can I do now.
 *
 * Copy contracts preserved from the screens' existing (verified-best) wording:
 * - the network/timeout Toast wording in LoginScreen is the product's error
 *   reference (TS-AUTH-EMOT-001) and stays in the screens, not here;
 * - invalid-credentials / invalid-OTP both arrive as UNAUTHORIZED and the
 *   screens keep their context-specific copy before falling back to this map.
 */

import { NetworkError, SalamatError, TimeoutError } from "@/src/lib/api";

export type AuthErrorField = "phone" | "code" | "email" | "password";

export type AuthFieldError = {
  field: AuthErrorField;
  message: string;
};

/** Fallback copy when the failure carries no usable semantic. */
export const AUTH_UNEXPECTED_ERROR =
  "خطای غیرمنتظره. لطفاً دوباره تلاش کنید.";

/** Persian copy per backend `ApiErrorCode` (lib/api/errors.ts union). */
const API_CODE_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "اطلاعات ورود صحیح نیست. دوباره تلاش کنید.",
  FORBIDDEN: "دسترسی به این بخش امکان‌پذیر نیست.",
  NOT_FOUND: "حسابی با این اطلاعات پیدا نشد.",
  CONFLICT: "این حساب قبلاً ثبت شده است.",
  RATE_LIMITED: "تعداد تلاش‌های شما زیاد است. لطفاً چند دقیقه دیگر تلاش کنید.",
  INTERNAL_ERROR: "مشکلی در سرور پیش آمد. لطفاً کمی بعد دوباره تلاش کنید.",
  NOT_IMPLEMENTED: "این قابلیت هنوز فعال نشده است.",
  BAD_GATEWAY: "ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.",
  SERVICE_UNAVAILABLE: "سرور موقتاً در دسترس نیست. لطفاً کمی بعد تلاش کنید.",
  VALIDATION_ERROR: "اطلاعات وارد شده معتبر نیست.",
  UNKNOWN_ERROR: AUTH_UNEXPECTED_ERROR,
};

/**
 * OPS-101 — the backend now puts STABLE CODES (e.g. AUTH.PASSWORD_MIN_LENGTH)
 * into `details.validation_errors[].message` instead of Persian text. The
 * patient app translates them here, at this single boundary; screens keep
 * rendering the mapped Persian copy unchanged. Unknown code-shaped strings
 * never reach the UI raw — they fall back to the unexpected-error copy.
 * Non-code strings (defensive: older backends / plain text) pass through.
 */
const VALIDATION_CODE_MESSAGES: Record<string, string> = {
  "AUTH.PHONE_REQUIRED": "شماره موبایل را وارد کنید.",
  "AUTH.PHONE_E164_FORMAT": "شماره موبایل معتبر نیست.",
  "AUTH.PASSWORD_REQUIRED": "رمز عبور را وارد کنید.",
  "AUTH.PASSWORD_MIN_LENGTH": "رمز عبور باید حداقل ۸ کاراکتر باشد.",
  "AUTH.PASSWORD_UPPERCASE_REQUIRED":
    "رمز عبور باید حداقل یک حرف بزرگ لاتین داشته باشد.",
  "AUTH.PASSWORD_LOWERCASE_REQUIRED":
    "رمز عبور باید حداقل یک حرف کوچک لاتین داشته باشد.",
  "AUTH.PASSWORD_DIGIT_REQUIRED": "رمز عبور باید حداقل یک رقم داشته باشد.",
  "AUTH.PASSWORD_SPECIAL_REQUIRED":
    "رمز عبور باید حداقل یک نویسهٔ ویژه داشته باشد.",
  "AUTH.VERIFY_TOKEN_REQUIRED": "کد تأیید را وارد کنید.",
};

/** Translate one validation message; code-shaped but unknown → generic copy. */
export function translateValidationMessage(message: string): string {
  if (VALIDATION_CODE_MESSAGES[message]) return VALIDATION_CODE_MESSAGES[message];
  if (/^[A-Z]+\.[A-Z0-9_]+$/.test(message)) return AUTH_UNEXPECTED_ERROR;
  return message;
}

/**
 * Map a caught failure to Persian copy for a top-level banner.
 * Returns `null` for network/timeout — those render through the canonical
 * themed Toast in the screens (offline copy must not sit in a dismissible
 * banner above a form).
 */
export function authErrorToMessage(err: unknown): string | null {
  if (err instanceof SalamatError) {
    return API_CODE_MESSAGES[err.code] ?? AUTH_UNEXPECTED_ERROR;
  }
  if (
    err instanceof Error &&
    (err.name === "NetworkError" || err.name === "TimeoutError")
  ) {
    return null;
  }
  return AUTH_UNEXPECTED_ERROR;
}

/** True when the failure is the offline/timeout class (→ canonical Toast). */
export function isConnectivityError(err: unknown): boolean {
  return (
    err instanceof NetworkError ||
    err instanceof TimeoutError ||
    (err instanceof Error &&
      (err.name === "NetworkError" || err.name === "TimeoutError"))
  );
}

const FIELD_KEYS: readonly { key: string; field: AuthErrorField }[] = [
  { key: "phone", field: "phone" },
  { key: "code", field: "code" },
  { key: "email", field: "email" },
  { key: "password", field: "password" },
];

/**
 * Server validation errors → per-field copy. Fields the backend names that do
 * not map to a known form field land in the returned banner message instead
 * of being dropped.
 */
export function authFieldErrors(err: unknown): {
  fields: AuthFieldError[];
  rest: string | null;
} {
  if (!(err instanceof SalamatError) || !err.isValidationError()) {
    return { fields: [], rest: null };
  }

  const fields: AuthFieldError[] = [];
  let rest: string | null = null;

  for (const { field: backendField, message } of err.validationErrors()) {
    const display = translateValidationMessage(message);
    const match = FIELD_KEYS.find(({ key }) => backendField.includes(key));
    if (match) {
      fields.push({ field: match.field, message: display });
    } else if (rest === null) {
      rest = display;
    }
  }

  return { fields, rest };
}
