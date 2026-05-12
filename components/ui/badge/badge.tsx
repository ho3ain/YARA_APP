import { useTheme } from "@/lib/design/ThemeProvider";
import { Text, View } from "react-native";

export function Badge({ label }) {
  const theme = useTheme();

  return (
    <View
      style={{
        backgroundColor: theme.colors.primary,
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 4,
        borderRadius: theme.radius.full,
      }}
    >
      <Text style={{ color: "#fff" }}>{label}</Text>
    </View>
  );
}
