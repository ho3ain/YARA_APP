import {
  NetworkError,
  SalamatError,
  TimeoutError,
  type ApiErrorCode,
} from "@/src/lib/api";
import {
  AUTH_UNEXPECTED_ERROR,
  authErrorToMessage,
  authFieldErrors,
  isConnectivityError,
} from "./authErrors";

/**
 * Canonical auth error classification — the screen layer must never render
 * `err.message` (server-authored English technical text). These tests lock the
 * Persian mapping per backend ApiErrorCode and the connectivity class that
 * routes to the canonical Toast instead of a banner.
 */

describe("authErrorToMessage", () => {
  it("maps each backend code to Persian copy that never leaks the raw message", () => {
    const cases: readonly [ApiErrorCode, string][] = [
      ["UNAUTHORIZED", "اطلاعات ورود صحیح نیست. دوباره تلاش کنید."],
      ["CONFLICT", "این حساب قبلاً ثبت شده است."],
      ["RATE_LIMITED", "تعداد تلاش‌های شما زیاد است. لطفاً چند دقیقه دیگر تلاش کنید."],
      ["INTERNAL_ERROR", "مشکلی در سرور پیش آمد. لطفاً کمی بعد دوباره تلاش کنید."],
      ["SERVICE_UNAVAILABLE", "سرور موقتاً در دسترس نیست. لطفاً کمی بعد تلاش کنید."],
    ];
    for (const [code, expected] of cases) {
      const err = new SalamatError(code, "Session expired. Please log in again.", 401);
      expect(authErrorToMessage(err)).toBe(expected);
    }
  });

  it("never returns the server-authored message", () => {
    const err = new SalamatError(
      "UNKNOWN_ERROR",
      "Raw stack detail: E_CONN refuser at /auth/verify-otp",
      500,
    );
    const mapped = authErrorToMessage(err) ?? "";
    expect(mapped).not.toContain("Raw stack");
    expect(mapped).not.toContain("/auth/verify-otp");
  });

  it("routes network/timeout to null (canonical Toast territory)", () => {
    expect(authErrorToMessage(new NetworkError("offline"))).toBeNull();
    expect(authErrorToMessage(new TimeoutError(30000))).toBeNull();
  });

  it("falls back for unknown throwables", () => {
    expect(authErrorToMessage(new Error("weird"))).toBe(AUTH_UNEXPECTED_ERROR);
    expect(authErrorToMessage(undefined)).toBe(AUTH_UNEXPECTED_ERROR);
  });
});

describe("isConnectivityError", () => {
  it("detects the offline class by type or name", () => {
    expect(isConnectivityError(new NetworkError("offline"))).toBe(true);
    expect(isConnectivityError(new TimeoutError(30000))).toBe(true);
    expect(isConnectivityError(Object.assign(new Error("x"), { name: "NetworkError" }))).toBe(true);
    expect(isConnectivityError(new SalamatError("INTERNAL_ERROR", "x", 500))).toBe(false);
  });
});

describe("authFieldErrors", () => {
  it("splits validation errors into known form fields", () => {
    const err = new SalamatError("VALIDATION_ERROR", "invalid", 422, undefined, undefined, {
      validation_errors: [
        { field: "phone", message: "شماره معتبر نیست" },
        { field: "verification_code", message: "کد نامعتبر است" },
        { field: "email", message: "ایمیل معتبر نیست" },
      ],
    });
    const { fields, rest } = authFieldErrors(err);
    expect(fields).toEqual([
      { field: "phone", message: "شماره معتبر نیست" },
      { field: "code", message: "کد نامعتبر است" },
      { field: "email", message: "ایمیل معتبر نیست" },
    ]);
    expect(rest).toBeNull();
  });

  it("keeps unknown-field messages visible instead of dropping them", () => {
    const err = new SalamatError("VALIDATION_ERROR", "invalid", 422, undefined, undefined, {
      validation_errors: [{ field: "captcha_token", message: "کد امنیتی نامعتبر است" }],
    });
    const { fields, rest } = authFieldErrors(err);
    expect(fields).toEqual([]);
    expect(rest).toBe("کد امنیتی نامعتبر است");
  });

  it("translates OPS-101 stable codes into Persian field copy", () => {
    const err = new SalamatError("VALIDATION_ERROR", "invalid", 422, undefined, undefined, {
      validation_errors: [
        { field: "password", message: "AUTH.PASSWORD_MIN_LENGTH" },
        { field: "phone", message: "AUTH.PHONE_E164_FORMAT" },
      ],
    });
    const { fields, rest } = authFieldErrors(err);
    expect(fields).toEqual([
      { field: "password", message: "رمز عبور باید حداقل ۸ کاراکتر باشد." },
      { field: "phone", message: "شماره موبایل معتبر نیست." },
    ]);
    expect(rest).toBeNull();
  });

  it("never renders an unknown code-shaped message raw", () => {
    const err = new SalamatError("VALIDATION_ERROR", "invalid", 422, undefined, undefined, {
      validation_errors: [{ field: "password", message: "AUTH.SOMETHING_NEW" }],
    });
    const { fields } = authFieldErrors(err);
    expect(fields[0].message).toBe(AUTH_UNEXPECTED_ERROR);
  });

  it("returns empty for non-validation failures", () => {
    expect(authFieldErrors(new SalamatError("CONFLICT", "x", 409))).toEqual({
      fields: [],
      rest: null,
    });
  });
});
