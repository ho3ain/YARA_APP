import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useState } from "react";
import type { StyleProp, TextInputProps, ViewStyle } from "react-native";
import { Pressable, TextInput, View } from "react-native";
import { AppIcon } from "./AppIcon";
import { AppText } from "./AppText";

type SearchFieldProps = TextInputProps & {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Called by the trailing cancel affordance when the host screen owns one. */
  onCancel?: () => void;
  cancelLabel?: string;
  /** Smaller search text for compact selectors; defaults to the shared body size. */
  inputSize?: "sm" | "md";
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * SearchField — the canonical search input (Phase 3).
 *
 * One composed search control for the app: search glyph, token-styled focus
 * ring, and a clear (and optional cancel) affordance. Replaces the per-screen
 * hand-rolled search bars so search reads as one family everywhere.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder = "جستجو...",
  onCancel,
  cancelLabel = "انصراف",
  inputSize = "md",
  containerStyle,
  onFocus,
  onBlur,
  ...props
}: SearchFieldProps) {
  const theme = useAppTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = focused
    ? theme.colors.border.focus
    : theme.colors.border.primary;

  return (
    <View style={[{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm }, containerStyle]}>
      <View
        style={[
          {
            flex: 1,
            flexDirection: "row-reverse",
            alignItems: "center",
            minHeight: 48,
            borderRadius: theme.radius.md,
            borderWidth: 1,
            borderColor,
            backgroundColor: theme.colors.background.surface,
            paddingHorizontal: theme.spacing.md,
            gap: theme.spacing.sm,
          },
        ]}
      >
        <AppIcon
          name="Search"
          size={theme.icons.sm}
          color={focused ? theme.colors.action.primary : theme.colors.text.tertiary}
        />
        <TextInput
          {...props}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.text.tertiary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={{
            flex: 1,
            color: theme.colors.text.primary,
            fontFamily: theme.typography.fontFamily.persian,
            fontSize: theme.typography.body[inputSize].fontSize,
            textAlign: "right",
            paddingVertical: theme.spacing.sm,
          }}
        />
        {value.length > 0 ? (
          <Pressable
            onPress={() => onChangeText("")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="پاک کردن جستجو"
            style={{
              minWidth: theme.accessibility.touchTarget,
              minHeight: theme.accessibility.touchTarget,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppIcon name="CircleX" size={theme.icons.sm} color={theme.colors.text.tertiary} />
          </Pressable>
        ) : null}
      </View>

      {onCancel ? (
        <Pressable
          onPress={onCancel}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
        >
          <AppText variant="bodyMd" color="primary">
            {cancelLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
