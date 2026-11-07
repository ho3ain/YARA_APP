import { BootstrapSkeleton } from "./BootstrapSkeleton";
import { AppNavigator } from "./AppNavigator";
import { SystemNavigationBarController } from "./SystemNavigationBarController";
import { useAppBootstrap } from "./bootstrap/useAppBootstrap";
import { useOfflineSync } from "./offline/useOfflineSync";
import { useProEntitlementSync } from "@/src/features/pro";

function ProEntitlementSyncBootstrap() {
  // The legacy Profile Pro card must never claim a product gap again: this
  // reads the real commerce entitlement once per session and clears on logout.
  useProEntitlementSync();
  return null;
}

function OfflineSyncBootstrap() {
  // Durable local-first reminders must reconcile on launch/reconnect even
  // before the user opens Today. useOfflineSync is single-flight, so the
  // Today instance's manual retry can safely coexist with this one.
  useOfflineSync();
  return null;
}

export function AppBootstrap() {
  const { isBootstrapping } = useAppBootstrap();

  if (isBootstrapping) {
    return (
      <>
        <SystemNavigationBarController />

        <BootstrapSkeleton />
      </>
    );
  }

  return (
    <>
      <SystemNavigationBarController />
      <OfflineSyncBootstrap />
      <ProEntitlementSyncBootstrap />
      <AppNavigator />
    </>
  );
}
