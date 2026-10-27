import { NetworkError, SalamatError, TimeoutError } from "@/src/lib/api/errors";
import {
  isPlanSubmitOfflineError,
  planSubmitError,
} from "./planSubmitErrors";

describe("planSubmitErrors", () => {
  it("classifies normalized server errors by code, never as offline", () => {
    expect(
      planSubmitError(new SalamatError("VALIDATION_ERROR", "bad", 400)),
    ).toContain("کامل نیست");
    expect(
      planSubmitError(new SalamatError("SERVICE_UNAVAILABLE", "down", 503)),
    ).toContain("موقتاً در دسترس نیست");
    expect(
      planSubmitError(new SalamatError("FORBIDDEN", "no", 403)),
    ).toContain("اجازهٔ ثبت");
  });

  it("keeps the established offline copy for transport failures", () => {
    expect(planSubmitError(new NetworkError("offline"))).toBe(
      "اتصال به سرور برقرار نیست — دوباره تلاش کنید",
    );
    expect(planSubmitError(new Error("socket closed"))).toBe(
      "اتصال به سرور برقرار نیست — دوباره تلاش کنید",
    );
  });

  it("only transport failures are safe to queue", () => {
    expect(isPlanSubmitOfflineError(new NetworkError("offline"))).toBe(true);
    expect(isPlanSubmitOfflineError(new TimeoutError(1000))).toBe(true);
    expect(
      isPlanSubmitOfflineError(
        new SalamatError("SERVICE_UNAVAILABLE", "down", 503),
      ),
    ).toBe(false);
    expect(isPlanSubmitOfflineError({ response: { status: 500 } })).toBe(false);
  });
});
