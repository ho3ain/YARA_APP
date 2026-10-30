import React, { useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { ProfileCompletionState } from "../utils/profileCompletion";

export const COMPLETION_HEADING = "هنوز حساب خود را تکمیل نکرده‌اید";

type Props = { completion: ProfileCompletionState; onPress: () => void };

/** A single, attached action: visible only when required names are missing. */
export function ProfileCompletionCallout({ completion, onPress }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  if (completion.status !== "incomplete") return null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${COMPLETION_HEADING}، تکمیل اطلاعات. باقی‌مانده: ${completion.missing.join(" و ")}`}
      testID="profile-completion-callout"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <AppText variant="labelMd" align="right" style={{ color: theme.colors.accent.onSurface }}>
        {COMPLETION_HEADING}
      </AppText>
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      borderBottomLeftRadius: theme.radius.xl,
      borderBottomRightRadius: theme.radius.xl,
      backgroundColor: theme.colors.accent.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.accent.surfaceBorder,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
