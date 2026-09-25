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
  ...props
}: ButtonProps) {
  const theme = useAppTheme();
  const [focused, setFocused] = React.useState(false);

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
        // P0 §14: tertiary/ghost text is the brand primary (light #7358E8 /
        // dark #8675FF) — a quiet action still reads as brand action.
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

  // P1-6 §3.4 — explicit state matrix. Focus gets the semantic focus border
  // (visible with hardware keyboards / TV; a no-op for pure touch) and is
  // suppressed for non-interactive states.
  const focusOutline: ViewStyle | null =
    focused && !isDisabled && variant !== "primary"
      ? { borderColor: theme.colors.border.focus }
      : null;

  const contentOpacity = loading ? 0 : 1;

  return (
    <Pressable
      {...props}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? title}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
        // `selected` carries the success state to screen readers ("selected"
        // is the closest supported boolean; combined with busy=false and the
        // spoken label it reads as a completed action).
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
      style={({ pressed }) => [
        {
          borderRadius: theme.radius.lg,
          borderWidth: variant === "ghost" ? 0 : 1,
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
          alignSelf: fullWidth ? "stretch" : "auto",
          // Pressed feedback ONLY when the button is truly interactive —
          // a disabled/loading/success button must never react to touch.
          opacity: isDisabled ? 0.5 : pressed ? theme.motion.pressed.opacity : 1,
          backgroundColor: variantStyle.backgroundColor,
          borderColor: variantStyle.borderColor,
        },
        focusOutline,
        sizeMap[size],
        style,
      ]}
    >
      {/* Structurally stable content (P1 §3.5): label + icons stay mounted so
          loading/success never shift the button's size; only their opacity
          changes. The indicator/check is centered on top. */}
      <View style={{ flexDirection: "row", alignItems: "center", opacity: contentOpacity }}>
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
      </View>

      {loading ? (
        <View
          pointerEvents="none"
          style={{
            ...({
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            } as ViewStyle),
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
            ...({
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            } as ViewStyle),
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
    </Pressable>
  );
}
