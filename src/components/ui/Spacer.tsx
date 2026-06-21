import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { View } from "react-native";

type SpacerSize = 0 | 2 | 4 | 8 | 12 | 16 | 20 | 24 | 32 | 40 | 48 | 64;

type SpacerProps = {
  size?: SpacerSize;
  horizontal?: boolean;
};

export function Spacer({ size = 16, horizontal = false }: SpacerProps) {
  const theme = useAppTheme();

  return (
    <View
      style={{
        width: horizontal ? theme.spacing[size] : 0,
        height: horizontal ? 0 : theme.spacing[size],
      }}
    />
  );
}
