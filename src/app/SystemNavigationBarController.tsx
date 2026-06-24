import * as NavigationBar from "expo-navigation-bar";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

export function SystemNavigationBarController() {
  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    let isMounted = true;

    async function hideNavigationBar() {
      try {
        await NavigationBar.setVisibilityAsync("hidden");
      } catch {
        // Some Android builds may ignore navigation bar visibility changes.
      }
    }

    hideNavigationBar();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && isMounted) {
        hideNavigationBar();
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  return null;
}
