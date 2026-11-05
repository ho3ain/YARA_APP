import * as NavigationBar from "expo-navigation-bar";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

/**
 * Keeps the Android system navigation buttons (back / home / recents)
 * VISIBLE on every screen — the product decision is that the OS navigation
 * is never hidden, so users always have the system way out. On focus regain
 * we re-assert visibility in case another surface changed it.
 */
export function SystemNavigationBarController() {
  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    let isMounted = true;

    async function showNavigationBar() {
      try {
        await NavigationBar.setVisibilityAsync("visible");
      } catch {
        // Some Android builds may ignore navigation bar visibility changes.
      }
    }

    showNavigationBar();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && isMounted) {
        showNavigationBar();
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  return null;
}
