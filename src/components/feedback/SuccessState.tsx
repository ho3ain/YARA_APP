import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";

type Props = {
  title: string;
  message?: string;
  /** Optional trailing action label, e.g. «مشاهده». */
  actionLabel?: string;
  onActionPress?: () => void;
};

/**
 * Success state (P1-9 §13) — the positive counterpart of `ErrorState`, for
 * moment-level confirmations that outlive a toast (form completion, request
 * submitted). Reserved and quiet by design: no celebration animation, no
 * confetti — success must never be louder than the content around it.
 * Transient "saved" feedback still belongs to the themed toast.
 */
export function SuccessState({ title, message, actionLabel, onActionPress }: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  return (
    // P5-32 — completion must be a semantic announcement, not only a visual
    // state (§5.7): TalkBack hears the title the moment it appears. The
    // haptic/visual celebration never replaces this text.
    <View style={styles.container} accessibilityLiveRegion="polite">
      {/* §18/A — the confirmation glyph settles with one restrained pop; the
          meaning still lives in the live-region text, never the animation. */}
      <AnimatedView enter="pop" duration="normal">
        <View style={styles.iconBox}>
          <AppIcon
            name="CircleCheck"
            size={theme.icons.xl}
            color={theme.colors.status.success}
          />
        </View>
      </AnimatedView>
      <AppText variant="headingMd" align="center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="bodyMd" color="secondary" align="center" style={styles.message}>
          {message}
        </AppText>
      ) : null}
      {actionLabel && onActionPress ? (
        <AppText
          variant="labelLg"
          color="success"
          onPress={onActionPress}
          accessibilityRole="button"
          style={styles.action}
        >
          {actionLabel}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      paddingVertical: theme.spacing["5xl"],
      paddingHorizontal: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    iconBox: {
      width: 80,
      height: 80,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.status.successSoft,
    },
    message: {
      maxWidth: 320,
    },
    action: {
      marginTop: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
    },
  });
