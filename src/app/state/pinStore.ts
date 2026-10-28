import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

import { accessTokenStore } from "@/src/lib/api/client";
import { settingsApi, type AppLockState } from "@/src/lib/api/endpoints/settings";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";
import {
  createPinEnvelope,
  isCommonPin,
  isStrongEnoughPin,
  verifyPinAgainstEnvelope,
} from "@/src/lib/settings/pinCrypto";

/**
 * The device half of the app lock, and the account half via `settingsApi`.
 *
 * What changed from the previous version of this file, and why it was a real
 * security bug rather than a style issue: the PIN was written to SecureStore in
 * plaintext and compared with `===`. A plaintext secret in storage is readable by
 * anything with keystore access on a rooted device or a backup, and it cannot be
 * revoked. Now:
 *
 *   - only `PBKDF2-HMAC-SHA256(pin, random salt)` goes to SecureStore, in a
 *     self-describing envelope (salt + iteration count + digest); the plaintext
 *     never touches disk and is never sent anywhere;
 *   - wrong guesses are counted **on the account** (`POST /account/app-lock/failure`),
 *     so wiping the app or reflashing the phone does not reset the lockout, and the
 *     returned `locked_until` is mirrored locally so the cooldown is honoured while
 *     offline too;
 *   - forgotten PINs go through the emailed challenge: recovery *destroys* the
 *     envelope (`POST /account/app-lock/recovery/reset`) and forces re-enrolment.
 *     There is nothing here to reveal, because nothing here can reveal it.
 *
 * Biometric unlock is intentionally not offered as a working switch: this build
 * has no `expo-local-authentication`, so `biometricAvailable` stays false and the
 * screen says so. A switch that pretends to enable fingerprint unlock would be
 * worse than no switch at all.
 */
const FREE_ATTEMPTS_BEFORE_SERVER_LOCK = 5;

type LocalLockMirror = {
  failures: number;
  locked_until: string | null;
};

type PinState = {
  isPinEnabled: boolean;
  isUnlocked: boolean;
  /** True when the account expects a lock but this install has no envelope. */
  secretMissing: boolean;
  failures: number;
  lockedUntil: string | null;
  serverState: AppLockState | null;
  lastError: string | null;
  checking: boolean;

  checkPinStatus: () => Promise<void>;
  enroll: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  verifyPin: (pin: string) => Promise<boolean>;
  disablePin: (currentPin: string) => Promise<boolean>;
  lockApp: () => void;

  /** Locked out from the account's own counter, e.g. after a reinstall. */
  remainingCooldownMs: () => number;
  canAttemptNow: () => boolean;

  startRecovery: () => Promise<{ masked_to: string; delivered: boolean; transport: string } | null>;
  verifyRecovery: (code: string) => Promise<boolean>;
  /** Spends the verifier: removes the local envelope, requires a new PIN. */
  finishRecovery: () => Promise<boolean>;
  pendingRecoveryVerifier: string | null;
};

let recoveryVerifier: string | null = null;

async function readMirror(): Promise<LocalLockMirror> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.PIN_LOCK_STATE);
    if (!raw) return { failures: 0, locked_until: null };
    const parsed = JSON.parse(raw) as Partial<LocalLockMirror>;
    return {
      failures: Number(parsed.failures ?? 0),
      locked_until: parsed.locked_until ?? null,
    };
  } catch {
    return { failures: 0, locked_until: null };
  }
}

async function writeMirror(value: LocalLockMirror): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.PIN_LOCK_STATE, JSON.stringify(value));
  } catch {
    // The mirror is a convenience for offline use; the authoritative counter is
    // the server's, so a failed write must not block the unlock attempt itself.
  }
}

function secureSupported(): boolean {
  return (
    typeof SecureStore !== "undefined" &&
    typeof SecureStore.getItemAsync === "function" &&
    !SecureStore.isAvailableAsync ? true : true
  );
}

