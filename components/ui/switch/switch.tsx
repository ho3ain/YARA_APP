import { useTheme } from "@/lib/design/ThemeProvider";
import { Switch as RNSwitch } from "react-native";

export function Switch({ value, onChange }) {
  const theme = useTheme();

  return (
    <RNSwitch
      value={value}
      onValueChange={onChange}
      trackColor={{
        true: theme.colors.primary,
        false: "#ccc",
      }}
    />
  );
}
