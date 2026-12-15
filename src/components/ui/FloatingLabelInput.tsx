/**
 * FloatingLabelInput — Material-style Outlined Floating Label Input.
 *
 * Smoothly animates the label from the input placeholder position up onto
 * the top border notch on focus or when containing text.
 * Tailored for RTL Persian typography with theme tokens.
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { AppText } from "./AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

export type FloatingLabelInputProps = Omit<TextInputProps, "style"> & {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function FloatingLabelInput({
  label,
  value,
  onChangeText,
  error,
  hint,
  placeholder,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  ...props
}: FloatingLabelInputProps) {
  const theme = useAppTheme();
  const [isFocused, setIsFocused] = useState(false);

  const hasValue = Boolean(value && value.length > 0);
  const isFloating = isFocused || hasValue;

  const animatedFocus = useRef(new Animated.Value(hasValue ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animatedFocus, {
      toValue: isFloating ? 1 : 0,
      duration: 160,
      useNativeDriver: false,
    }).start();
  }, [isFloating, animatedFocus]);

  const borderColor = error
    ? theme.colors.border.error
    : isFocused
    ? theme.colors.action.primary
    : theme.colors.border.primary;

  const labelTop = animatedFocus.interpolate({
    inputRange: [0, 1],
    outputRange: [15, -10],
  });

  const labelFontSize = animatedFocus.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 11],
  });

  const labelColor = error
    ? theme.colors.status.error
    : isFocused
    ? theme.colors.action.primary
    : isFloating
    ? theme.colors.text.secondary
    : theme.colors.text.tertiary;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      <View
        style={[
          styles.inputContainer,
          {
            borderColor,
            backgroundColor: theme.colors.background.surface,
            borderRadius: theme.radius.md,
          },
        ]}
      >
        {/* Floating Label sitting on top border notch */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.labelContainer,
            {
              top: labelTop,
              right: 12,
              backgroundColor: isFloating
                ? theme.colors.background.surface
                : "transparent",
            },
          ]}
        >
          <Animated.Text
            style={{
              color: labelColor,
              fontSize: labelFontSize,
              fontFamily: theme.typography.fontFamily.persian,
              fontWeight: isFloating ? "600" : "400",
              textAlign: "right",
            }}
          >
            {label}
          </Animated.Text>
        </Animated.View>

        <TextInput
          {...props}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={isFloating ? theme.colors.text.tertiary : "transparent"}
          accessibilityLabel={label}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              color: theme.colors.text.primary,
              fontFamily: theme.typography.fontFamily.persian,
            },
            inputStyle,
          ]}
        />
      </View>

      {error ? (
        <AppText
          variant="labelMd"
          color="error"
          accessibilityRole="alert"
          style={styles.feedbackText}
        >
          {error}
        </AppText>
      ) : hint ? (
        <AppText
          variant="captionMd"
          color="tertiary"
          style={styles.feedbackText}
        >
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  inputContainer: {
    position: "relative",
    borderWidth: 1.5,
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  labelContainer: {
    position: "absolute",
    paddingHorizontal: 4,
    zIndex: 1,
  },
  input: {
    flex: 1,
    height: 48,
    fontSize: 15,
    textAlign: "right",
    paddingVertical: 0,
  },
  feedbackText: {
    marginTop: 4,
    textAlign: "right",
  },
});
