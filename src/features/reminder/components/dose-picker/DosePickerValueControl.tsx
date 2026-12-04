import React, { useMemo } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type DosePickerValueControlProps = {
  valueText: string;
  unitLabel?: string;
  disableDecrement?: boolean;
  disableIncrement?: boolean;
  onPressDecrement: () => void;
  onPressIncrement: () => void;
  onChangeText: (text: string) => void;
  onBlur: () => void;
};

export function DosePickerValueControl({
  valueText,
  unitLabel,
  disableDecrement = false,
  disableIncrement = false,
  onPressDecrement,
  onPressIncrement,
  onChangeText,
  onBlur,
}: DosePickerValueControlProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.controlRow}>
        <Pressable
          onPress={onPressDecrement}
          disabled={disableDecrement}
          accessibilityRole="button"
          accessibilityLabel="کاهش دوز"
          style={({ pressed }) => [
            styles.iconButton,
            disableDecrement && styles.iconButtonDisabled,
            pressed && !disableDecrement && styles.pressed,
          ]}
        >
          <AppIcon
            name="Minus"
            size={22}
            color="#FFFFFF"
          />
        </Pressable>

        <View style={styles.inputWrapper}>
          <View style={styles.inputContainer}>
            <TextInput
              value={valueText}
              onChangeText={onChangeText}
              onBlur={onBlur}
              keyboardType="number-pad"
              maxLength={3}
              style={styles.input}
              textAlign="center"
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.accentUnderline} />
          </View>

          {unitLabel ? (
            <AppText variant="captionMd" color="secondary" style={styles.unitText}>
              {unitLabel}
            </AppText>
          ) : null}
        </View>

        <Pressable
          onPress={onPressIncrement}
          disabled={disableIncrement}
          accessibilityRole="button"
          accessibilityLabel="افزایش دوز"
          style={({ pressed }) => [
            styles.iconButton,
            disableIncrement && styles.iconButtonDisabled,
            pressed && !disableIncrement && styles.pressed,
          ]}
        >
          <AppIcon
            name="Plus"
            size={22}
            color="#FFFFFF"
          />
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      marginVertical: theme.spacing.sm,
    },

    controlRow: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.lg,
    },

    iconButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#FF9E80",
      shadowColor: "#FF9E80",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 2,
    },

    iconButtonDisabled: {
      opacity: 0.4,
    },

    inputWrapper: {
      alignItems: "center",
      minWidth: 120,
    },

    inputContainer: {
      width: 120,
      height: 60,
      borderRadius: 12,
      backgroundColor: "#F8F9FA",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
    },

    input: {
      width: "100%",
      fontSize: 28,
      fontWeight: "700",
      color: theme.colors.text.primary,
      textAlign: "center",
      paddingVertical: 0,
    },

    accentUnderline: {
      position: "absolute",
      bottom: 0,
      left: 16,
      right: 16,
      height: 2.5,
      backgroundColor: "#FF7A59",
      borderRadius: 2,
    },

    unitText: {
      marginTop: 8,
      textAlign: "center",
    },

    pressed: {
      opacity: 0.85,
      transform: [{ scale: 0.95 }],
    },
  });
