/**
 * Settings API — the account-backed half of every settings screen.
 *
 * One module because the screens must not each invent their own fetch: the
 * quota numbers, the consent matrix and the lock state are the same objects the
 * server enforces, so the client reads them here and never keeps a private copy
 * that could disagree.
 *
 * `deviceToken`-style headers for the install principal are attached by
 * `withInstallHeaders` (guest export path): the principal id goes in
 * `X-Install-Principal` and the secret in `X-Install-Secret`, both from
 * SecureStore — they are what let a signed-out installation prove ownership of
 * its own exports without creating a throwaway account.
 */

import { apiClient } from "../client";
import { parseConsentResponse } from "./consentContract";
import type {
  NotificationSettings,
  ServerSettings,
} from "@/src/lib/settings/types";

export type ConsentPurpose = "essential" | "analytics" | "survey" | "health_data";

export type ConsentEntry = {
  purpose: ConsentPurpose;
  title: string;
  description: string;
  granted: boolean;
  user_controlled: boolean;
  policy_version: string | null;
  needs_reask: boolean;
  changed_at: string | null;
  document: { url: string; title: string } | null;
};

export type ExportStatus = {
  identity: "device" | "account";
  used: number;
  limit: number;
  remaining: number;
  allowed: boolean;
  reason: "ok" | "limit_reached" | "cooldown";
  retry_after: string | null;
  requires_registration: boolean;
};

export type DataManifest = {
  tables: { table: string; row_count: number; exportable: boolean; reason?: string | null }[];
  total_rows: number;
  columns: number;
};

export type AppLockState = {
  pin_enabled: boolean;
  pin_scheme: string;
  biometric_enabled: boolean;
  pin_set_at: string | null;
  consecutive_failures: number;
  locked_until: string | null;
  recovery_available: boolean;
  secret_missing?: boolean;
  attempts_left?: number | null;
};

export type ChallengeResult = {
  channel: "email";
  masked_to: string;
  expires_in: number;
  delivered: boolean;
  /** Which transport handled it: `logging` means the code was NOT really sent. */
  transport: string;
};

export type HealthConnectorState = {
  provider: "health_connect" | "apple_health";
  status:
    | "disconnected"
    | "needs_permission"
    | "connected"
    | "syncing"
    | "error"
    | "unavailable_on_build";
  reported: boolean;
  requested_types: string[];
  granted_types: string[];
  last_sync_at: string | null;
  observation_count: number;
  error_code: string | null;
};

export type SettingsSnapshot = Omit<ServerSettings, "updatedAt"> & {
  updated_at: number;
};

const PATCHABLE_KEYS = [
  "timezone",
  "clock_format",
  "weight_unit",
  "height_unit",
  "recorded_time_policy",
  "show_continuous_trends",
  "country_code",
  "preferred_language",
] as const;

type PatchableKey = (typeof PATCHABLE_KEYS)[number];

