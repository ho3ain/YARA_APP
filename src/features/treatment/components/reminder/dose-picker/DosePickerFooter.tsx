import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/src/components/ui/Button";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type DosePickerFooterProps = {
  onCancel: () => void;
  onConfirm: () => void;
};

export function DosePickerFooter({
  onCancel,
  onConfirm,
}: DosePickerFooterProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Button
        title="لغو"
        variant="outline"
        onPress={onCancel}
        style={styles.button}
      />
      <Button title="تأیید" onPress={onConfirm} style={styles.button} />
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },

    button: {
      flex: 1,
    },
  });
