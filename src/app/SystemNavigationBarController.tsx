import * as NavigationBar from "expo-navigation-bar";
import { useEffect } from "react";
import { Appearance, AppState, Platform } from "react-native";

/**
 * Keeps the Android system navigation buttons (back / home / recents)
 * VISIBLE and properly contrast-styled on every screen.
 * On light backgrounds, button style is set to "dark" so buttons render in grey/dark ink.
 */
export function SystemNavigationBarController() {
  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    let isMounted = true;

    async function configureNavigationBar() {
      try {
        const isDark = Appearance.getColorScheme() === "dark";
        await NavigationBar.setVisibilityAsync("visible");
        await NavigationBar.setButtonStyleAsync(isDark ? "light" : "dark");
        await NavigationBar.setBackgroundColorAsync(isDark ? "#121212" : "#F6F5F0");
      } catch {
        // Some Android builds may ignore navigation bar visibility/color changes.
      }
    }

    configureNavigationBar();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && isMounted) {
        configureNavigationBar();
      }
    });

    const appearanceSubscription = Appearance.addChangeListener(() => {
      if (isMounted) {
        configureNavigationBar();
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
      appearanceSubscription.remove();
    };
  }, []);

  return null;
}