export const settingsApi = {
  /** GET /auth/settings */
  read: () => apiClient.get<SettingsSnapshot>("/auth/settings").then((r) => r.data),

  /**
   * PATCH /auth/settings — sparse on purpose. `if_updated_after` is the value
   * last read, so a second device's change surfaces as 409 instead of being
   * overwritten in silence.
   */
  patch: (patch: Partial<Pick<ServerSettings, PatchableKey>>, ifUpdatedAfter: number) =>
    apiClient
      .patch<SettingsSnapshot>("/auth/settings", {
        ...patch,
        if_updated_after: ifUpdatedAfter || undefined,
      })
      .then((r) => r.data),

  /** GET /notifications/preferences/me */
  notificationPreferences: () =>
    apiClient
      .get<{ preferences: Partial<NotificationSettings> }>("/notifications/preferences/me")
      .then((r) => r.data.preferences),

  /** PUT /notifications/preferences/me */
  updateNotificationPreferences: (patch: Partial<NotificationSettings>) =>
    apiClient
      .put<{ preferences: Partial<NotificationSettings> }>(
        "/notifications/preferences/me",
        patch,
      )
      .then((r) => r.data.preferences),

  /** GET /account/consents */
  consents: () => apiClient.get<unknown>("/account/consents").then((r) => parseConsentResponse(r.data)),

  /** PUT /account/consents */
  updateConsents: (
    changes: { purpose: ConsentPurpose; granted: boolean; policy_version: string }[],
    source: "settings" | "onboarding" = "settings",
  ) => apiClient.put<unknown>("/account/consents", { changes, source }).then((r) => parseConsentResponse(r.data)),

  /** GET /account/export/status */
  exportStatus: (headers?: Record<string, string>) =>
    apiClient.get<ExportStatus>("/account/export/status", { headers }).then((r) => r.data),

  /** POST /account/export/csv — the file is emailed; nothing is stored server-side. */
  requestExport: (email: string, headers?: Record<string, string>) =>
    apiClient
      .post<{
        export_id: string;
        status: string;
        masked_to: string;
        row_count: number;
        delivered: boolean;
        transport: string;
        status_after: ExportStatus;
      }>("/account/export/csv", { email }, { headers })
      .then((r) => r.data),

  /** GET /account/data/manifest */
  dataManifest: (headers?: Record<string, string>) =>
    apiClient.get<DataManifest>("/account/data/manifest", { headers }).then((r) => r.data),

  /** POST /account/data/erase/challenge */
  eraseChallenge: () =>
    apiClient.post<ChallengeResult>("/account/data/erase/challenge").then((r) => r.data),

  /** POST /account/data/erase/verify → single-use verifier */
  eraseVerify: (code: string) =>
    apiClient
      .post<{ verifier: string; expires_in: number }>("/account/data/erase/challenge/verify", { code })
      .then((r) => r.data),

  /** POST /account/data/erase */
  erase: (verifier: string, confirm_phrase: string) =>
    apiClient
      .post<{ deleted: Record<string, number>; audit_id: string }>("/account/data/erase", {
        verifier,
        confirm_phrase,
      })
      .then((r) => r.data),

  /** GET /account/app-lock */
  appLockState: () => apiClient.get<AppLockState>("/account/app-lock").then((r) => r.data),

  appLockEnable: () => apiClient.post<AppLockState>("/account/app-lock/enable").then((r) => r.data),

  appLockDisable: () => apiClient.post<AppLockState>("/account/app-lock/disable").then((r) => r.data),

  appLockBiometric: (enabled: boolean) =>
    apiClient
      .patch<AppLockState>("/account/app-lock/biometric", { enabled })
      .then((r) => r.data),

  /** A wrong guess, reported so the lockout follows the account and not the install. */
  appLockFailure: () => apiClient.post<AppLockState>("/account/app-lock/failure").then((r) => r.data),

  appLockVerified: () =>
    apiClient.post<AppLockState>("/account/app-lock/verified").then((r) => r.data),

  recoveryRequest: () =>
    apiClient.post<ChallengeResult>("/account/app-lock/recovery/request").then((r) => r.data),

  recoveryVerify: (code: string) =>
    apiClient
      .post<{ verifier: string; expires_in_sec: number }>(
        "/account/app-lock/recovery/verify",
        { code },
      )
      .then((r) => r.data),

  recoveryReset: (verifier: string) =>
    apiClient
      .post<{ reset: true; must_set_new_pin: true }>("/account/app-lock/recovery/reset", { verifier })
      .then((r) => r.data),

  /** GET /health/connector — the server only mirrors what this device reported. */
  healthConnectors: () =>
    apiClient
      .get<{ supported_data_types: string[]; connectors: HealthConnectorState[] }>("/health/connector")
      .then((r) => r.data),

  reportHealthConnector: (body: {
    provider: "health_connect" | "apple_health";
    status: HealthConnectorState["status"];
    requested_types?: string[];
    granted_types?: string[];
    device_timezone?: string;
    error_code?: string;
  }) => apiClient.patch("/health/connector", body).then((r) => r.data),

  disconnectHealthConnector: (provider: "health_connect" | "apple_health") =>
    apiClient
      .delete<{ provider: string; observations_removed: number }>(`/health/connector/${provider}`)
      .then((r) => r.data),
};
