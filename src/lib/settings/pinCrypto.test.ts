import {
  createPinEnvelope,
  isCommonPin,
  isStrongEnoughPin,
  verifyPinAgainstEnvelope,
} from "./pinCrypto";

/**
 * The device half of the app lock, tested where it is actually decided.
 *
 * The bug this guards against is specific and was real in this app: the PIN used
 * to be written to SecureStore in plaintext and compared with `===`. So the
 * assertions below are "the stored form is not the PIN" and "verification works
 * without ever being able to invert the stored form" — plus the attempt-policy
 * helpers that keep 0000/1234 from being enrolled at all.
 */
describe("pin envelope", () => {
  it("never stores anything resembling the PIN", () => {
    const envelope = createPinEnvelope("4815");

    expect(envelope).not.toContain("4815");
    expect(envelope.startsWith("v1$")).toBe(true);
    // salt + iterations + 32-byte digest
    const [, salt, iterations, hash] = envelope.split("$");
    expect(salt.length).toBeGreaterThan(16);
    expect(Number(iterations)).toBeGreaterThanOrEqual(10_000);
    expect(hash.length).toBeGreaterThan(40);
  });

  it("accepts the right PIN and rejects a wrong one", () => {
    const envelope = createPinEnvelope("4815");

    expect(verifyPinAgainstEnvelope("4815", envelope)).toBe(true);
    expect(verifyPinAgainstEnvelope("4816", envelope)).toBe(false);
    expect(verifyPinAgainstEnvelope("", envelope)).toBe(false);
  });

  it("two enrolments of the same PIN differ, so the digest is not a fingerprint", () => {
    expect(createPinEnvelope("4815")).not.toBe(createPinEnvelope("4815"));
  });

  it("rejects a tampered envelope instead of falling back to a weaker check", () => {
    const envelope = createPinEnvelope("4815");
    const [version, salt, , hash] = envelope.split("$");

    // Cost lowered by an attacker (or a corrupt write) must not be honoured.
    expect(verifyPinAgainstEnvelope("4815", `v1$${salt}$1$${hash}`)).toBe(false);
    expect(verifyPinAgainstEnvelope("4815", `v0$${salt}$10000$${hash}`)).toBe(false);
    expect(verifyPinAgainstEnvelope("4815", "not-an-envelope")).toBe(false);
    expect(verifyPinAgainstEnvelope("4815", `${version}$${salt}$10000$AAAA`)).toBe(false);
  });
});

describe("PIN policy", () => {
  it("requires 4 to 6 digits", () => {
    expect(isStrongEnoughPin("1234")).toBe(true);
    expect(isStrongEnoughPin("123456")).toBe(true);
    expect(isStrongEnoughPin("123")).toBe(false);
    expect(isStrongEnoughPin("1234567")).toBe(false);
    expect(isStrongEnoughPin("12a4")).toBe(false);
  });

  it("rejects the shapes that leak first in any breach", () => {
    expect(isCommonPin("1234")).toBe(true);
    expect(isCommonPin("0000")).toBe(true);
    expect(isCommonPin("123456")).toBe(true);
    expect(isCommonPin("4321")).toBe(true);
    expect(isCommonPin("4815")).toBe(false);
    expect(isCommonPin("9071")).toBe(false);
  });
});
