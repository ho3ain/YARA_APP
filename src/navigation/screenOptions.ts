import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";

/**
 * The app's one native-stack motion and header contract.
 *
 * Screens own their visible headers through the canonical in-screen Header /
 * Screen compositions, so the native header is hidden everywhere. The push
 * remains a platform-native horizontal transition with the edge back gesture
 * enabled; it deliberately does not enable full-screen swipe-back, which
 * would compete with in-content horizontal gestures such as Today row
 * actions. Keeping these values in one place prevents individual stacks from
 * silently drifting back to inconsistent chrome or transition behaviour.
 */
export const nativeStackScreenOptions: NativeStackNavigationOptions = {
  headerShown: false,
  animation: "slide_from_right",
  animationMatchesGesture: true,
  animationTypeForReplace: "push",
  gestureEnabled: true,
  animationDuration: 280,
};
