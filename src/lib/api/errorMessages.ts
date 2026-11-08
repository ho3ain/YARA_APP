/**
 * Error message mapping (P1-9 §11) — the ONE place that turns raw request
 * failures into user-facing Persian text.
 *
 * Screens keep their own context-specific strings («خطا در بارگذاری ارتباط‌ها»)
 * where they already have them; this layer is for paths that would otherwise
 * leak technical detail (axios codes, HTTP statuses, English internals) into
 * the UI. It never invents meaning: unknown errors fall through to the
 * caller's fallback.
 *
 * Classes (P1 §11): network/offline, timeout, auth/session, permission,
 * server, validation, unknown. No stack traces, no statuses, no codes.
 */

export type ApiErrorLike = {
  code?: string;
  message?: string;
  /** SalamatError carries the HTTP status directly on the error. */
  status?: number;
  response?: { status?: number };
  isAxiosError?: boolean;
};

export function describeApiError(
  error: unknown,
  fallback = "خطایی رخ داد. لطفاً دوباره تلاش کنید.",
): string {
  if (!error) return fallback;

  const err = error as ApiErrorLike;
  const code = err.code ?? "";
  const status = err.status ?? err.response?.status;

  // Network layer first: offline / unreachable is the most actionable class.
  if (
    code === "NETWORK_ERROR" ||
    code === "ECONNABORTED" ||
    code === "ERR_NETWORK"
  ) {
    return "اتصال برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.";
  }
  if (code === "ETIMEDOUT" || code === "ECONNREFUSED") {
    return "پاسخی از سرور دریافت نشد. لطفاً دوباره تلاش کنید.";
  }

  if (
    code === "ACCOUNT_SUSPENDED" ||
    code === "AUTH.ACCOUNT_SUSPENDED" ||
    (err.message ?? "").includes("ACCOUNT_SUSPENDED")
  ) {
    return "حساب کاربری شما تعلیق شده است؛ برای پیگیری با پشتیبانی تماس بگیرید.";
  }
  if (status === 401) {
    return "نشست شما منقضی شده است. لطفاً دوباره وارد شوید.";
  }
  if (status === 403) {
    return "دسترسی لازم برای این کار را ندارید.";
  }
  if (status !== undefined && status >= 500) {
    return "خطایی در سرور رخ داد. لطفاً کمی بعد دوباره تلاش کنید.";
  }
  if (status !== undefined && status >= 400) {
    return "درخواست انجام نشد. لطفاً اطلاعات را بررسی و دوباره تلاش کنید.";
  }

  return fallback;
}
