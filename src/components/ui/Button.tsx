import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type {
  PressableProps,
  StyleProp,
  TextStyle,
  ViewStyle,
} from "react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import { AppIcon, IconName } from "./AppIcon";
import { AppText } from "./AppText";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive";

export type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = Omit<PressableProps, "style" | "children"> & {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  onPress,
  ...props
}: ButtonProps) {
  const theme = useAppTheme();

  const isDisabled = disabled || loading;

  const sizeMap: Record<ButtonSize, ViewStyle> = {
    sm: {
      minHeight: 40,
      paddingHorizontal: theme.spacing[16],
    },
    md: {
      minHeight: 52,
      paddingHorizontal: theme.spacing[20],
    },
    lg: {
      minHeight: 60,
      paddingHorizontal: theme.spacing[24],
    },
  };

  const iconSizeMap: Record<ButtonSize, number> = {
    sm: theme.icons.sm,
    md: theme.icons.sm,
    lg: theme.icons.md,
  };

  const getVariantStyle = () => {
    switch (variant) {
      case "secondary":
        return {
          backgroundColor: theme.colors.action.primarySoft,
          borderColor: theme.colors.action.primarySoft,
          textColor: theme.colors.action.primary,
          indicatorColor: theme.colors.action.primary,
        };

      case "outline":
        return {
          backgroundColor: "transparent",
          borderColor: theme.colors.border.primary,
          textColor: theme.colors.action.primary,
          indicatorColor: theme.colors.action.primary,
        };

      case "ghost":
        return {
          backgroundColor: "transparent",
          borderColor: "transparent",
          textColor: theme.colors.text.primary,
          indicatorColor: theme.colors.text.primary,
        };

      case "destructive":
        return {
          backgroundColor: theme.colors.status.error,
          borderColor: theme.colors.status.error,
          textColor: theme.colors.text.inverse,
          indicatorColor: theme.colors.text.inverse,
        };

      case "primary":
      default:
        return {
          backgroundColor: theme.colors.action.primary,
          borderColor: theme.colors.action.primary,
          textColor: theme.colors.text.inverse,
          indicatorColor: theme.colors.text.inverse,
        };
    }
  };

  const variantStyle = getVariantStyle();

  return (
    <Pressable
      {...props}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        {
          borderRadius: theme.radius.lg,
          borderWidth: variant === "ghost" ? 0 : 1,
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
          alignSelf: fullWidth ? "stretch" : "auto",
          opacity: isDisabled ? 0.5 : pressed ? theme.motion.pressed.opacity : 1,
          backgroundColor: variantStyle.backgroundColor,
          borderColor: variantStyle.borderColor,
        },
        sizeMap[size],
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variantStyle.indicatorColor} />
      ) : (
        <>
          {leftIcon ? (
            <View style={{ marginRight: theme.spacing[8] }}>
              <AppIcon
                name={leftIcon}
                size={iconSizeMap[size]}
                color={variantStyle.textColor}
              />
            </View>
          ) : null}

          <AppText
            variant={size === "sm" ? "labelMd" : "labelLg"}
            style={[
              {
                color: variantStyle.textColor,
              },
              textStyle,
            ]}
          >
            {title}
          </AppText>

          {rightIcon ? (
            <View style={{ marginLeft: theme.spacing[8] }}>
              <AppIcon
                name={rightIcon}
                size={iconSizeMap[size]}
                color={variantStyle.textColor}
              />
            </View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}
