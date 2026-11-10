import { Platform, type ViewStyle } from "react-native";
import type { AppTheme } from "./types";
/** Token-derived soft elevation on web as well as native; no heavy hairline substitute. */
export function softSurfaceShadow(theme: AppTheme): ViewStyle {
  return Platform.OS === "web"
    ? {
        boxShadow: `0 ${theme.spacing.xs}px ${theme.spacing.lg}px color-mix(in srgb, ${theme.colors.action.primary} 8%, transparent)`,
      }
    : (theme.shadows.sm ?? {});
}
