/** LEGACY support component for `LegacyCalendarPickerModal` — not production-active. */
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type LegacyCalendarHeaderProps = {
  title: string;
};

export function LegacyCalendarHeader({ title }: LegacyCalendarHeaderProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <AppText variant="headingSm" style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      paddingBottom: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.md,
    },

    caption: {
      marginBottom: theme.spacing.xs,
    },

    title: {
      color: theme.colors.text.primary,
      textAlign: "center",
    },
  });
