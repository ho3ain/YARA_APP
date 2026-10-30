import React, { useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { ProfileCompletionState } from "../utils/profileCompletion";

export const COMPLETION_HEADING = "تکمیل اطلاعات حساب";
type Props = { completion: ProfileCompletionState; onPress: () => void };

/** Small contextual action, never shown while completion is unknown or done. */
export function ProfileCompletionCallout({ completion, onPress }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  if (completion.status !== "incomplete") return null;
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${COMPLETION_HEADING}؛ باقی‌مانده: ${completion.missing.join(" و ")}`}
      testID="profile-completion-callout"
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <AppText variant="labelSm" align="center" style={{ color: theme.colors.action.primary }}>
        {COMPLETION_HEADING}
      </AppText>
    </Pressable>
  );
}
function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    action: { alignSelf: "center", minHeight: theme.accessibility.touchTarget, justifyContent: "center", paddingHorizontal: theme.spacing.md },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
