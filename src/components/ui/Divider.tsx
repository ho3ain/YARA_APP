import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";

type DividerProps = {
  vertical?: boolean;
  spacing?: number;
  style?: StyleProp<ViewStyle>;
};

export function Divider({
  vertical = false,
  spacing = 0,
  style,
}: DividerProps) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.border.primary,
          marginVertical: vertical ? 0 : spacing,
          marginHorizontal: vertical ? spacing : 0,
          width: vertical ? 1 : "100%",
          height: vertical ? "100%" : 1,
        },
        style,
      ]}
    />
  );
}
