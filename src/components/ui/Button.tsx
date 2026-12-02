import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type {
  PressableProps,
  StyleProp,
  TextStyle,
  ViewStyle,
} from "react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useMotion } from "@/src/lib/motion/accessibility";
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
  /**
   * Success state (P1-6): renders the check glyph, sets accessibilityState
   * and blocks further presses. Owned by the caller (e.g. flip back after a
   * short delay) — the button never self-resets, so no hidden timers.
   */
  success?: boolean;
  fullWidth?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

/**
 * State priority (P1-6 §3.1): disabled > loading/success > pressed/focused >
 * default. `isDisabled` covers loading and success so a result state can never
 * be re-submitted; pressed feedback only applies in the interactive default.
 */
export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  success = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: ButtonProps) {
  const theme = useAppTheme();
  const motion = useMotion();
  const [focused, setFocused] = React.useState(false);
  const pressed = useSharedValue(0);

  const isDisabled = disabled || loading || success;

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
          textColor: theme.colors.action.primaryDark,
          indicatorColor: theme.colors.action.primaryDark,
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
          textColor: theme.colors.action.primary,
          indicatorColor: theme.colors.action.primary,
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

  const focusOutline: ViewStyle | null =
    focused && !isDisabled && variant !== "primary"
      ? { borderColor: theme.colors.border.focus }
      : null;

  const contentOpacity = loading ? 0 : 1;

  const fastDuration = motion.duration("fast");
  const reducedMotion = motion.reduced;
  const pressedOpacity = motion.pressed.opacity;
  const pressedScale = motion.pressed.scale;

  const animatedPressStyle = useAnimatedStyle(() => {
    const isPressed = pressed.value === 1 && !isDisabled;
    const targetScale = isPressed && !reducedMotion ? pressedScale : 1;
    const targetOpacity = isDisabled ? 0.5 : isPressed ? pressedOpacity : 1;

    return {
      opacity: withTiming(targetOpacity, { duration: fastDuration }),
      transform: [
        {
          scale: withSpring(targetScale, {
            damping: 38,
            stiffness: 360,
            mass: 1,
          }),
        },
      ],
    };
  });

  return (
    <Pressable
      {...props}
      onPress={onPress}
      onPressIn={(event) => {
        if (!isDisabled) {
          pressed.value = 1;
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = 0;
        onPressOut?.(event);
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? title}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
        ...(success ? { selected: true } : {}),
      }}
      onFocus={(event) => {
        setFocused(true);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        props.onBlur?.(event);
      }}
      style={({ pressed: isNativePressed }) => [
        {
          alignSelf: fullWidth ? "stretch" : "auto",
          opacity: isDisabled ? 0.5 : isNativePressed ? pressedOpacity : 1,
        },
      ]}
    >
      <Animated.View
        style={[
          {
            borderRadius: theme.radius.lg,
            borderWidth: variant === "ghost" ? 0 : 1,
            justifyContent: "center",
            alignItems: "center",
            flexDirection: "row",
            backgroundColor: variantStyle.backgroundColor,
            borderColor: variantStyle.borderColor,
          },
          focusOutline,
          sizeMap[size],
          style,
          animatedPressStyle,
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", opacity: contentOpacity }}>
          {leftIcon ? (
            <View style={{ marginEnd: theme.spacing[8] }}>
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
            <View style={{ marginStart: theme.spacing[8] }}>
              <AppIcon
                name={rightIcon}
                size={iconSizeMap[size]}
                color={variantStyle.textColor}
              />
            </View>
          ) : null}
        </View>

        {loading ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ActivityIndicator color={variantStyle.indicatorColor} />
          </View>
        ) : null}

        {success && !loading ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppIcon
              name="CircleCheck"
              size={iconSizeMap[size]}
              color={variantStyle.textColor}
            />
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
