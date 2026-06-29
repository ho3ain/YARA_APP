import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

type Props = {
  message: string;
};

export function ReminderErrorSummary({ message }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <AppText variant="bodySm" color="danger">
        {message}
      </AppText>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.status.errorSoft,
      borderWidth: 1,
      borderColor: theme.colors.status.error,
    },
  });
