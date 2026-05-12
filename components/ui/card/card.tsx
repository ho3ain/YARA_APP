import { useTheme } from "@/lib/design/ThemeProvider";
import { View } from "react-native";

export function Card({ children }) {
  const theme = useTheme();

  return (
    <View
      style={{
        backgroundColor: theme.colors.white,
        padding: theme.spacing.lg,
        borderRadius: theme.radius.md,
        ...theme.shadows.card,
      }}
    >
      {children}
    </View>
  );
}
