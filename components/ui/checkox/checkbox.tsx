import { AppText } from "@/components/ui/text/text";
import { useTheme } from "@/lib/design/ThemeProvider";
import { Pressable, View } from "react-native";
import { styles } from "./checkbox.styles";
import { CheckboxProps } from "./checkbox.types";

export function Checkbox({
  checked = false,
  disabled = false,
  label,
  onChange,
}: CheckboxProps) {
  const theme = useTheme();

  const handlePress = () => {
    if (disabled) return;
    onChange?.(!checked);
  };

  return (
    <Pressable
      onPress={handlePress}
      style={[
        styles.container,
        {
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.primary : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked ? (
          <AppText
            style={{
              color: "#fff",
              fontSize: 12,
              lineHeight: 12,
            }}
          >
            ✓
          </AppText>
        ) : null}
      </View>

      {label ? (
        <View style={{ marginLeft: theme.spacing.sm }}>
          <AppText>{label}</AppText>
        </View>
      ) : null}
    </Pressable>
  );
}
