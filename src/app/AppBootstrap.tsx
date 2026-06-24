import { ActivityIndicator, View } from "react-native";

import { useAppTheme } from "../theme/useAppTheme";
import { AppNavigator } from "./AppNavigator";
import { SystemNavigationBarController } from "./SystemNavigationBarController";
import { useAppBootstrap } from "./bootstrap/useAppBootstrap";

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
          <ActivityIndicator color={theme.colors.action.primary} />
        </View>
      </>
    );
  }

  return (
    <>
      <SystemNavigationBarController />
      <AppNavigator />
    </>
  );
}
