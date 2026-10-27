import { Spinner } from "@/src/components/ui/Spinner";
import { View } from "react-native";

import { useAppTheme } from "../theme/useAppTheme";
import { AppNavigator } from "./AppNavigator";
import { SystemNavigationBarController } from "./SystemNavigationBarController";
import { useAppBootstrap } from "./bootstrap/useAppBootstrap";
import { useOfflineSync } from "./offline/useOfflineSync";

function OfflineSyncBootstrap() {
  // Durable local-first reminders must reconcile on launch/reconnect even
  // before the user opens Today. useOfflineSync is single-flight, so the
  // Today instance's manual retry can safely coexist with this one.
  useOfflineSync();
  return null;
}

export function AppBootstrap() {
  const { isBootstrapping } = useAppBootstrap();
  const theme = useAppTheme();

  if (isBootstrapping) {
    return (
      <>
        <SystemNavigationBarController />

        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.background.primary,
          }}
        >
          <Spinner />
        </View>
      </>
    );
  }

  return (
    <>
      <SystemNavigationBarController />
      <OfflineSyncBootstrap />
      <AppNavigator />
    </>
  );
}
