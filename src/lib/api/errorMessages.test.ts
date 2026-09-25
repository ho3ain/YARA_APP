import { describeApiError } from "./errorMessages";

/**
 * P1-9 §11 — error mapping: raw network/status failures become calm Persian
 * sentences; unknown errors fall through to the caller's fallback untouched.
 */
describe("describeApiError", () => {
  it("maps network errors to a connection message", () => {
    expect(describeApiError({ code: "NETWORK_ERROR" })).toMatch(/اتصال برقرار نشد/);
    expect(describeApiError({ code: "ERR_NETWORK" })).toMatch(/اتصال برقرار نشد/);
  });

  it("maps timeouts/refusals without blaming the user", () => {
    expect(describeApiError({ code: "ETIMEDOUT" })).toMatch(/پاسخی از سرور دریافت نشد/);
  });

  it("maps auth and permission statuses", () => {
    expect(describeApiError({ response: { status: 401 } })).toMatch(/منقضی/);
    expect(describeApiError({ response: { status: 403 } })).toMatch(/دسترسی/);
  });

  it("maps server errors vs client errors", () => {
    expect(describeApiError({ response: { status: 500 } })).toMatch(/سرور/);
    expect(describeApiError({ response: { status: 422 } })).toMatch(/بررسی/);
  });

  it("never leaks technical detail", () => {
    const out = describeApiError({ code: "WEIRD_CODE", message: "AxiosError: boom" });
    expect(out).not.toMatch(/Axios|ERR_|HTTP|500/i);
  });

  it("returns the caller's fallback for unknown errors", () => {
    expect(describeApiError({ code: "SOMETHING_ELSE" }, "خطای بارگذاری ارتباط‌ها")).toBe(
      "خطای بارگذاری ارتباط‌ها",
    );
    expect(describeApiError(null, "خطای بارگذاری")).toBe("خطای بارگذاری");
  });
});
