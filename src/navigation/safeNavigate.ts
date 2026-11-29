import { navigationRef } from "./navigationRef";
import type { GlobalRouteParamList } from "./types";

/**
 * Cooldown period in milliseconds to debounce duplicate navigation actions.
 * 450ms is tuned to exceed typical double-tap intervals while feeling instant.
 */
const NAVIGATION_DEBOUNCE_MS = 450;

let lastNavTime = 0;
let lastTargetKey = "";

/**
 * Performs a debounced, race-condition safe navigation using the global navigationRef.
 * Prevents double-pushes, rapid multi-tap screen stacking, and unmounted route crashes.
 */
export function safeNavigate<RouteName extends keyof GlobalRouteParamList>(
  name: RouteName,
  params?: GlobalRouteParamList[RouteName],
): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }

  const now = Date.now();
  const targetKey = `${String(name)}_${JSON.stringify(params ?? {})}`;

  // If navigating to the same destination within the debounce window, suppress duplicate push
  if (now - lastNavTime < NAVIGATION_DEBOUNCE_MS && lastTargetKey === targetKey) {
    return false;
  }

  lastNavTime = now;
  lastTargetKey = targetKey;

  try {
    (navigationRef.navigate as any)(name, params);
    return true;
  } catch {
    return false;
  }
}

/** Resets the navigation lock immediately (useful in tests). */
export function resetNavigationLock(): void {
  lastNavTime = 0;
  lastTargetKey = "";
}
