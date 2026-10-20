/**
 * env.ts — API base URL resolution.
 *
 * The historical defect: a missing/stale EXPO_PUBLIC_API_BASE_URL silently
 * fell back to a hardcoded LAN IP, so the app talked to a dead host for
 * 30-second timeouts with no way to see which URL was used. These tests pin
 * the new contract:
 *   - a valid absolute URL from the env is used verbatim (trailing slashes stripped)
 *   - a missing or invalid value in dev → localhost fallback (fails fast) + source tag
 *   - a missing value in production → staging default, never a developer machine
 */

type EnvModule = typeof import("./env");

function loadEnvModule(withDev: boolean): EnvModule {
  let mod: EnvModule | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line import/no-named-as-default-member, @typescript-eslint/no-var-requires
    mod = require("./env") as EnvModule;
  });
  expect(mod).toBeDefined();
  return mod!;
}

describe("env.apiBaseUrl", () => {
  const globalScope = globalThis as typeof globalThis & { __DEV__: boolean };
  const originalValue = process.env.EXPO_PUBLIC_API_BASE_URL;
  const originalDev = globalScope.__DEV__;
  const errorSpy = jest
    .spyOn(console, "error")
    .mockImplementation(() => undefined);

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
    errorSpy.mockClear();
  });

  afterAll(() => {
    if (originalValue === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
    } else {
      process.env.EXPO_PUBLIC_API_BASE_URL = originalValue;
    }
    globalScope.__DEV__ = originalDev;
    errorSpy.mockRestore();
  });

  it("uses EXPO_PUBLIC_API_BASE_URL when it is a valid absolute URL", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "http://10.66.46.94:3000";
    globalScope.__DEV__ = true;
    const { env } = loadEnvModule(true);
    expect(env.apiBaseUrl).toBe("http://10.66.46.94:3000");
    expect(env.apiBaseUrlSource).toBe("env");
  });

  it("strips trailing slashes from the configured URL", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "http://10.66.46.94:3000/";
    globalScope.__DEV__ = true;
    const { env } = loadEnvModule(true);
    expect(env.apiBaseUrl).toBe("http://10.66.46.94:3000");
    expect(env.apiBaseUrlSource).toBe("env");
  });

  it("accepts https URLs", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.salamat.example.com";
    globalScope.__DEV__ = true;
    const { env } = loadEnvModule(true);
    expect(env.apiBaseUrl).toBe("https://api.salamat.example.com");
    expect(env.apiBaseUrlSource).toBe("env");
  });

  it("falls back to localhost in dev when the variable is missing, and says why", () => {
    globalScope.__DEV__ = true;
    const { env } = loadEnvModule(true);
    expect(env.apiBaseUrl).toBe("http://localhost:3000");
    expect(env.apiBaseUrlSource).toBe("dev-fallback");
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("EXPO_PUBLIC_API_BASE_URL is NOT set"),
    );
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("npx expo start --go -c"),
    );
  });

  it("rejects non-absolute values (no scheme) instead of using them as a base", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "10.66.46.94:3000";
    globalScope.__DEV__ = true;
    const { env } = loadEnvModule(true);
    expect(env.apiBaseUrl).toBe("http://localhost:3000");
    expect(env.apiBaseUrlSource).toBe("dev-fallback");
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("not an absolute http(s) URL"),
    );
  });

  it("never uses a hardcoded LAN IP as a fallback (regression: 169.254.0.21)", () => {
    globalScope.__DEV__ = true;
    const { env } = loadEnvModule(true);
    expect(env.apiBaseUrl).not.toMatch(/169\.254\./);
    expect(env.apiBaseUrl).not.toMatch(/10\.232\./);
  });

  it("uses the staging default in production when the variable is missing", () => {
    globalScope.__DEV__ = false;
    const { env } = loadEnvModule(false);
    expect(env.apiBaseUrl).toBe("https://staging.salamat.example.com");
    expect(env.apiBaseUrlSource).toBe("staging-default");
  });

  it("still prefers the env variable in production when set", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.salamat.example.com";
    globalScope.__DEV__ = false;
    const { env } = loadEnvModule(false);
    expect(env.apiBaseUrl).toBe("https://api.salamat.example.com");
    expect(env.apiBaseUrlSource).toBe("env");
  });
});
