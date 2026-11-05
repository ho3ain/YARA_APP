/**
 * useIsOffline — the app's single answer to "are we offline?".
 *
 * NetInfo's `isConnected` alone false-positives in exactly the setups this
 * app runs in: Expo Go (unreliable native events), LAN-only Wi-Fi and
 * hotspots, where the OS reports no connectivity while API requests are
 * actually flowing. Showing «شما آفلاین هستید» while data syncs destroys
 * trust in the banner, so the OS signal is treated as a *hint*: when it
 * claims "disconnected" we verify against the real backend before calling
 * ourselves offline. Any HTTP response — even a 404 — proves reachability;
 * only a network-level failure confirms offline. `null` (unknown) is never
 * offline, so the banner cannot flash on cold start.
 */

import { useEffect, useState } from "react";
import { useNetInfo } from "@react-native-community/netinfo";
import { env } from "@/src/config/env";

const PROBE_TIMEOUT_MS = 4_000;
const RECHECK_INTERVAL_MS = 20_000;

export async function probeApiReachable(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(`${env.apiBaseUrl}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function useIsOffline(): boolean {
  const { isConnected } = useNetInfo();
  // Only ever written from the async probe below; read only while NetInfo
  // claims "disconnected", so a stale value can never paint the banner
  // while the OS signal is healthy.
  const [probeFailed, setProbeFailed] = useState(false);

  useEffect(() => {
    if (isConnected !== false) return;
    let cancelled = false;
    const verify = async () => {
      const reachable = await probeApiReachable();
      if (!cancelled) setProbeFailed(!reachable);
    };
    void verify();
    const id = setInterval(verify, RECHECK_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [isConnected]);

  return isConnected === false && probeFailed;
}
