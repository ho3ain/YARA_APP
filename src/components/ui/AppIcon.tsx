import { useAppTheme } from "@/src/hooks/useAppTheme";
import * as Icons from "lucide-react-native";
import React from "react";

export type IconName = keyof typeof Icons;

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function AppIcon({ name, size = 24, color, strokeWidth = 2 }: Props) {
  const theme = useAppTheme();
  const Icon = Icons[name] as any;

  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      color={color ?? theme.colors.text.primary}
    />
  );
}
