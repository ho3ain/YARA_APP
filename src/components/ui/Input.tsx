import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { TextInput, TextInputProps, View } from "react-native";
import { AppText } from "./AppText";

interface Props extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, style, ...props }: Props) {
  const theme = useAppTheme();

  return (
    <View style={{ marginBottom: theme.spacing.md }}>
      {label && (
        <AppText variant="bodySm" weight="medium" style={{ marginBottom: 6 }}>
          {label}
        </AppText>
      )}

      <TextInput
        {...props}
        style={[
          {
            height: 52,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.md,
            borderWidth: 1,
            borderColor: error
              ? theme.colors.status.error
              : theme.colors.border.primary,
            backgroundColor: theme.colors.background.surface,
          },
          style,
        ]}
      />

      {error && (
        <AppText variant="caption" color="error" style={{ marginTop: 4 }}>
          {error}
        </AppText>
      )}
    </View>
  );
}
