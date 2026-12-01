import { NavigationBar } from "expo-navigation-bar";
import React, { useEffect, useState } from "react";
import { Appearance, AppState, Platform } from "react-native";

/**
 * Keeps the Android system navigation buttons (back / home / recents)
 * VISIBLE and properly contrast-styled on every screen.
 * On light backgrounds, button style is set to "light" (dark content on light background).
 */
export function SystemNavigationBarController() {
  const [colorScheme, setColorScheme] = useState(Appearance.getColorScheme());

  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    let isMounted = true;

    function configureNavigationBar() {
      try {
        const isDark = Appearance.getColorScheme() === "dark";
        setColorScheme(Appearance.getColorScheme());
        if (typeof NavigationBar.setHidden === "function") {
          NavigationBar.setHidden(false);
        }
        if (typeof NavigationBar.setStyle === "function") {
          NavigationBar.setStyle(isDark ? "dark" : "light");
        }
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

  if (Platform.OS !== "android") {
    return null;
  }

  const isDark = colorScheme === "dark";

  return <NavigationBar style={isDark ? "dark" : "light"} hidden={false} />;
}
