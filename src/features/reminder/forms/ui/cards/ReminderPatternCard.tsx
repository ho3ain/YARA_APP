import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { ReactNode, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

type Props = {
  title: string;
  description?: string;
  /**
   * When provided the whole card becomes one press target (the pattern screen
   * relies on this). Without it the card stays a static surface.
   */
  onPress?: () => void;
  children?: ReactNode;
};

export function ReminderPatternCard({ title, description, onPress, children }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const content = (
    <>
      <AppText weight="medium">{title}</AppText>

      {description && (
        <AppText variant="bodySm" style={styles.description}>
          {description}
        </AppText>
      )}

      {children}
    </>
  );

  if (!onPress) {
    return <View style={styles.card}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: {
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
      ...theme.shadows.xs,
    },

    description: {
      color: theme.colors.text.secondary,
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
