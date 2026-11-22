import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Pressable, View } from "react-native";
import { AppIcon, IconName } from "./AppIcon";
import { AppText } from "./AppText";

export type ChipVariant =
  | "primary"
  | "brand"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "neutral";
export type ChipSize = "sm" | "md";

type ChipProps = {
  label: string;
  variant?: ChipVariant;
  size?: ChipSize;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  /**
   * §24/A — when provided the chip becomes pressable (role=button) — e.g.
   * recent-search chips. Omitted → exactly the display-only badge as before.
   */
  onPress?: () => void;
  /** Screen-reader label when it must differ from the visible label. */
  accessibilityLabel?: string;
  testID?: string;
};

export function Chip({
  label,
  variant = "info",
  size = "md",
  icon,
  style,
  onPress,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useAppTheme();

  const colorMap: Record<
    ChipVariant,
    { backgroundColor: string; color: string }
  > = {
    primary: {
      backgroundColor: theme.colors.action.primarySoft,
      color: theme.colors.action.primary,
    },
    brand: {
      backgroundColor: theme.colors.action.primarySoft,
      color: theme.colors.action.primary,
    },
    success: {
      backgroundColor: theme.colors.status.successSoft,
      color: theme.colors.status.successText,
    },
    warning: {
      backgroundColor: theme.colors.status.warningSoft,
      color: theme.colors.status.warningText,
    },
    error: {
      backgroundColor: theme.colors.status.errorSoft,
      color: theme.colors.status.errorText,
    },
    info: {
      backgroundColor: theme.colors.status.infoSoft,
      color: theme.colors.status.infoText,
    },
    neutral: {
      backgroundColor: theme.colors.background.secondary,
      color: theme.colors.text.secondary,
    },
  };

  const sizeMap: Record<ChipSize, ViewStyle> = {
    sm: {
      paddingHorizontal: theme.spacing[8],
      paddingVertical: theme.spacing[4],
    },
    md: {
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[4],
    },
  };

  const selectedColors =
    colorMap[variant as ChipVariant] ??
    colorMap.info ?? {
      backgroundColor: theme.colors.action.primarySoft,
      color: theme.colors.action.primary,
    };

  const chrome = [
    {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      borderRadius: theme.radius.pill,
      backgroundColor: selectedColors.backgroundColor,
    },
    sizeMap[size],
    // The pressable chrome carries its own padding; keep the touch target at
    // the accessibility minimum without changing the visual size.
    onPress
      ? {
          minHeight: theme.accessibility.touchTarget,
          justifyContent: "center",
        }
      : null,
    style,
  ] as StyleProp<ViewStyle>;

  const content = (
    <>
      {icon ? (
        <View style={{ marginEnd: theme.spacing[4] }}>
          <AppIcon
            name={icon}
            size={theme.icons.xs}
            color={selectedColors.color}
          />
        </View>
      ) : null}

      <AppText
        variant={size === "sm" ? "captionSm" : "captionMd"}
        style={{ color: selectedColors.color }}
      >
        {label}
      </AppText>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        style={({ pressed }) => [chrome, pressed && { opacity: theme.motion.pressed.opacity }]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={chrome}>
      {content}
    </View>
  );
}
