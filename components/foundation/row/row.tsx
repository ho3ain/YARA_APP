import { useTheme } from "@/lib/design/ThemeProvider";
import { View } from "react-native";

import { RowProps } from "./row.types";

export function Row({
  children,
  spacing,
  align = "center",
  justify = "flex-start",
}: RowProps) {
  const theme = useTheme();

  const gap = spacing ?? theme.spacing.md;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: align,
        justifyContent: justify,
        gap,
      }}
    >
      {children}
    </View>
  );
}
