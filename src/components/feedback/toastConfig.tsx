import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { Pressable, View, StyleSheet } from "react-native";
import type { BaseToastProps, ToastConfig } from "react-native-toast-message";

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
/**
 * Timing (§19/§56 — A-bucket): a toast lives exactly as long as its message
 * needs. Errors get the longest window; actions are possible but optional —
 * a toast with an action NEVER auto-hides faster than the reader can tap.
 */
export const TOAST_VISIBILITY_MS = {
  success: 2500,
  info: 3000,
  error: 4000,
  /** B1 — an undo window: long enough to read, decide, and tap (≈7s). */
  undo: 7000,
} as const;

export type ToastActionProps = {
  actionLabel?: string;
  onActionPress?: () => void;
};

function ThemedToast({
  iconName,
  text1,
  text2,
  props: actionProps,
  actionLabel: legacyActionLabel,
  onActionPress: legacyOnActionPress,
}: {
  iconName: "CircleCheck" | "CircleAlert" | "Info";
  text1?: string;
  text2?: string;
  /** Optional trailing action — passed via `Toast.show({ props })`. */
  props?: ToastActionProps;
  /** Backwards-compatible direct-render fallback; Toast.show uses `props`. */
  actionLabel?: string;
  onActionPress?: () => void;
} & BaseToastProps) {
  const actionLabel = actionProps?.actionLabel ?? legacyActionLabel;
  const onActionPress = actionProps?.onActionPress ?? legacyOnActionPress;
  const theme = useAppTheme();
  const styles = createStyles(theme);

  const isError = iconName === "CircleAlert";
  const isSuccess = iconName === "CircleCheck";

  const backgroundColor = isError
    ? theme.colors.status.error
    : isSuccess
      ? theme.colors.status.success
      : theme.colors.action.primary;

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor: "rgba(255, 255, 255, 0.15)",
        },
      ]}
    >
      <View style={styles.iconCircle}>
        <AppIcon name={iconName} size={theme.icons.md} color="#FFFFFF" strokeWidth={2.4} />
      </View>
      <View style={styles.textCol}>
        {text1 ? (
          <AppText
            variant="labelMd"
            weight="bold"
            color="inverse"
            numberOfLines={2}
            style={styles.textRight}
          >
            {text1}
          </AppText>
        ) : null}
        {text2 ? (
          <AppText
            variant="captionMd"
            color="inverse"
            numberOfLines={2}
            style={[styles.textRight, { opacity: 0.9 }]}
          >
            {text2}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onActionPress ? (
        <Pressable
          onPress={onActionPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <AppText variant="labelMd" weight="bold" color="inverse" style={styles.actionText}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The canonical presentation contract (§19):
 *  - position: TOP (below the header, never fighting the tab bar / keyboard);
 *  - visibilityTime: per severity (TOAST_VISIBILITY_MS);
 *  - action: optional — `Toast.show({ type, text1, props: { actionLabel, onActionPress } })`.
 * Callers keep using plain `Toast.show`; the YARA behavior is centralized here.
 */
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
      width: "92%",
      alignSelf: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 12,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      minHeight: 52,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 8,
      elevation: 6,
    },
    iconCircle: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.full,
      backgroundColor: "rgba(255, 255, 255, 0.2)",
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: {
      flex: 1,
      gap: theme.spacing.xxs,
      alignItems: "flex-end",
    },
    textRight: {
      textAlign: "right",
      width: "100%",
    },
    action: {
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing[8],
      backgroundColor: "rgba(255, 255, 255, 0.18)",
      borderRadius: theme.radius.md,
    },
    actionText: {
      textDecorationLine: "underline",
    },
    actionPressed: {
      opacity: 0.7,
    },
  });
