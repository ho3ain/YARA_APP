import { AnimatedStateSurface } from "@/src/components/motion/AnimatedStateSurface";
import { softSurfaceShadow } from "@/src/theme/surfaceShadow";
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
  appearance?: "default" | "hub";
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
  appearance = "default",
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
    <View
      style={[
        {
          flexDirection: "row-reverse",
          alignItems: "center",
          gap: theme.spacing.sm,
        },
        containerStyle,
      ]}
    >
      <AnimatedStateSurface
        active={focused && appearance === "hub"}
        inactiveColor={theme.colors.background.surface}
        activeColor={
          appearance === "hub"
            ? theme.colors.action.primarySoft
            : theme.colors.background.surface
        }
        emphasizeShadow={appearance === "hub"}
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
          appearance === "hub" && {
            minHeight: 60,
            borderWidth: 0,
            borderRadius: theme.radius.lg,
            ...softSurfaceShadow(theme),
            shadowColor: theme.colors.action.primary,
            shadowOffset: { width: 0, height: theme.spacing.xs },
            shadowRadius: theme.spacing.md,
          },
        ]}
      >
        <AppIcon
          name="Search"
          size={theme.icons.sm}
          color={
            focused ? theme.colors.action.primary : theme.colors.text.tertiary
          }
        />
        <TextInput
          {...props}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.text.tertiary}
          multiline={false}
          scrollEnabled={false}
          numberOfLines={1}
          textAlignVertical="center"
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
            textAlignVertical: "center",
            paddingVertical: 0,
            paddingHorizontal: 0,
            margin: 0,
            height: "100%",
            includeFontPadding: false,
            ...(appearance === "hub"
              ? { outlineWidth: 0, outlineStyle: "solid" }
              : {}),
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
            <AppIcon
              name="CircleX"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
          </Pressable>
        ) : null}
      </AnimatedStateSurface>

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
