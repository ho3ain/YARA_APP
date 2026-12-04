import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { TimePickerMode } from "@/src/features/treatment/types/timePicker";

type Props = {
  mode: TimePickerMode;
  onToggleMode: () => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export function TimePickerFooter({ mode, onToggleMode, onCancel, onConfirm }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Pressable
        onPress={onToggleMode}
        accessibilityRole="button"
        accessibilityLabel={mode === "clock" ? "تغییر به ورودی متنی" : "تغییر به صفحهٔ ساعت"}
        hitSlop={6}
        style={({ pressed }) => [styles.modeButton, pressed && styles.pressed]}
      >
        <AppIcon
          name={mode === "clock" ? "Keyboard" : "Clock"}
          size={20}
          color={theme.colors.text.primary}
        />
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="لغو"
          hitSlop={8}
          style={({ pressed }) => [styles.textBtn, pressed && styles.pressed]}
        >
          <AppText variant="bodyMd" weight="bold" style={styles.cancelText}>
            لغو
          </AppText>
        </Pressable>

        <Pressable
          onPress={onConfirm}
          accessibilityRole="button"
          accessibilityLabel="تأیید ساعت"
          hitSlop={8}
          style={({ pressed }) => [styles.textBtn, pressed && styles.pressed]}
        >
          <AppText variant="bodyMd" weight="bold" style={styles.confirmText}>
            تأیید
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing.md,
      width: "100%",
    },

    modeButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },

    actions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.lg,
    },

    textBtn: {
      paddingVertical: 6,
      paddingHorizontal: 8,
    },

    cancelText: {
      color: "#8D3B2E",
      fontSize: 15,
      fontWeight: "700",
    },

    confirmText: {
      color: "#8D3B2E",
      fontSize: 15,
      fontWeight: "700",
    },

    pressed: {
      opacity: 0.6,
    },
  });
