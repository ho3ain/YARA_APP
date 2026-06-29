import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

type Props = {
  value?: number;
  unit?: string;
  onPress: () => void;
};

export function NumberPickerField({ value, unit, onPress }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Pressable onPress={onPress} style={styles.field}>
      <View style={styles.valueContainer}>
        <AppText weight="medium">
          {value ?? "-"} {unit}
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    field: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      justifyContent: "center",
    },

    valueContainer: {
      alignItems: "flex-end",
    },
  });
