import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import { AppIcon, IconName } from "./AppIcon";
import { AppText } from "./AppText";

export type ChipVariant = "success" | "warning" | "error" | "info" | "neutral";
export type ChipSize = "sm" | "md";

type ChipProps = {
  label: string;
  variant?: ChipVariant;
  size?: ChipSize;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

export function Chip({
  label,
  variant = "info",
  size = "md",
  icon,
  style,
}: ChipProps) {
  const theme = useAppTheme();

  const colorMap: Record<
    ChipVariant,
    { backgroundColor: string; color: string }
  > = {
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

  const selectedColors = colorMap[variant];

  return (
    <View
      style={[
        {
          alignSelf: "flex-start",
          flexDirection: "row",
          alignItems: "center",
          borderRadius: theme.radius.pill,
          backgroundColor: selectedColors.backgroundColor,
        },
        sizeMap[size],
        style,
      ]}
    >
      {icon ? (
        <View style={{ marginRight: theme.spacing[4] }}>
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
    </View>
  );
}
