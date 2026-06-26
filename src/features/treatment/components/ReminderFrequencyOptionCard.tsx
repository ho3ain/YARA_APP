import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type ReminderFrequencyOptionCardProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

export function ReminderFrequencyOptionCard({
  label,
  selected,
  onPress,
}: ReminderFrequencyOptionCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.content}>
        <View style={styles.textContainer}>
          <AppText
            variant="bodyMd"
            style={[styles.label, selected && styles.labelSelected]}
          >
            {label}
          </AppText>
        </View>

        <View
          style={[styles.radioOuter, selected && styles.radioOuterSelected]}
        >
          {selected ? <View style={styles.radioInner} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: {
      minHeight: 64,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      justifyContent: "center",
      ...theme.shadows.xs,
    },

    cardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },

    cardPressed: {
      opacity: theme.motion.pressed.opacity,
    },

    content: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },

    textContainer: {
      flex: 1,
    },

    label: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },

    labelSelected: {
      color: theme.colors.action.primary,
    },

    radioOuter: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.primary,
    },

    radioOuterSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.background.primary,
    },

    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.action.primary,
    },
  });
