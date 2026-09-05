/**
 * The contract a native health source has to satisfy before this app syncs.
 *
 * Health Connect (Android) and HealthKit (iOS) are native SDKs; this build
 * compiles neither, so nothing here pretends to read them. What lives here is
 * the seam: `registerHealthAdapter` is what the native module will call once it
 * exists, and every consumer (the Settings screen, the report it sends) reads
 * availability through `resolveHealthAdapter` instead of inventing a status.
 *
 * The rule this encodes is the one the product promises: an absent SDK is a
 * state to report, never a permission dialog to fake.
 */

export type HealthProviderId = "health_connect" | "apple_health";

export type HealthUnavailableReason =
  | "SDK_NOT_INSTALLED"
  | "PERMISSION_DENIED"
  | "USER_REVOKED"
  | "BUILD_TOO_OLD"
  | "SYNC_FAILED";

export type HealthAvailability =
  | {
      available: true;
      /** Types the OS actually granted, never the ones the app asked for. */
      grantedTypes: string[];
      requestedTypes: string[];
      deviceTimezone: string | null;
    }
  | {
      available: false;
      reason: HealthUnavailableReason;
      requestedTypes: string[];
    };

export interface HealthSourceAdapter {
  readonly provider: HealthProviderId;
  readAvailability(): Promise<HealthAvailability>;
}

const adapters = new Map<HealthProviderId, HealthSourceAdapter>();

/** Called by the native bridge; the app has no other way to learn this. */
export function registerHealthAdapter(adapter: HealthSourceAdapter): void {
  adapters.set(adapter.provider, adapter);
}

export function unregisterHealthAdapter(provider: HealthProviderId): void {
  adapters.delete(provider);
}

export function resolveHealthAdapter(
  provider: HealthProviderId,
): HealthSourceAdapter | null {
  return adapters.get(provider) ?? null;
}

export const SUPPORTED_HEALTH_TYPES = [
  "weight",
  "height",
  "steps",
  "heart_rate",
  "blood_glucose",
  "sleep",
] as const;

/**
 * The body `PATCH /health/connector` receives.
 *
 * Two sources are possible and they are not interchangeable: an adapter says
 * what the OS granted, and without one the app reports the truth about itself —
 * that this build cannot sync. The status string is the server's enum
 * (`unavailable_on_build`), which is why the client never sends "connected" as a
 * placeholder to see if anything happens to work.
 */
export async function buildConnectorReport(provider: HealthProviderId): Promise<{
  provider: HealthProviderId;
  status: "connected" | "unavailable_on_build";
  error_code?: HealthUnavailableReason;
  requested_types: string[];
  granted_types: string[];
  device_timezone?: string;
}> {
  const adapter = resolveHealthAdapter(provider);

  if (!adapter) {
    return {
      provider,
      status: "unavailable_on_build",
      error_code: "SDK_NOT_INSTALLED",
      requested_types: [...SUPPORTED_HEALTH_TYPES],
      granted_types: [],
    };
  }

  const availability = await adapter.readAvailability();
  if (!availability.available) {
    return {
      provider,
      status: "unavailable_on_build",
      error_code: availability.reason,
      requested_types: availability.requestedTypes,
      granted_types: [],
    };
  }

  return {
    provider,
    status: "connected",
    requested_types: availability.requestedTypes,
    granted_types: availability.grantedTypes,
    ...(availability.deviceTimezone
      ? { device_timezone: availability.deviceTimezone }
      : null),
  };
}
