/**
 * CodeInput — Phase 2 v3 + Phase 6 canonical extensions.
 *
 * 6 separate digit input boxes (RTL-aware, auto-advance).
 *
 * Phase 6 additions (generic capability gaps, not auth-specific logic — the
 * connection flow keeps working unchanged):
 * - Persian/Arabic digits are normalized to Latin at the input boundary, so a
 *   Persian-digit keystroke fills the box instead of being silently dropped;
 * - every box carries accessibility state («رقم n از ۶») and the whole group
 *   is reachable as one labelled unit;
 * - optional `otpAutofill` wires the platform SMS-OTP autofill hints.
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
import { toLatinDigits, toPersianDigits } from "@/src/utils/digits";

type Props = {
  value: string;
  onChange: (v: string) => void;
  error?: string;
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
  disabled,
  accessibilityLabel,
  otpAutofill = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const refs = useRef<(TextInput | null)[]>([]);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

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
      height: 52,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.pill,
      textAlign: "center",
      fontSize: 20,
      fontWeight: "bold",
      color: theme.colors.text.primary,
      backgroundColor: theme.isDark ? theme.colors.background.tinted : "#F4F6F8",
      fontFamily: theme.typography.fontFamily.persian,
    },
    boxFocused: {
      borderColor: theme.colors.action.primary,
      borderWidth: 2,
      backgroundColor: theme.colors.background.surface,
    },
    boxError: {
      borderColor: theme.colors.border.error,
    },
    boxDisabled: {
      backgroundColor: theme.colors.background.disabled,
      color: theme.colors.text.disabled,
    },
  });
