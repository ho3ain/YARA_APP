import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  icon: IconName;
  title: string;
  /** One line of context, so a row never asks the user to guess what is inside. */
  subtitle?: string | null;
  onPress: () => void;
  /** `ChevronLeft` points forward in RTL; a destructive row hides it. */
  tone?: "action" | "destructive";
  /** Compact, subtitle-free profile hub variant; details screens retain their rows. */
  compact?: boolean;
  /** Mirror the compact row for hubs that put the destination icon on the right. */
  compactIconOnRight?: boolean;
  /** Optional non-visual context for state that is shown on the destination screen. */
  accessibilityHint?: string;
};

/**
 * The hub's and the account page's one row shape: icon, words, disclosure.
 *
 * A whole-row `Pressable` (not a text with an `onPress` bolted onto it) so the
 * hit area is the row, the screen reader gets one button, and pressing the
 * padding does nothing unexpected.
 */
export function ProfileEntryRow({
  icon,
  title,
  subtitle,
  onPress,
  tone = "action",
  compact = false,
  compactIconOnRight = false,
  accessibilityHint,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const destructive = tone === "destructive";

  if (compact) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={accessibilityHint}
        style={({ pressed }) => [
          styles.compactRow,
          compactIconOnRight && styles.fixedDirection,
          pressed && styles.pressed,
        ]}
      >
        <AppIcon
          name={compactIconOnRight ? icon : "ChevronRight"}
          size={compactIconOnRight ? theme.icons.md : theme.icons.sm}
          color={compactIconOnRight ? theme.colors.action.primary : theme.colors.text.tertiary}
        />
        <AppText variant="bodySm" align={compactIconOnRight ? "left" : "right"} style={styles.compactText}>
          {title}
        </AppText>
        <AppIcon
          name={compactIconOnRight ? "ChevronLeft" : icon}
          size={compactIconOnRight ? theme.icons.sm : theme.icons.md}
          color={compactIconOnRight ? theme.colors.text.tertiary : theme.colors.action.primary}
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.iconChip,
          destructive && { backgroundColor: theme.colors.status.errorSoft },
        ]}
      >
        <AppIcon
          name={icon}
          size={theme.icons.sm}
          color={
            destructive
              ? theme.colors.status.error
              : theme.colors.action.primary
          }
        />
      </View>

      <View style={styles.texts}>
        {/* `align` is stated, not left to `auto`: the row is mirrored by hand and
            the label's box is wider than its text in a stretched column. */}
        <AppText
          variant="bodyMd"
          color={destructive ? "error" : "primary"}
          align="right"
          numberOfLines={1}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="captionMd" color="tertiary" align="right" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {destructive ? null : (
        <AppIcon
          name="ChevronLeft"
          size={theme.icons.sm}
          color={theme.colors.text.tertiary}
        />
      )}
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    compactRow: { flexDirection: "row-reverse", alignItems: "center", minHeight: theme.accessibility.touchTarget, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm, gap: theme.spacing.md },
    // The app uses manually mirrored rows; lock physical edges for this variant
    // even when the device itself is configured for an RTL locale.
    fixedDirection: { direction: "ltr" },
    compactText: { flex: 1 },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    iconChip: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
    texts: { flex: 1, gap: theme.spacing.xxs },
  });
}
