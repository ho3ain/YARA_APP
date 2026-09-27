/**
 * Radio / RadioGroup — the canonical single-choice controls (§08/A, P1
 * contract). Same family as Checkbox: tokens only, honest accessibility
 * states, a real touch target, and a selected dot that enters with the
 * restrained `pop` preset (instant under reduced motion).
 */
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppText } from "./AppText";
import { Spacer } from "./Spacer";

type RadioProps = {
  selected: boolean;
  onSelect: () => void;
  label?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function Radio({
  selected,
  onSelect,
  label,
  disabled = false,
  accessibilityLabel,
}: RadioProps) {
  const theme = useAppTheme();

  const circleStyle = [
    styles.circle,
    {
      borderColor: theme.colors.border.strong,
      backgroundColor: theme.colors.background.surface,
    },
    selected && { borderColor: theme.colors.action.primary },
    disabled && { opacity: 0.5 },
  ];

  return (
    <Pressable
      onPress={onSelect}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: disabled || undefined }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={theme.accessibility.hitSlop}
      style={({ pressed }) => [
        styles.row,
        pressed && !disabled && { opacity: theme.motion.pressed.opacity },
      ]}
    >
      <View style={circleStyle}>
        {selected ? (
          <AnimatedView enter="pop" duration="fast">
            <View
              style={[
                styles.dot,
                { backgroundColor: theme.colors.action.primary },
              ]}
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
  );
}

type RadioGroupProps = {
  /** Group-level label for screen readers (the question being answered). */
  label: string;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  value: string | null;
  onValueChange: (value: string) => void;
};

/** One question, one answer: the group is the semantic unit, not the dots. */
export function RadioGroup({ label, options, value, onValueChange }: RadioGroupProps) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => (
        <Radio
          key={option.value}
          selected={value === option.value}
          onSelect={() => onValueChange(option.value)}
          label={option.label}
          disabled={option.disabled}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: 44,
  },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 999,
  },
  label: {
    flexShrink: 1,
  },
});
