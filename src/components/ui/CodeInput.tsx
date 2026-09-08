/**
 * CodeInput — Phase 2 v3.
 *
 * 6 separate digit input boxes (RTL-aware, auto-advance).
 */

import React, { useRef, useState } from "react";
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputKeyPressEvent,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  disabled?: boolean;
};

export function CodeInput({ value, onChange, error, disabled }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const refs = useRef<(TextInput | null)[]>([]);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

  const setDigit = (idx: number, d: string) => {
    if (d && !/^\d$/.test(d)) return;
    const digits = value.padEnd(6, "").split("");
    while (digits.length < 6) digits.push("");
    digits[idx] = d;
    onChange(digits.join("").slice(0, 6));
    if (d && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handleKey = (idx: number, e: TextInputKeyPressEvent) => {
    if (e.nativeEvent.key === "Backspace" && !value[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 6);
    if (digits.length === 6) {
      onChange(digits);
      refs.current[5]?.focus();
    }
  };

  return (
    <View>
      <View style={styles.row}>
        {Array.from({ length: 6 }).map((_, idx) => {
          const isFocused = focusedIdx === idx;
          const digit = value[idx] || "";
          return (
            <TextInput
              key={idx}
              ref={(el) => {
                refs.current[idx] = el;
              }}
              style={[
                styles.box,
                isFocused && styles.boxFocused,
                error && styles.boxError,
                disabled && styles.boxDisabled,
              ]}
              value={digit}
              keyboardType="number-pad"
              maxLength={1}
              onChangeText={(t) => setDigit(idx, t)}
              onKeyPress={(e) => handleKey(idx, e)}
              onFocus={() => setFocusedIdx(idx)}
              onBlur={() => setFocusedIdx(null)}
              onChange={(e) => {
                // Handle paste
                const text = e.nativeEvent.text;
                if (text.length > 1) handlePaste(text);
              }}
              editable={!disabled}
              selectTextOnFocus
            />
          );
        })}
      </View>
      {error ? (
        <AppText
          variant="captionMd"
          color="error"
          align="center"
          style={{ marginTop: theme.spacing.sm }}
        >
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    box: {
      width: 48,
      height: 60,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      textAlign: "center",
      fontSize: theme.typography.heading.lg.fontSize,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.surface,
      fontFamily: theme.typography.fontFamily.persian,
    },
    boxFocused: {
      borderColor: theme.colors.border.focus,
      borderWidth: 2,
    },
    boxError: {
      borderColor: theme.colors.border.error,
    },
    boxDisabled: {
      backgroundColor: theme.colors.background.disabled,
      color: theme.colors.text.disabled,
    },
  });
