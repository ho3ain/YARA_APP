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
      {actionLabel && onActionPress ? (
        <Pressable
          onPress={onActionPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <AppText variant="labelMd" color="info">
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
    action: {
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing[8],
    },
    actionPressed: {
      opacity: 0.7,
    },
  });
