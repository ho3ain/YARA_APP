/**
 * Support tab home = YARA Care & Services Hub.
 *
 * Kept as a thin wrapper so the mounted route (`Routes.Support.Home`) and the
 * Support stack are unchanged. All implementation lives in the service-hub
 * feature; the full help center remains at `Routes.Support.Center`.
 */
import React from "react";

import { ServiceHubScreen } from "@/src/features/service-hub/screens/ServiceHubScreen";

export function SupportScreen() {
  return <ServiceHubScreen />;
}
