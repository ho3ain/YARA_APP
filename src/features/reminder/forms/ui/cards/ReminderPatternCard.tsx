import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { ReactNode, useMemo } from "react";
import { StyleSheet, View } from "react-native";

type Props = {
  title: string;
  description?: string;
  children?: ReactNode;
};

export function ReminderPatternCard({ title, description, children }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.card}>
      <AppText weight="medium">{title}</AppText>

      {description && (
        <AppText variant="bodySm" style={styles.description}>
          {description}
        </AppText>
      )}

      {children}
    </View>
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
  });
