import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";

/**
 * Hide the bottom tab bar for the duration of a dedicated Progress flow.
 *
 * Same mechanism the treatment detail screen already uses — `tabBarStyle:
 * {display:"none"}` on the parent tab navigator, restored on unmount — so the
 * flows match the app's existing architecture instead of inventing a second way
 * to do this. `height: 0` is kept alongside `display` because Android renders a
 * blank strip otherwise.
 */
export function useHideTabBar(): void {
  const navigation = useNavigation();

  useEffect(() => {
    const parent = navigation.getParent();
    if (!parent) return;

    parent.setOptions({ tabBarStyle: { display: "none", height: 0 } });

    return () => {
      parent.setOptions({ tabBarStyle: undefined });
    };
  }, [navigation]);
}
