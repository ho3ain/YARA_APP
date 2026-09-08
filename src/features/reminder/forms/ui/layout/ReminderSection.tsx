import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { ReactNode, useMemo } from "react";
import { StyleSheet, View } from "react-native";

type Props = {
  title?: string;
  children: ReactNode;
};

export function ReminderSection({ title, children }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      {title && (
        <AppText variant="headingSm" weight="medium">
          {title}
        </AppText>
      )}

      <View style={styles.content}>{children}</View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.sm,
    },

    content: {
      gap: theme.spacing.md,
    },
  });