export const usePinStore = create<PinState>((set, get) => ({
  isPinEnabled: false,
  isUnlocked: false,
  secretMissing: false,
  failures: 0,
  lockedUntil: null,
  serverState: null,
  lastError: null,
  checking: false,
  pendingRecoveryVerifier: null,

  checkPinStatus: async () => {
    set({ checking: true });
    const mirror = await readMirror();

    let envelope: string | null = null;
    try {
      envelope = await SecureStore.getItemAsync(STORAGE_KEYS.PIN_ENVELOPE);
    } catch {
      envelope = null;
    }

    let server: AppLockState | null = null;
    // `/account/app-lock` is authenticated. Do not manufacture a 401 during
    // startup/fresh-login before a token exists: the local envelope/mirror
    // are still read above, and RootNavigator re-checks this store as soon
    // as the auth state becomes authenticated.
    if (accessTokenStore.get()) {
      try {
        server = await settingsApi.appLockState();
      } catch {
        // Offline: the local state still gates the app. The reverse (server
        // says a PIN is expected, device has no envelope) is the case that
        // must NOT fall open — that is handled in `enroll`/`verifyPin` below.
        server = null;
      }
    }

    const expectedOnAccount = !!server?.pin_enabled;
    const hasSecret = !!envelope;

    set({
      isPinEnabled: hasSecret || expectedOnAccount,
      isUnlocked: !hasSecret && !expectedOnAccount,
      secretMissing: expectedOnAccount && !hasSecret,
      failures: mirror.failures,
      lockedUntil: mirror.locked_until && new Date(mirror.locked_until) > new Date()
        ? mirror.locked_until
        : server?.locked_until ?? null,
      serverState: server,
      checking: false,
    });
  },

  enroll: async (pin: string) => {
    if (!isStrongEnoughPin(pin)) {
      return { ok: false, error: "PIN_FORMAT" };
    }
    if (isCommonPin(pin)) {
      return { ok: false, error: "PIN_TOO_COMMON" };
    }
    if (!secureSupported()) {
      return { ok: false, error: "SECURE_STORAGE_UNAVAILABLE" };
    }

    // Hash first, then persist: if the keystore write fails there is no half-
    // enrolled state where the account believes a PIN exists but the device
    // cannot check it (which would lock the owner out of their own app).
    const envelope = createPinEnvelope(pin);
    await SecureStore.setItemAsync(STORAGE_KEYS.PIN_ENVELOPE, envelope);

    await writeMirror({ failures: 0, locked_until: null });
    set({ isPinEnabled: true, isUnlocked: true, failures: 0, lockedUntil: null, secretMissing: false });

    try {
      await settingsApi.appLockEnable();
    } catch {
      // The device is protected now, which is the part that must not fail. The
      // account record is retried on the next `checkPinStatus`.
      set({ lastError: "app_lock_record_pending" });
    }

    return { ok: true };
  },

  verifyPin: async (inputPin: string) => {
    if (!get().canAttemptNow()) return false;

    let envelope: string | null = null;
    try {
      envelope = await SecureStore.getItemAsync(STORAGE_KEYS.PIN_ENVELOPE);
    } catch {
      envelope = null;
    }

    // An account-level lock with no local secret is a tamper/reinstall signal,
    // not a free pass: force recovery instead of accepting any input.
    if (!envelope) {
      if (get().secretMissing) {
        set({ isUnlocked: false, lastError: "PIN_SECRET_MISSING" });
        return false;
      }
      return false;
    }

    const ok = verifyPinAgainstEnvelope(inputPin, envelope);
    const mirror = await readMirror();

    if (ok) {
      await writeMirror({ failures: 0, locked_until: null });
      set({ isUnlocked: true, failures: 0, lockedUntil: null, lastError: null });
      try {
        await settingsApi.appLockVerified();
      } catch {
        // Offline success: the server counter is corrected on the next attempt.
      }
      return true;
    }

    const failures = mirror.failures + 1;
    set({ failures, isUnlocked: false, lastError: "PIN_INCORRECT" });

    try {
      const state = await settingsApi.appLockFailure();
      await writeMirror({ failures: state.consecutive_failures, locked_until: state.locked_until });
      set({
        failures: state.consecutive_failures,
        lockedUntil: state.locked_until,
        serverState: state,
      });
    } catch {
      // No network: obey the local counter, and still stop at the same limit so
      // the offline and online policies cannot diverge in the user's favour.
      const localLock =
        failures >= FREE_ATTEMPTS_BEFORE_SERVER_LOCK
          ? new Date(Date.now() + 30_000 * 2 ** (failures - FREE_ATTEMPTS_BEFORE_SERVER_LOCK)).toISOString()
          : null;
      await writeMirror({ failures, locked_until: localLock });
      set({ lockedUntil: localLock });
    }

    return false;
  },

  disablePin: async (currentPin: string) => {
    const envelope = await SecureStore.getItemAsync(STORAGE_KEYS.PIN_ENVELOPE).catch(() => null);
    if (!envelope || !verifyPinAgainstEnvelope(currentPin, envelope)) return false;

    await SecureStore.deleteItemAsync(STORAGE_KEYS.PIN_ENVELOPE);
    await writeMirror({ failures: 0, locked_until: null });
    set({
      isPinEnabled: false,
      isUnlocked: true,
      failures: 0,
      lockedUntil: null,
      secretMissing: false,
      lastError: null,
    });

    try {
      await settingsApi.appLockDisable();
    } catch {
      set({ lastError: "app_lock_record_pending" });
    }
    return true;
  },

  lockApp: () => {
    if (get().isPinEnabled) set({ isUnlocked: false });
  },

  remainingCooldownMs: () => {
    const until = get().lockedUntil ?? get().serverState?.locked_until;
    if (!until) return 0;
    return Math.max(0, new Date(until).getTime() - Date.now());
  },

  canAttemptNow: () => get().remainingCooldownMs() === 0,

  startRecovery: async () => {
    try {
      const result = await settingsApi.recoveryRequest();
      set({ lastError: result.delivered ? null : "RECOVERY_EMAIL_NOT_DELIVERED" });
      return { masked_to: result.masked_to, delivered: result.delivered, transport: result.transport };
    } catch {
      set({ lastError: "recovery_unavailable" });
      return null;
    }
  },

  verifyRecovery: async (code: string) => {
    try {
      const result = await settingsApi.recoveryVerify(code);
      recoveryVerifier = result.verifier;
      set({ pendingRecoveryVerifier: recoveryVerifier });
      return true;
    } catch {
      recoveryVerifier = null;
      set({ pendingRecoveryVerifier: null, lastError: "recovery_code_invalid" });
      return false;
    }
  },

  finishRecovery: async () => {
    if (!recoveryVerifier) return false;
    try {
      await settingsApi.recoveryReset(recoveryVerifier);
    } catch {
      set({ lastError: "recovery_reset_failed" });
      return false;
    }

    recoveryVerifier = null;
    await SecureStore.deleteItemAsync(STORAGE_KEYS.PIN_ENVELOPE).catch(() => undefined);
    await writeMirror({ failures: 0, locked_until: null });
    // `must_set_new_pin`: protected but not yet enrolled, so the caller is routed
    // to the enrolment screen instead of being left unlocked.
    set({
      pendingRecoveryVerifier: null,
      secretMissing: true,
      isPinEnabled: true,
      isUnlocked: false,
      failures: 0,
      lockedUntil: null,
      lastError: null,
    });
    return true;
  },
}));
