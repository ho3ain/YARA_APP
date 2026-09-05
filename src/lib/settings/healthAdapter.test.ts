import {
  buildConnectorReport,
  registerHealthAdapter,
  resolveHealthAdapter,
  SUPPORTED_HEALTH_TYPES,
  unregisterHealthAdapter,
  type HealthSourceAdapter,
} from "./healthAdapter";

/**
 * The health seam, tested from both sides.
 *
 * Without a native module the app must report "this build cannot sync" — the
 * one answer that is honest — and the moment an adapter exists the same code
 * path reports what the OS granted. Testing only the first half would let a fake
 * "connected" state slip in later.
 */
afterEach(() => unregisterHealthAdapter("health_connect"));

describe("no native adapter (this build)", () => {
  it("has no adapter to call and says the SDK is missing", async () => {
    expect(resolveHealthAdapter("health_connect")).toBeNull();
    const report = await buildConnectorReport("health_connect");
    expect(report).toMatchObject({
      provider: "health_connect",
      status: "unavailable_on_build",
      error_code: "SDK_NOT_INSTALLED",
      granted_types: [],
    });
    expect(report.requested_types).toEqual([...SUPPORTED_HEALTH_TYPES]);
  });

  it("never reports a connection it cannot honour", async () => {
    const report = await buildConnectorReport("health_connect");
    expect(report.status).not.toBe("connected");
  });
});

describe("with a native adapter registered", () => {
  const adapter: HealthSourceAdapter = {
    provider: "health_connect",
    readAvailability: async () => ({
      available: true,
      grantedTypes: ["weight"],
      requestedTypes: ["weight", "steps"],
      deviceTimezone: "Asia/Tehran",
    }),
  };

  it("forwards exactly the types the OS granted", async () => {
    registerHealthAdapter(adapter);
    expect(await buildConnectorReport("health_connect")).toEqual({
      provider: "health_connect",
      status: "connected",
      requested_types: ["weight", "steps"],
      granted_types: ["weight"],
      device_timezone: "Asia/Tehran",
    });
  });

  it("passes the OS's refusal through as the reason", async () => {
    registerHealthAdapter({
      provider: "health_connect",
      readAvailability: async () => ({
        available: false,
        reason: "PERMISSION_DENIED",
        requestedTypes: ["weight"],
      }),
    });
    const report = await buildConnectorReport("health_connect");
    expect(report.status).toBe("unavailable_on_build");
    expect(report.error_code).toBe("PERMISSION_DENIED");
  });

  it("drops back to the unavailable report when the adapter goes away", async () => {
    registerHealthAdapter(adapter);
    unregisterHealthAdapter("health_connect");
    const report = await buildConnectorReport("health_connect");
    expect(report.error_code).toBe("SDK_NOT_INSTALLED");
  });
});
