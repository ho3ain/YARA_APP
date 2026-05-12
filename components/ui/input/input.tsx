import { Text, TextInput, View } from "react-native";

import { useTheme } from "@/lib/design/ThemeProvider";

export function Input({ label, error, helperText, ...props }) {
  const theme = useTheme();

  return (
    <View>
      {label && <Text>{label}</Text>}

      <TextInput
        {...props}
        style={{
          borderWidth: 1,

          borderColor: error ? theme.colors.danger : "#ccc",

          padding: 14,

          borderRadius: theme.radius.md,
        }}
      />

      {error && (
        <Text
          style={{
            color: theme.colors.danger,
          }}
        >
          {error}
        </Text>
      )}

      {!error && helperText && <Text>{helperText}</Text>}
    </View>
  );
}
