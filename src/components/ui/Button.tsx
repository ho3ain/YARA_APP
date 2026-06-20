import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { AppIcon, IconName } from "./AppIcon";
import { AppText } from "./AppText";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

interface Props {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading,
  disabled,
  leftIcon,
  rightIcon,
}: Props) {
  const theme = useAppTheme();

  const heights = { sm: 40, md: 52, lg: 60 };
  const paddingX = { sm: 16, md: 20, lg: 24 };

  const getColors = () => {
    switch (variant) {
      case "secondary":
        return {
          bg: theme.colors.action.primarySoft,
          text: theme.colors.action.primary,
          border: "transparent",
        };
      case "outline":
        return {
          bg: "transparent",
          text: theme.colors.action.primary,
          border: theme.colors.border.primary,
        };
      case "ghost":
        return {
          bg: "transparent",
          text: theme.colors.text.primary,
          border: "transparent",
        };
      case "destructive":
        return {
          bg: theme.colors.status.error,
          text: "#fff",
          border: "transparent",
        };
      default:
        return {
          bg: theme.colors.action.primary,
          text: "#fff",
          border: "transparent",
        };
    }
  };

  const colors = getColors();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          height: heights[size],
          paddingHorizontal: paddingX[size],
          borderRadius: theme.radius.lg,
          backgroundColor: colors.bg,
          borderWidth: variant === "outline" ? 1 : 0,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          {leftIcon && (
            <View style={{ marginRight: theme.spacing.sm }}>
              <AppIcon name={leftIcon} size={20} color={colors.text} />
            </View>
          )}
          <AppText
            variant="button"
            weight="semibold"
            style={{ color: colors.text }}
          >
            {title}
          </AppText>
          {rightIcon && (
            <View style={{ marginLeft: theme.spacing.sm }}>
              <AppIcon name={rightIcon} size={20} color={colors.text} />
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}
