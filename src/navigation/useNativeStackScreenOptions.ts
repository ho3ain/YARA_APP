import { useAppTheme } from "@/src/theme/useAppTheme";
import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { nativeStackScreenOptions } from "./screenOptions";

/** Native transitions retain edge gestures; reduced motion disables movement. */
export function useNativeStackScreenOptions(): NativeStackNavigationOptions {
  const theme = useAppTheme();
  const reduced = (theme.motion.normal as number) === 0;
  return { ...nativeStackScreenOptions, animation: reduced ? "none" : "slide_from_right", animationDuration: reduced ? 0 : theme.motion.duration.emphasized };
}

