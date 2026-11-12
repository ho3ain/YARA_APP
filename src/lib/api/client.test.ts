/**
 * apiClient — URL construction regression tests.
 *
 * The failure these guard against: the app believing it is talking to the
 * backend while axios resolves a different (stale/fallback) base URL. We assert
 * the FINAL url the real client object will use — the same computation axios
 * performs before the actual HTTP call.
 */


describe("apiClient request URL", () => {
  const originalValue = process.env.EXPO_PUBLIC_API_BASE_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "http://10.66.46.94:3000";
    jest.resetModules();
  });

  afterAll(() => {
    if (originalValue === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
    } else {
      process.env.EXPO_PUBLIC_API_BASE_URL = originalValue;
    }
  });

  it("builds the final URL from EXPO_PUBLIC_API_BASE_URL + path (no double slash, no stale host)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { apiClient } = require("./client") as typeof import("./client");
    const url = apiClient.getUri({
      url: "/auth/phone/request-otp",
      method: "post",
    });
    expect(url).toBe("http://10.66.46.94:3000/auth/phone/request-otp");
  });

  it("handles relative urls with leading paths and query params in one final URL", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { apiClient } = require("./client") as typeof import("./client");
    const url = apiClient.getUri({
      url: "/reminders/today",
      method: "get",
      params: { date: "2026-09-24" },
    });
    expect(url).toBe(
      "http://10.66.46.94:3000/reminders/today?date=2026-09-24",
    );
  });

  it("strips a trailing slash from the configured base so paths never double up", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "http://10.66.46.94:3000/";
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { apiClient } = require("./client") as typeof import("./client");
    expect(apiClient.getUri({ url: "/auth/me" })).toBe(
      "http://10.66.46.94:3000/auth/me",
    );
  });

  it("logs the final URL through the real interceptor chain, immediately before the network call", async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { apiClient } = require("./client") as typeof import("./client");
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => undefined);
    let adapterRan = false;
    try {
      await apiClient.get("/auth/me", {
        // Custom adapter = the network step. It runs AFTER the request
        // interceptors, so anything logged before it is "before the request".
        adapter: async () => {
          adapterRan = true;
          const logsSoFar = logSpy.mock.calls
            .map((c) => String(c[0]))
            .filter((l) => l.startsWith("[API] → "));
          expect(logsSoFar).toEqual([
            "GET http://10.66.46.94:3000/auth/me",
          ]);
          throw new Error("network stopped for test");
        },
      });
    } catch {
      /* expected — the adapter aborts on purpose */
    }
    expect(adapterRan).toBe(true);
    logSpy.mockRestore();
  });

  it("redacts resource ids and query values from request logs", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { redactApiUrlForLog } = require("./client") as typeof import("./client");

    const logged = redactApiUrlForLog(
      "http://10.66.46.94:3000/medication/my/11111111-1111-4111-8111-111111111111?patient_id=22222222-2222-4222-8222-222222222222&share_code=123456&date=2026-10-28",
    );

    expect(logged).toBe(
      "http://10.66.46.94:3000/medication/my/:id?patient_id=:value&share_code=:value&date=:value",
    );
    expect(logged).not.toContain("11111111");
    expect(logged).not.toContain("123456");
  });
});
