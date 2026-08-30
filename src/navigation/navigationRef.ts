import { createNavigationContainerRef } from "@react-navigation/native";

import type { GlobalRouteParamList } from "./types";

/**
 * Global navigation container ref.
 *
 * Typed with `GlobalRouteParamList` — the flattened contract of every route
 * name in the app (see src/navigation/types.ts). At runtime, `navigate()`
 * actions bubble through the navigator tree, so this ref can target any
 * existing route (e.g. `Tabs.Treatment` from the Today tree, or
 * `Root.CareNetwork` from a nested stack) and the owning navigator resolves it.
 */
export const navigationRef = createNavigationContainerRef<GlobalRouteParamList>();
