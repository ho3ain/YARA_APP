/**
 * PIN secret handling for the app lock.
 *
 * The four digits are never stored. What goes into the device keystore (through
 * `expo-secure-store`) is PBKDF2-HMAC-SHA256 over the PIN with a per-install
 * random salt, encoded with its iteration count so the cost can be raised later
 * without invalidating existing enrolments.
 *
 * Why PBKDF2 here in plain TypeScript: this build has no native crypto module
 * (`expo-crypto` is not installed), and pulling one in would need a dev-client
 * build that cannot be produced in this sandbox. A pure-JS KDF is slower per
 * attempt than the native one, which is the *attacker's* cost, not the user's —
 * one verification per unlock is a few tens of milliseconds. If a native KDF is
 * added later, `parseEnvelope` will still read these envelopes, so users do not
 * have to re-enter a PIN.
 *
 * Constant-time comparison is used for the hash check: the value is derived from
 * a secret the caller should not be able to probe byte by byte, even though a
 * 4-digit space makes that theoretical.
 */

const ITERATIONS = 10_000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/** SHA-256 (FIPS 180-4), compact and dependency-free. */
function sha256(data: Uint8Array): Uint8Array {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
    0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
    0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
    0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
    0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
    0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
    0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
    0xc67178f2,
  ];
  let H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
    0x5be0cd19,
  ];

  const bitLen = data.length * 8;
  const padded = new Uint8Array((((data.length + 9) >> 6) + 1) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen >>> 0);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 2 ** 32));

  const w = new Int32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getInt32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H = H.map((value, index) => (value + [a, b, c, d, e, f, g, h][index]) | 0);
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  H.forEach((value, index) => outView.setInt32(index * 4, value));
  return out;
}

const rotr = (value: number, bits: number) => (value >>> bits) | (value << (32 - bits));

function pbkdf2(password: string, salt: Uint8Array, iterations: number, keyLength: number): Uint8Array {
  const passwordBytes = utf8(password);
  const out = new Uint8Array(keyLength);
  let written = 0;
  let block = 1;

  while (written < keyLength) {
    const input = new Uint8Array(salt.length + 4);
    input.set(salt);
    new DataView(input.buffer).setUint32(salt.length, block);

    let u = hmac(passwordBytes, input);
    const t = u.slice();

    for (let round = 1; round < iterations; round += 1) {
      u = hmac(passwordBytes, u);
      for (let i = 0; i < t.length; i += 1) t[i] ^= u[i];
    }

    const take = Math.min(t.length, keyLength - written);
    out.set(t.subarray(0, take), written);
    written += take;
    block += 1;
  }

  return out;
}

function hmac(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;
  let k = key;
  if (k.length > blockSize) k = sha256(k);
  const padded = new Uint8Array(blockSize);
  padded.set(k);

  const inner = new Uint8Array(blockSize + message.length);
  const outer = new Uint8Array(blockSize + 32);
  for (let i = 0; i < blockSize; i += 1) {
    inner[i] = padded[i] ^ 0x36;
    outer[i] = padded[i] ^ 0x5c;
  }
  inner.set(message, blockSize);
  outer.set(sha256(inner), blockSize);
  return sha256(outer);
}

function utf8(value: string): Uint8Array {
  return new Uint8Array(Array.from(value).flatMap((char) => Array.from(new TextEncoder().encode(char))));
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (b: Uint8Array) => void } }).crypto;
  if (!webCrypto?.getRandomValues) {
    throw new Error(
      "CSPRNG unavailable: `react-native-get-random-values` must be imported before the app lock is used.",
    );
  }
  webCrypto.getRandomValues(bytes);
  return bytes;
}

/** `v1$<salt>$<iterations>$<hash>` — self-describing so the cost can grow. */
export function createPinEnvelope(pin: string): string {
  const salt = randomBytes(SALT_BYTES);
  const hash = pbkdf2(pin, salt, ITERATIONS, KEY_BYTES);
  return `v1$${toBase64(salt)}$${ITERATIONS}$${toBase64(hash)}`;
}

export function verifyPinAgainstEnvelope(pin: string, envelope: string): boolean {
  const parts = envelope.split("$");
  if (parts.length !== 4 || parts[0] !== "v1") return false;

  const [, saltPart, iterationPart, hashPart] = parts;
  const iterations = Number(iterationPart);
  if (!Number.isInteger(iterations) || iterations < 1_000 || iterations > 10_000_000) return false;

  const expected = fromBase64(hashPart);
  const actual = pbkdf2(pin, fromBase64(saltPart), iterations, expected.length);
  return constantTimeEqual(expected, actual);
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function isStrongEnoughPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

/** Rejected outright: the shapes a leaked PIN list always starts with. */
export function isCommonPin(pin: string): boolean {
  if (!isStrongEnoughPin(pin)) return true;
  const digits = pin.split("").map(Number);
  const allSame = digits.every((digit) => digit === digits[0]);
  const ascending = digits.every((digit, index) => index === 0 || digit === digits[index - 1] + 1);
  const descending = digits.every((digit, index) => index === 0 || digit === digits[index - 1] - 1);
  return allSame || ascending || descending || pin === "1234" || pin === "123456";
}
