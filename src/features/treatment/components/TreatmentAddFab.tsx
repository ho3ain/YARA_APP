import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
};

/**
 * Floating add action for the treatment hub.
 *
 * A ringed plus on the surface colour: one always-reachable entry to "add
 * something to the plan", sitting above the bottom tab bar on the right where
 * a Persian reader's thumb rests. It is a real control — it opens the section
 * chooser — not a decorative shortcut, and it never covers the last row's
 * tap target because the scroll content carries matching bottom padding.
 */
export function TreatmentAddFab({
  onPress,
  accessibilityLabel,
  testID = "treatment-add-fab",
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
          styles.fab,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          },
        ]}
      >
        <AppIcon name="Plus" size={24} color={theme.colors.action.primary} />
      </Pressable>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    layer: {
      position: "absolute",
      right: theme.spacing.xl,
      bottom: theme.spacing.xl,
      alignItems: "flex-end",
    },
    fab: {
      width: theme.spacing["5xl"],
      height: theme.spacing["5xl"],
      borderRadius: theme.radius.full,
      borderWidth: 1.5,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.md,
    },
  });
