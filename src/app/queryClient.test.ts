import { NetworkError, SalamatError } from "@/src/lib/api/errors";

import { shouldRetryQuery } from "./queryClient";

describe("shouldRetryQuery", () => {
  it.each([
    ["PATIENT_PROFILE_REQUIRED", 404],
    ["NOT_FOUND", 404],
    ["UNAUTHORIZED", 401],
    ["FORBIDDEN", 403],
    ["CONFLICT", 409],
    ["VALIDATION_ERROR", 422],
  ] as const)("does not retry deterministic %s responses", (code, status) => {
    expect(shouldRetryQuery(0, new SalamatError(code, "classified", status))).toBe(false);
  });

  it.each([
    ["TIMEOUT", 408],
    ["RATE_LIMITED", 429],
    ["INTERNAL_ERROR", 500],
    ["SERVICE_UNAVAILABLE", 503],
  ] as const)("keeps one retry for potentially transient %s responses", (code, status) => {
    const error = new SalamatError(code, "classified", status);
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });

  it("keeps one retry for transport failures", () => {
    const error = new NetworkError("offline");
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });
});
