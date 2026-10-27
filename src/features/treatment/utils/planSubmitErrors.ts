import {
  NetworkError,
  SalamatError,
  type ApiErrorCode,
} from "@/src/lib/api/errors";

/**
 * Human Persian submit-failure copy for treatment-plan creation, classified
 * by what the system can safely distinguish (Target-State TS-X-ERR-001 /
 * TS-TREATMENT-FB-002). Raw backend messages are never surfaced.
 */
const SERVER_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  VALIDATION_ERROR: "اطلاعات برنامه کامل نیست — موارد مشخص‌شده را بررسی کنید",
  CONFLICT: "این برنامه قبلاً ثبت شده است",
  UNAUTHORIZED: "دسترسی شما معتبر نیست — لطفاً دوباره وارد شوید",
  FORBIDDEN: "اجازهٔ ثبت این برنامه را ندارید",
  NOT_FOUND: "این مورد دیگر موجود نیست",
  RATE_LIMITED: "تعداد تلاش‌ها زیاد است — کمی بعد دوباره امتحان کنید",
  SERVICE_UNAVAILABLE: "سرور موقتاً در دسترس نیست — دوباره تلاش کنید",
  BAD_GATEWAY: "سرور موقتاً در دسترس نیست — دوباره تلاش کنید",
};

const GENERIC_FAILURE = "ثبت برنامه ناموفق بود — لطفاً دوباره تلاش کنید";
const NETWORK_FAILURE = "اتصال به سرور برقرار نیست — دوباره تلاش کنید";

/**
 * Today entry flows (measurement/activity/symptom logging) — same
 * classification, different subject: the user is logging a record, not
 * creating a plan. Same network copy: offline is the same fact everywhere.
 */
const LOG_GENERIC_FAILURE = "ثبت اطلاعات ناموفق بود — لطفاً دوباره تلاش کنید";

export function entryLogError(err: unknown): string {
  // The API interceptor normalizes server failures into SalamatError (which
  // carries the real status but no `response` property), so it is checked
  // FIRST: a 5xx must read as "server unavailable", not as an offline state.
  if (err instanceof SalamatError) {
    return SERVER_MESSAGES[err.code] ?? LOG_GENERIC_FAILURE;
  }

  const hasServerResponse =
    typeof err === "object" &&
    err !== null &&
    "response" in (err as Record<string, unknown>);

  if (!hasServerResponse) return NETWORK_FAILURE;
  return LOG_GENERIC_FAILURE;
}

export function planSubmitError(err: unknown): string {
  // SalamatError has no Axios `response` property (the client has already
  // normalized it), so it must be classified before the transport fallback;
  // otherwise every 4xx/5xx would be misreported as "offline".
  if (err instanceof SalamatError) {
    return SERVER_MESSAGES[err.code] ?? GENERIC_FAILURE;
  }

  const hasServerResponse =
    typeof err === "object" &&
    err !== null &&
    "response" in (err as Record<string, unknown>);

  if (!hasServerResponse) return NETWORK_FAILURE;
  return GENERIC_FAILURE;
}

/**
 * True only for a transport failure (offline / timeout), where no server
 * verdict exists and durably queueing the exact submission is safe. A server
 * response — including 5xx — is NOT queued by this predicate.
 */
export function isPlanSubmitOfflineError(err: unknown): boolean {
  if (err instanceof NetworkError) return true; // includes TimeoutError
  if (err instanceof SalamatError) return false;
  return !(
    typeof err === "object" &&
    err !== null &&
    "response" in (err as Record<string, unknown>)
  );
}
