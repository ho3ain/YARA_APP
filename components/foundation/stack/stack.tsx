import { useTheme } from "@/lib/design/ThemeProvider";
import { View } from "react-native";

import { StackProps } from "./stack.types";

export function Stack({ children, spacing }: StackProps) {
  const theme = useTheme();

  const gap = spacing ?? theme.spacing.md;

  return (
    <View
      style={{
        flexDirection: "column",
        gap,
      }}
    >
      {children}
    </View>
  );
}
