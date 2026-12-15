/**
 * The connection error classifier — Persian copy per real API error code.
 *
 * This table is the app-wide model for server-error translation
 * (TS-CARE-PRESERVE-001): every assertion here pins what a user sees for a
 * given contract error, so a raw `err.message` can never leak back into a
 * connection screen unnoticed.
 */

import { NetworkError, SalamatError, TimeoutError, type ApiErrorCode } from "@/src/lib/api/errors";

import { connectionErrorToMessage } from "./connectionErrors";

const FALLBACK = "پیام جایگزین";

function salamatError(code: ApiErrorCode) {
  return new SalamatError(code, "raw server text", 500);
}

describe("connectionErrorToMessage", () => {
  it("translates each contract error code to its human Persian line", () => {
    expect(connectionErrorToMessage(salamatError("NOT_FOUND"), FALLBACK)).toBe(
      "این درخواست اتصال یافت نشد یا معتبر نیست.",
    );
    expect(
      connectionErrorToMessage(salamatError("CONNECTION_REQUEST_EXPIRED"), FALLBACK),
    ).toBe("مهلت زمانی این کد (۱۰ دقیقه) به پایان رسیده است. از فرستنده درخواست کد جدید کنید.");
    expect(
      connectionErrorToMessage(salamatError("CONNECTION_REQUEST_ALREADY_ACCEPTED"), FALLBACK),
    ).toBe("این دعوت‌نامه قبلاً پذیرفته و فعال شده است.");
    expect(
      connectionErrorToMessage(salamatError("CONNECTION_REQUEST_ALREADY_REJECTED"), FALLBACK),
    ).toBe("این دعوت‌نامه قبلاً رد شده است.");
    expect(
      connectionErrorToMessage(salamatError("CONNECTION_REQUEST_REVOKED"), FALLBACK),
    ).toBe("این دعوت‌نامه توسط ایجادکننده لغو شده است.");
    expect(
      connectionErrorToMessage(salamatError("CONNECTION_ALREADY_EXISTS"), FALLBACK),
    ).toBe("شما هم‌اکنون به این کاربر متصل هستید.");
    expect(
      connectionErrorToMessage(salamatError("CANNOT_CONNECT_TO_SELF"), FALLBACK),
    ).toBe("امکان اتصال به حساب کاربری خودتان وجود ندارد.");
    expect(connectionErrorToMessage(salamatError("CONFLICT"), FALLBACK)).toBe(
      "این درخواست قبلاً پاسخ داده شده است.",
    );
    expect(connectionErrorToMessage(salamatError("FORBIDDEN"), FALLBACK)).toBe(
      "شما اجازهٔ تغییر این درخواست را ندارید.",
    );
    expect(connectionErrorToMessage(salamatError("RATE_LIMITED"), FALLBACK)).toBe(
      "تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.",
    );
    expect(
      connectionErrorToMessage(salamatError("SERVICE_UNAVAILABLE"), FALLBACK),
    ).toBe("سرور موقتاً در دسترس نیست — دوباره تلاش کنید");
    expect(connectionErrorToMessage(salamatError("UNAUTHORIZED"), FALLBACK)).toBe(
      "نشست شما منقضی شده است. لطفاً دوباره وارد شوید.",
    );
  });

  it("never exposes the raw server message", () => {
    const msg = connectionErrorToMessage(salamatError("INTERNAL_ERROR"), FALLBACK);
    expect(msg).toBe(FALLBACK);
    expect(msg).not.toContain("raw server text");
  });

  it("recognizes connectivity failures (network + timeout)", () => {
    expect(connectionErrorToMessage(new NetworkError("offline"), FALLBACK)).toBe(
      "اتصال به سرور برقرار نیست — دوباره تلاش کنید",
    );
    expect(connectionErrorToMessage(new TimeoutError(3000), FALLBACK)).toBe(
      "اتصال به سرور برقرار نیست — دوباره تلاش کنید",
    );
  });

  it("falls back for anything it does not know", () => {
    expect(connectionErrorToMessage(new Error("boom"), FALLBACK)).toBe(FALLBACK);
    expect(connectionErrorToMessage(undefined, FALLBACK)).toBe(FALLBACK);
  });
});
