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
import { AppText } from "./AppText";

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: IconName;
  rightIcon?: IconName;
  /** Called when the right icon is pressed. */
  onRightIconPress?: () => void;
  containerStyle?: StyleProp<ViewStyle>;
  inputContainerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function Input({
  label,
  error,
  hint,
  leftIcon,
  rightIcon,
  onRightIconPress,
  containerStyle,
  inputContainerStyle,
  inputStyle,
  style,
  editable = true,
  multiline = false,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const theme = useAppTheme();
  const [focused, setFocused] = useState(false);

  const isDisabled = editable === false;

  const borderColor = error
    ? theme.colors.border.error
    : focused
      ? theme.colors.border.focus
      : theme.colors.border.primary;

  return (
    <View style={[{ marginBottom: theme.spacing[16] }, containerStyle]}>
      {label ? (
        <AppText
          variant="labelMd"
          color={isDisabled ? "disabled" : "primary"}
          style={{ marginBottom: theme.spacing[8] }}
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
              marginRight: theme.spacing[8],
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
          editable={editable}
          multiline={multiline}
          placeholderTextColor={theme.colors.text.tertiary}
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

        {rightIcon ? (
          <View
            style={{
              marginLeft: theme.spacing[8],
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
          variant="captionMd"
          color="error"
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
