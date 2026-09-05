import { referralShareMessage, resolveReferralLink } from "./referral.config";

/**
 * The referral link is a deployment value, and the app hides the row when it is
 * missing — so the whole contract of this module is "an absolute URL in, the
 * same URL out; anything else, nothing at all".
 */
describe("referral config", () => {
  const original = process.env.EXPO_PUBLIC_REFERRAL_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_REFERRAL_URL;
    else process.env.EXPO_PUBLIC_REFERRAL_URL = original;
  });

  it("returns nothing when the build says nothing", () => {
    delete process.env.EXPO_PUBLIC_REFERRAL_URL;
    expect(resolveReferralLink()).toBeNull();
  });

  it("rejects blank, partial and non-web values", () => {
    for (const value of ["   ", "yara.app/invite", "yara://invite", "javascript:alert(1)", "https://"]) {
      process.env.EXPO_PUBLIC_REFERRAL_URL = value;
      expect(resolveReferralLink()).toBeNull();
    }
  });

  it("accepts an absolute http(s) URL and keeps it verbatim", () => {
    const value = " https://yara.health/invite/kavousi?a=1 ";
    process.env.EXPO_PUBLIC_REFERRAL_URL = value;
    expect(resolveReferralLink()).toBe("https://yara.health/invite/kavousi?a=1");
  });

  it("reads the environment at call time, not at import", () => {
    delete process.env.EXPO_PUBLIC_REFERRAL_URL;
    expect(resolveReferralLink()).toBeNull();
    process.env.EXPO_PUBLIC_REFERRAL_URL = "https://yara.health/invite/late";
    expect(resolveReferralLink()).toBe("https://yara.health/invite/late");
  });

  it("writes a Persian sentence around the link and claims no reward", () => {
    const link = "https://yara.health/invite/kavousi";
    const message = referralShareMessage(link);
    expect(message).toContain(link);
    expect(message).toMatch(/را به یک دوست معرفی کنید/);
    expect(message).not.toMatch(/تخفیف|هدیه|پاداش| رایگان/);
  });
});
