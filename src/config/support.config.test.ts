/**
 * Support channels and legal documents are deployment configuration, not copy.
 *
 * The behaviour that matters is that a build which was given nothing shows
 * nothing: an app that prints an invented e-mail address or opens `tel:` with a
 * placeholder number is worse than one that says no channel is configured.
 */
import {
  LEGAL_DOCUMENT_LABELS,
  resolveEmergencyChannel,
  MEDICATION_DATABASES,
  resolveLegalDocumentUrl,
  resolveSupportChannels,
} from "./support.config";

const env = process.env as Record<string, string | undefined>;

describe("support channels", () => {
  beforeEach(() => {
    delete env.EXPO_PUBLIC_SUPPORT_EMAIL;
    delete env.EXPO_PUBLIC_SUPPORT_PHONE;
    delete env.EXPO_PUBLIC_SUPPORT_TELEGRAM;
    delete env.EXPO_PUBLIC_SUPPORT_WHATSAPP;
  });

  it("offers no channel when the build configured none", () => {
    expect(resolveSupportChannels()).toEqual([]);
  });

  it("offers exactly the channel that was configured", () => {
    env.EXPO_PUBLIC_SUPPORT_EMAIL = "help@clinic.example";
    expect(resolveSupportChannels()).toEqual([
      {
        kind: "email",
        label: "ایمیل",
        target: "mailto:help@clinic.example",
      },
    ]);
  });

  it("renders every configured channel, in a stable order", () => {
    env.EXPO_PUBLIC_SUPPORT_EMAIL = "help@clinic.example";
    env.EXPO_PUBLIC_SUPPORT_PHONE = "+98 21 1234 5678";
    env.EXPO_PUBLIC_SUPPORT_TELEGRAM = "@clinic_support";
    env.EXPO_PUBLIC_SUPPORT_WHATSAPP = "+982112345678";
    expect(resolveSupportChannels().map((channel) => channel.kind)).toEqual([
      "email",
      "phone",
      "telegram",
      "whatsapp",
    ]);
    expect(resolveSupportChannels()[1]!.target).toBe("tel:+982112345678");
    expect(resolveSupportChannels()[2]!.target).toContain("clinic_support");
  });

  it("rejects values that cannot be dialled or opened", () => {
    env.EXPO_PUBLIC_SUPPORT_EMAIL = "not-an-email";
    env.EXPO_PUBLIC_SUPPORT_PHONE = "undefined";
    env.EXPO_PUBLIC_SUPPORT_TELEGRAM = "a";
    expect(resolveSupportChannels()).toEqual([]);
  });
});

describe("legal documents", () => {
  it("names all three documents the consent matrix refers to", () => {
    expect(Object.keys(LEGAL_DOCUMENT_LABELS)).toEqual([
      "terms",
      "privacy",
      "legal-notice",
    ]);
  });

  it("has no destination unless the build publishes one", () => {
    delete env.EXPO_PUBLIC_TERMS_URL;
    expect(resolveLegalDocumentUrl("terms")).toBeNull();

    env.EXPO_PUBLIC_TERMS_URL = "https://example.com/terms";
    expect(resolveLegalDocumentUrl("terms")).toBe("https://example.com/terms");
    env.EXPO_PUBLIC_TERMS_URL = "javascript:alert(1)";
    expect(resolveLegalDocumentUrl("terms")).toBeNull();
    delete env.EXPO_PUBLIC_TERMS_URL;
  });
});

describe("medication databases", () => {
  it("lists only the catalog this product actually ships", () => {
    expect(MEDICATION_DATABASES).toEqual([
      { code: "IR", label: "ایران", available: true },
    ]);
  });
});

describe("emergency line", () => {
  const original = process.env.EXPO_PUBLIC_EMERGENCY_NUMBER;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_EMERGENCY_NUMBER;
    else process.env.EXPO_PUBLIC_EMERGENCY_NUMBER = original;
  });

  it("does not exist without a configured number", () => {
    delete process.env.EXPO_PUBLIC_EMERGENCY_NUMBER;
    expect(resolveSupportChannels().some((c) => c.kind === "emergency")).toBe(false);
    expect(resolveEmergencyChannel()).toBeNull();
  });

  it("is the first channel and dials exactly the configured number", () => {
    process.env.EXPO_PUBLIC_EMERGENCY_NUMBER = "+98 21-88 000 000";
    const channels = resolveSupportChannels();
    expect(channels[0].kind).toBe("emergency");
    expect(channels[0].label).toBe("تماس اضطراری");
    expect(channels[0].target).toBe("tel:+982188000000");
  });

  it("rejects anything that cannot be dialled", () => {
    for (const value of ["", "  ", "115 ext", "tel:115", "one-one-five", "11"]) {
      process.env.EXPO_PUBLIC_EMERGENCY_NUMBER = value;
      expect(resolveSupportChannels().some((c) => c.kind === "emergency")).toBe(false);
    }
  });
});
