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
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const destructive = tone === "destructive";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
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
