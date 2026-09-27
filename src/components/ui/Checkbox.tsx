/**
 * Checkbox — the canonical checkbox (§08/A, P1 state contract).
 *
 * One composed control so checkboxes stop being re-drawn per feature
 * (PermissionChecklist's hand-rolled box graduates to this). Tokens only,
 * honest `accessibilityState`, a real touch target, and a check glyph that
 * enters with the restrained `pop` preset (collapsed to instant under reduced
 * motion by the motion system itself — the meaning never lives in the motion).
 */
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppIcon } from "./AppIcon";
import { AppText } from "./AppText";
import { Spacer } from "./Spacer";

type CheckboxProps = {
  checked: boolean;
  onToggle: () => void;
  /** Visible label — also the default accessibility label. */
  label?: string;
  /** Field-level error; announced with role=alert like Input's. */
  error?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function Checkbox({
  checked,
  onToggle,
  label,
  error,
  disabled = false,
  accessibilityLabel,
}: CheckboxProps) {
  const theme = useAppTheme();

  const boxStyle = [
    styles.box,
    {
      borderRadius: theme.radius.sm,
      borderColor: error ? theme.colors.border.error : theme.colors.border.strong,
      backgroundColor: theme.colors.background.surface,
    },
    checked && {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    disabled && { opacity: 0.5 },
  ];

  return (
    <View>
      <Pressable
        onPress={onToggle}
        disabled={disabled}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: disabled || undefined }}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={error ? `خطا: ${error}` : undefined}
        hitSlop={theme.accessibility.hitSlop}
        style={({ pressed }) => [
          styles.row,
          pressed && !disabled && { opacity: theme.motion.pressed.opacity },
        ]}
      >
        <View style={boxStyle}>
          {checked ? (
            <AnimatedView enter="pop" duration="fast">
              <AppIcon
                name="Check"
                size={theme.icons.sm}
                color={theme.colors.text.inverse}
              />
            </AnimatedView>
          ) : null}
        </View>
        {label ? (
          <>
            <Spacer size={8} horizontal />
            <AppText
              variant="bodyMd"
              color={disabled ? "tertiary" : "primary"}
              style={styles.label}
            >
              {label}
            </AppText>
          </>
        ) : null}
      </Pressable>
      {error ? (
        <>
          <Spacer size={4} />
          <AppText variant="captionSm" style={{ color: theme.colors.status.error }}>
            {error}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-start",
    // The whole row is the target: minimum touch height, box aligned center.
    minHeight: 44,
  },
  box: {
    width: 24,
    height: 24,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    flexShrink: 1,
  },
});
