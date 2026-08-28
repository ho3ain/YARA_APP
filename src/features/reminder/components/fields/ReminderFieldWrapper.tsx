import React, { ReactNode, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

export function ReminderFieldWrapper({ label, hint, error, children }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      {label && <AppText variant="labelMd">{label}</AppText>}

      {children}

      {error ? (
        <AppText variant="captionMd" color="danger">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="captionMd" color="tertiary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.xs,
    },
  });
