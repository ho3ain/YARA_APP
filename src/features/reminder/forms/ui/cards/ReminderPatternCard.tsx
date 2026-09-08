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
  /**
   * Honest unavailability (§5.5 A5): the card stays visible and explains
   * itself, but cannot be activated. The reason is rendered and appended to
   * the accessibility label.
   */
  disabled?: boolean;
  disabledReason?: string;
  children?: ReactNode;
};

export function ReminderPatternCard({
  title,
  description,
  onPress,
  disabled = false,
  disabledReason,
  children,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const content = (
    <>
      <AppText weight="medium" style={disabled ? styles.disabledTitle : undefined}>
        {title}
      </AppText>

      {description && (
        <AppText variant="bodySm" style={styles.description}>
          {description}
        </AppText>
      )}

      {disabled && disabledReason ? (
        <AppText variant="captionSm" style={styles.disabledReason}>
          {disabledReason}
        </AppText>
      ) : null}

      {children}
    </>
  );

  if (!onPress) {
    return <View style={styles.card}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled: true } : undefined}
      accessibilityLabel={
        disabled && disabledReason ? `${title}. ${disabledReason}` : undefined
      }
      style={({ pressed }) => [
        styles.card,
        disabled && styles.disabledCard,
        pressed && !disabled && styles.pressed,
      ]}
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

    disabledTitle: {
      color: theme.colors.text.tertiary,
    },

    disabledReason: {
      color: theme.colors.text.tertiary,
    },

    disabledCard: {
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.secondary,
    },
  });
