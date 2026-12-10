/**
 * CodeInput — Phase 2 v3 + Phase 6 canonical extensions.
 *
 * 6 separate digit input boxes (LTR left-to-right filling, auto-advance,
 * error shake animation, success bounce animation, active/filled styling).
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  TextInput,
  View,
  type TextInputKeyPressEvent,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toLatinDigits, toPersianDigits } from "@/src/utils/digits";

type Props = {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  success?: boolean;
  disabled?: boolean;
  /** Accessible name for the code group (e.g. «کد تأیید»). */
  accessibilityLabel?: string;
  /** Platform SMS-OTP autofill hints (oneTimeCode / sms-otp). */
  otpAutofill?: boolean;
};

/** Normalize a keystroke/paste to Latin digits («۴۲» → "42"). */
function toDigitChunk(text: string): string {
  return toLatinDigits(text).replace(/\D/g, "");
}

export function CodeInput({
  value,
  onChange,
  error,
  success = false,
  disabled,
  accessibilityLabel,
  otpAutofill = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const refs = useRef<(TextInput | null)[]>([]);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

  // Animations: Shake on error, Scale/Pulse on success
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (error) {
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -4, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 4, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
      ]).start();
    }
  }, [error, shakeAnim]);

  useEffect(() => {
    if (success) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.06, duration: 150, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 0.98, duration: 120, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1.0, duration: 120, useNativeDriver: true }),
      ]).start();
    }
  }, [success, scaleAnim]);

  const setDigit = (idx: number, d: string) => {
    const digit = d ? toDigitChunk(d) : d;
    if (digit && !/^\d$/.test(digit)) return;
    d = digit;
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
    const digits = toDigitChunk(text).slice(0, 6);
    if (digits.length === 6) {
      onChange(digits);
      refs.current[5]?.focus();
    }
  };

  return (
    <View
      accessibilityLabel={
        accessibilityLabel
          ? `${accessibilityLabel}، ${toPersianDigits(toLatinDigits(value).replace(/\D/g, "").length)} رقم از ۶ وارد شده`
          : undefined
      }
    >
      <Animated.View
        style={[
          styles.row,
          {
            transform: [
              { translateX: shakeAnim },
              { scale: scaleAnim },
            ],
          },
        ]}
      >
        {Array.from({ length: 6 }).map((_, idx) => {
          const isFocused = focusedIdx === idx;
          const digit = value[idx] || "";
          const hasDigit = Boolean(digit);

          return (
            <TextInput
              key={idx}
              ref={(el) => {
                refs.current[idx] = el;
              }}
              style={[
                styles.box,
                hasDigit && styles.boxFilled,
                isFocused && styles.boxFocused,
                Boolean(error) && styles.boxError,
                success && styles.boxSuccess,
                disabled && styles.boxDisabled,
              ]}
              value={digit}
              keyboardType="number-pad"
              autoComplete={otpAutofill ? "sms-otp" : "off"}
              textContentType={otpAutofill ? "oneTimeCode" : undefined}
              accessibilityLabel={
                accessibilityLabel
                  ? `${accessibilityLabel}، رقم ${toPersianDigits(idx + 1)} از ۶`
                  : undefined
              }
              accessibilityState={{
                disabled,
              }}
              maxLength={1}
              placeholder="–"
              placeholderTextColor={theme.colors.text.tertiary}
              onChangeText={(t) => setDigit(idx, t)}
              onKeyPress={(e) => handleKey(idx, e)}
              onFocus={() => setFocusedIdx(idx)}
              onBlur={() => setFocusedIdx(null)}
              onChange={(e) => {
                // Handle paste
                const text = e.nativeEvent.text;
                if (text.length > 1) handlePaste(text);
              }}
              editable={!disabled && !success}
              selectTextOnFocus
            />
          );
        })}
      </Animated.View>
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
      flexDirection: "row", // LTR left-to-right filling
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    box: {
      width: 48,
      height: 54,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      textAlign: "center",
      fontSize: 22,
      fontWeight: "bold",
      color: theme.colors.text.primary,
      backgroundColor: theme.isDark ? theme.colors.background.tinted : "#F6F8FA",
      fontFamily: theme.typography.fontFamily.persian,
    },
    boxFilled: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.background.surface,
    },
    boxFocused: {
      borderColor: theme.colors.action.primary,
      borderWidth: 2,
      backgroundColor: theme.colors.background.surface,
      shadowColor: theme.colors.action.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 2,
    },
    boxError: {
      borderColor: theme.colors.status.error,
      borderWidth: 2,
      backgroundColor: theme.isDark ? "rgba(217, 56, 58, 0.12)" : "#FFF5F5",
    },
    boxSuccess: {
      borderColor: theme.colors.status.success,
      borderWidth: 2,
      backgroundColor: theme.isDark ? "rgba(34, 197, 94, 0.12)" : "#F0FDF4",
    },
    boxDisabled: {
      backgroundColor: theme.colors.background.disabled,
      color: theme.colors.text.disabled,
    },
  });
