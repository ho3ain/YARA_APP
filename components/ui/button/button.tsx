import { ActivityIndicator, Pressable, Text } from "react-native";

import { useTheme } from "@/lib/design/ThemeProvider";

import { styles } from "./button.styles";

import { ButtonProps } from "./button.types";

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  disabled,
  loading,
  fullWidth,
}: ButtonProps) {
  const theme = useTheme();

  const backgroundMap = {
    primary: theme.colors.primary,
    secondary: theme.colors.secondary,
    outline: "transparent",
    ghost: "transparent",
    danger: theme.colors.danger,
  };

  const textMap = {
    primary: "#fff",
    secondary: "#fff",
    outline: theme.colors.primary,
    ghost: theme.colors.text,
    danger: "#fff",
  };

  const paddingMap = {
    sm: 10,
    md: 14,
    lg: 18,
  };

  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.base,

        {
          backgroundColor: backgroundMap[variant],

          padding: paddingMap[size],

          borderRadius: theme.radius.md,

          borderWidth: variant === "outline" ? 1 : 0,

          borderColor: theme.colors.primary,

          opacity: disabled ? 0.5 : 1,
        },

        fullWidth && styles.fullWidth,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text
          style={{
            color: textMap[variant],
            fontFamily: theme.typography.fonts.medium,
          }}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}
