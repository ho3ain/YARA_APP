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

/**
 * Dialog actions: keyboard/clock toggle, cancel, confirm.
 *
 * Cancel never emits a value — a half-changed schedule is worse than the old
 * one, and the backdrop/Android-back path behaves exactly the same way.
 */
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
          size={theme.icons.md}
          color={theme.colors.text.primary}
        />
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="لغو"
          hitSlop={8}
          style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}
        >
          <AppText variant="labelLg" color="secondary">
            لغو
          </AppText>
        </Pressable>

        <Pressable
          onPress={onConfirm}
          accessibilityRole="button"
          accessibilityLabel="تأیید ساعت"
          hitSlop={8}
          style={({ pressed }) => [
            styles.textButton,
            styles.confirmButton,
            pressed && styles.pressed,
          ]}
        >
          <AppText variant="labelLg" color="inverse">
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
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing.sm,
      gap: theme.spacing.md,
    },

    modeButton: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.primary,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
    },

    actions: { flex: 1, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: theme.spacing.sm },

    textButton: {
      minHeight: 38,
      minWidth: 64,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },

    confirmButton: { backgroundColor: theme.colors.action.primary },

    pressed: { opacity: theme.motion.pressed.opacity },
  });
