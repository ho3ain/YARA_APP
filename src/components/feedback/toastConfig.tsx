import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { View, StyleSheet } from "react-native";
import type { ToastConfig } from "react-native-toast-message";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";

/**
 * Themed toast configuration — the canonical transient-feedback presentation
 * (Phase 2 feedback taxonomy).
 *
 * `Toast.show({ type: "success" | "error" | "info", text1, text2? })` renders
 * with design tokens in both appearances instead of the library's default
 * iOS/Android chrome. Severity → presentation mapping lives in
 * `docs/ui-audit/PHASE-2-DESIGN-SYSTEM.md` (§ Feedback Taxonomy).
 */
function ThemedToast({
  iconName,
  text1,
  text2,
}: {
  iconName: "CircleCheck" | "CircleAlert" | "Info";
  text1?: string;
  text2?: string;
}) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  const accent =
    iconName === "CircleCheck"
      ? theme.colors.status.success
      : iconName === "CircleAlert"
        ? theme.colors.status.error
        : theme.colors.status.info;

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background.surface,
          borderColor: theme.colors.border.primary,
        },
      ]}
    >
      <AppIcon name={iconName} size={theme.icons.md} color={accent} />
      <View style={styles.textCol}>
        {text1 ? (
          <AppText variant="labelMd" color="primary" numberOfLines={2}>
            {text1}
          </AppText>
        ) : null}
        {text2 ? (
          <AppText variant="captionMd" color="secondary" numberOfLines={2}>
            {text2}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export const toastConfig: ToastConfig = {
  success: (props) => <ThemedToast iconName="CircleCheck" {...props} />,
  error: (props) => <ThemedToast iconName="CircleAlert" {...props} />,
  info: (props) => <ThemedToast iconName="Info" {...props} />,
};

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      width: "90%",
      alignSelf: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 10,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      minHeight: 44,
    },
    textCol: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
  });
