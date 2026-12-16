import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useState } from "react";
import type {
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewStyle,
} from "react-native";
import { TextInput, View } from "react-native";
import { AppIcon, IconName } from "./AppIcon";
import { Spinner } from "./Spinner";
import { AppText } from "./AppText";

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  /**
   * Busy (A-§14): a value is being checked/looked up — shows the canonical
   * spinner in the field and blocks editing. Distinct from `disabled`: the
   * field reads as "working", not "off".
   */
  loading?: boolean;
  /**
   * Success state (P1-6 §4): a check glyph + semantic success border. Purely
   * presentational — the caller owns when a field counts as valid.
   */
  success?: boolean;
  /**
   * Read-only (P1-6 §4): the value is display-only but the field is NOT
   * disabled — it keeps the enabled surface so it doesn't read as "off".
   * Implemented as a non-editable, non-focusable input (RN has no native
   * readOnly); announced normally, without the disabled state.
   */
  readOnly?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
  /** Called when the right icon is pressed. */
  onRightIconPress?: () => void;
  containerStyle?: StyleProp<ViewStyle>;
  inputContainerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  labelStyle?: StyleProp<TextStyle>;
};

export function Input({
  label,
  error,
  hint,
  loading = false,
  success = false,
  readOnly = false,
  leftIcon,
  rightIcon,
  onRightIconPress,
  containerStyle,
  inputContainerStyle,
  inputStyle,
  labelStyle,
  style,
  editable = true,
  multiline = false,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const theme = useAppTheme();
  const [focused, setFocused] = useState(false);

  const isDisabled = editable === false && !readOnly;

  // State priority (P1-6 §4): error > focused > success > default.
  const borderColor = error
    ? theme.colors.border.error
    : focused
      ? theme.colors.border.focus
      : success
        ? theme.colors.status.success
        : theme.colors.border.primary;

  const showSuccessCheck = success && !error && !multiline;

  return (
    <View style={[{ marginBottom: theme.spacing[16] }, containerStyle]}>
      {label ? (
        <AppText
          variant="labelLg"
          color={isDisabled ? "disabled" : "primary"}
          style={[
            {
              marginBottom: theme.spacing[8],
              textAlign: "right",
              alignSelf: "flex-end",
              width: "100%",
            },
            labelStyle,
          ]}
        >
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          {
            minHeight: multiline ? 96 : 52,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing[16],
            borderWidth: 1,
            borderColor,
            backgroundColor: isDisabled
              ? theme.colors.background.disabled
              : theme.colors.background.surface,
            flexDirection: "row",
            alignItems: multiline ? "flex-start" : "center",
          },
          inputContainerStyle,
        ]}
      >
        {leftIcon ? (
          <View
            style={{
              marginEnd: theme.spacing[8],
              paddingTop: multiline ? 14 : 0,
            }}
          >
            <AppIcon
              name={leftIcon}
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
          </View>
        ) : null}

        <TextInput
          {...props}
          editable={editable && !readOnly}
          // A read-only field must not open the keyboard or show a caret,
          // but it also must not grey out like a disabled one.
          pointerEvents={readOnly ? "none" : "auto"}
          multiline={multiline}
          placeholderTextColor={theme.colors.text.tertiary}
          accessibilityLabel={props.accessibilityLabel ?? label}
          accessibilityState={{
            busy: loading || undefined,
            disabled: isDisabled || undefined,
            // RN maps this to the platform "invalid/readonly" semantics where
            // supported; the error text below is role=alert for TalkBack.
            ...(error ? { checked: undefined } : {}),
          }}
          aria-invalid={error ? true : undefined}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            {
              flex: 1,
              minHeight: multiline ? 92 : 50,
              paddingVertical: multiline ? theme.spacing[12] : 0,
              color: theme.colors.text.primary,
              fontFamily: theme.typography.fontFamily.persian,
              textAlignVertical: multiline ? "top" : "center",
              ...theme.typography.body.md,
            },
            style,
            inputStyle,
          ]}
        />

        {loading ? (
          <View style={{ marginStart: theme.spacing[8] }}>
            <Spinner />
          </View>
        ) : null}

        {showSuccessCheck ? (
          <View style={{ marginStart: theme.spacing[8] }}>
            <AppIcon
              name="CircleCheck"
              size={theme.icons.sm}
              color={theme.colors.status.success}
            />
          </View>
        ) : null}

        {rightIcon ? (
          <View
            style={{
              marginStart: theme.spacing[8],
              paddingTop: multiline ? 14 : 0,
            }}
          >
            <AppIcon
              name={rightIcon}
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
              onPress={onRightIconPress}
            />
          </View>
        ) : null}
      </View>

      {error ? (
        <AppText
          variant="labelMd"
          color="error"
          accessibilityRole="alert"
          style={{ marginTop: theme.spacing[4] }}
        >
          {error}
        </AppText>
      ) : hint ? (
        <AppText
          variant="captionMd"
          color="tertiary"
          style={{ marginTop: theme.spacing[4] }}
        >
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
