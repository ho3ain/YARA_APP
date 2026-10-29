import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import type { ProfileCompletionState } from "../utils/profileCompletion";

/** The exact heading the product asked for — one string, one place. */
export const COMPLETION_HEADING = "هنوز حساب خود را تکمیل نکرده‌اید";

type Props = {
  /** Only `incomplete` renders anything; the caller decides when to mount. */
  completion: ProfileCompletionState;
  onPress: () => void;
};

/** An actionable prompt for missing required identity names only. */
export function ProfileCompletionCallout({ completion, onPress }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  if (completion.status !== "incomplete") return null;

  const remaining = completion.missing.join(" و ");
  const supporting = "برای تکمیل حساب، اطلاعات نام خود را وارد کنید.";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${COMPLETION_HEADING}. ${supporting} باقیمانده: ${remaining}`}
      testID="profile-completion-callout"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <View style={styles.iconDisc}>
          <AppIcon
            name="Sparkles"
            size={theme.icons.md}
            color={theme.colors.accent.onSurface}
          />
        </View>

        <View style={styles.texts}>
          <AppText
            variant="bodyMd"
            weight="medium"
            align="right"
            style={{ color: theme.colors.accent.onSurface }}
          >
            {COMPLETION_HEADING}
          </AppText>

          <AppText
            variant="captionMd"
            align="right"
            style={{ color: theme.colors.accent.onSurfaceMuted }}
          >
            {supporting}
          </AppText>

          {/* What is actually missing, named. No percentage is printed here:
              the score belongs to the server, and a number is not a next step. */}
          <AppText
            variant="labelSm"
            align="right"
            style={{ color: theme.colors.accent.onSurface }}
            testID="profile-completion-remaining"
          >
            {`باقی‌مانده: ${remaining}`}
          </AppText>
        </View>

        <AppIcon
          name="ChevronLeft"
          size={theme.icons.md}
          color={theme.colors.accent.onSurface}
        />
      </View>
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.accent.surface,
      // The lime/page pair is 1.09:1 in light: the edge is what separates the
      // block from the mist, not a shadow (the brief asks for none).
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.accent.surfaceBorder,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
    row: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.md,
    },
    iconDisc: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.accent.soft,
    },
    texts: {
      flex: 1,
      minWidth: 0,
      gap: theme.spacing.xxs,
    },
  });
}
