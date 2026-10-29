import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  onPress: () => void;
  /** Announced by screen readers — the visible label is decorative for them. */
  accessibilityLabel: string;
  /** Short visible label next to the plus («افزودن»). */
  label: string;
  testID?: string;
};

/**
 * FloatingAddButton — the app's floating "add" action (Treatment, Today).
 *
 * A solid brand capsule rather than an outlined circle: on a page of quiet
 * white surfaces a filled pill is the only element with enough weight to read
 * as *the* action, and the label makes it self-explanatory without an icon
 * legend. Foreground/background are the inverse pair from the theme, so it
 * keeps ≥ 9:1 in both appearances.
 *
 * It sits above the bottom navigation (the screen's own root, which the tab bar
 * sits outside of), stays on the physical right for a thumb resting on a
 * right-handed phone, and screens give their scroll content matching bottom
 * padding so it can never cover the last row.
 */
export function FloatingAddButton({
  onPress,
  accessibilityLabel,
  label,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.layer} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: pressed
              ? theme.colors.action.primaryPressed
              : theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          },
        ]}
      >
        <AppIcon
          name="Plus"
          size={theme.icons.lg}
          color={theme.colors.text.inverse}
          strokeWidth={2.5}
        />
        <AppText
          variant="labelLg"
          weight="semibold"
          style={{ color: theme.colors.text.inverse }}
        >
          {label}
        </AppText>
      </Pressable>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    layer: {
      position: "absolute",
      // Physical bottom-right, as specified for the product (not logical end):
      // the thumb-side corner regardless of text direction.
      right: theme.spacing.xl,
      bottom: theme.spacing.xl,
    },
    pill: {
      minHeight: theme.spacing["5xl"],
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.pill,
      ...theme.shadows.md,
    },
  });
