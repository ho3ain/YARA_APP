import React, { ReactNode, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  label: string;
  description?: string;
  selected?: boolean;
  onPress: () => void;
  children?: ReactNode;
};

export function ReminderSelectableCard({
  label,
  description,
  selected,
  onPress,
  children,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(
    () => createStyles(theme, selected),
    [theme, selected],
  );

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        pressed && { opacity: theme.motion.pressed.opacity },
      ]}
    >
      <View style={styles.header}>
        <AppText weight="medium">{label}</AppText>

        <View style={styles.radio}>
          {selected && <View style={styles.radioInner} />}
        </View>
      </View>

      {description && (
        <AppText variant="bodySm" style={styles.description}>
          {description}
        </AppText>
      )}

      {selected && children}
    </Pressable>
  );
}

const createStyles = (theme: AppTheme, selected?: boolean) =>
  StyleSheet.create({
    card: {
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: selected
        ? theme.colors.action.primary
        : theme.colors.border.primary,
      backgroundColor: selected
        ? theme.colors.action.primarySoft
        : theme.colors.background.surface,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
      ...theme.shadows.xs,
    },

    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    description: {
      color: theme.colors.text.secondary,
    },

    radio: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.md,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    radioInner: {
      width: 10,
      height: 10,
      borderRadius: theme.radius.pill, // perfect circle (was raw 5 = width/2)
      backgroundColor: theme.colors.action.primary,
    },
  });
