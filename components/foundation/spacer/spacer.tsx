import { useTheme } from "@/lib/design/ThemeProvider";
import { View } from "react-native";

import { SpacerProps } from "./spacer.types";

export function Spacer({ size }: SpacerProps) {
  const theme = useTheme();

  const height = size ?? theme.spacing.md;

  return (
    <View
      style={{
        height,
        width: height,
      }}
    />
  );
}
