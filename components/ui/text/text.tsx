import { Text } from "react-native";

import { useTheme } from "@/lib/design/ThemeProvider";

export function AppText({ children, variant = "body", color }) {
  const theme = useTheme();

  const sizeMap = {
    title: 24,
    subtitle: 18,
    body: 16,
    caption: 12,
  };

  return (
    <Text
      style={{
        fontSize: sizeMap[variant],

        color: color || theme.colors.text,

        fontFamily: theme.typography.fonts.regular,
      }}
    >
      {children}
    </Text>
  );
}
