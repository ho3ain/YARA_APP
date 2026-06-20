import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { View } from "react-native";
import { AppText } from "./AppText";

type Variant = "success" | "warning" | "error" | "info";

interface Props {
  label: string;
  variant?: Variant;
}

export function Chip({ label, variant = "info" }: Props) {
  const theme = useAppTheme();

  const bgMap = {
    success: theme.colors.status.successSoft,
    warning: theme.colors.status.warningSoft,
    error: theme.colors.status.errorSoft,
    info: theme.colors.status.infoSoft,
  };

  const textMap = {
    success: theme.colors.status.success,
    warning: theme.colors.status.warning,
    error: theme.colors.status.error,
    info: theme.colors.status.info,
  };

  return (
    <View
      style={{
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 6,
        borderRadius: theme.radius.full,
        backgroundColor: bgMap[variant],
      }}
    >
      <AppText
        variant="caption"
        weight="medium"
        style={{ color: textMap[variant] }}
      >
        {label}
      </AppText>
    </View>
  );
}
