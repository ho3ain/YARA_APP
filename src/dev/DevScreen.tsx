import React from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { useThemeMode } from "@/src/theme/useThemeMode";

export function DevScreen() {
  const theme = useAppTheme();
  const { toggleThemeMode, resolvedMode } = useThemeMode();

  const colors = theme.colors;
  const spacing = theme.spacing ?? {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  };

  const radius = theme.radius ?? {
    sm: 8,
    md: 12,
    lg: 16,
    full: 999,
  };

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: colors.background.primary,
      }}
      contentContainerStyle={{
        padding: spacing.lg,
      }}
    >
      <Text
        style={{
          color: colors.text.primary,
          fontSize: 28,
          fontWeight: "700",
          marginBottom: spacing.lg,
        }}
      >
        Design System Playground
      </Text>

      <Pressable
        onPress={toggleThemeMode}
        style={{
          backgroundColor: colors.action.primary,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          borderRadius: radius.md,
          alignItems: "center",
          marginBottom: spacing.xl,
        }}
      >
        <Text
          style={{
            color: colors.text.inverse ?? "#FFFFFF",
            fontSize: 16,
            fontWeight: "600",
          }}
        >
          Toggle Theme ({resolvedMode})
        </Text>
      </Pressable>

      <View
        style={{
          height: 1,
          backgroundColor: colors.border.primary,
          marginBottom: spacing.xl,
        }}
      />

      <Text
        style={{
          color: colors.text.primary,
          fontSize: 22,
          fontWeight: "700",
          marginBottom: spacing.md,
        }}
      >
        Buttons
      </Text>

      <Pressable
        style={{
          backgroundColor: colors.action.primary,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          borderRadius: radius.md,
          alignItems: "center",
          marginBottom: spacing.sm,
        }}
      >
        <Text
          style={{
            color: colors.text.inverse ?? "#FFFFFF",
            fontWeight: "600",
          }}
        >
          Primary Button
        </Text>
      </Pressable>

      <Pressable
        style={{
          backgroundColor: colors.background.surface,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          borderRadius: radius.md,
          alignItems: "center",
          borderWidth: 1,
          borderColor: colors.border.primary,
          marginBottom: spacing.xl,
        }}
      >
        <Text
          style={{
            color: colors.text.primary,
            fontWeight: "600",
          }}
        >
          Secondary Button
        </Text>
      </Pressable>

      <Text
        style={{
          color: colors.text.primary,
          fontSize: 22,
          fontWeight: "700",
          marginBottom: spacing.md,
        }}
      >
        Input
      </Text>

      <TextInput
        placeholder="Type something..."
        placeholderTextColor={colors.text.tertiary ?? "#999999"}
        style={{
          backgroundColor: colors.background.surface,
          color: colors.text.primary,
          borderWidth: 1,
          borderColor: colors.border.primary,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          marginBottom: spacing.xl,
        }}
      />

      <Text
        style={{
          color: colors.text.primary,
          fontSize: 22,
          fontWeight: "700",
          marginBottom: spacing.md,
        }}
      >
        Chips
      </Text>

      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          marginBottom: spacing.xl,
        }}
      >
        {["Success", "Warning", "Error"].map((label) => (
          <View
            key={label}
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderRadius: radius.full,
              backgroundColor: colors.background.surface,
              borderWidth: 1,
              borderColor: colors.border.primary,
            }}
          >
            <Text style={{ color: colors.text.primary }}>{label}</Text>
          </View>
        ))}
      </View>

      <Text
        style={{
          color: colors.text.primary,
          fontSize: 22,
          fontWeight: "700",
          marginBottom: spacing.md,
        }}
      >
        Card
      </Text>

      <View
        style={{
          backgroundColor: colors.background.surface,
          borderRadius: radius.lg,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: colors.border.primary,
          marginBottom: spacing.xl,
        }}
      >
        <Text
          style={{
            color: colors.text.primary,
            fontSize: 16,
            marginBottom: spacing.md,
          }}
        >
          This is a sample card using the app theme.
        </Text>

        <Pressable
          style={{
            backgroundColor: colors.action.primary,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.lg,
            borderRadius: radius.md,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: colors.text.inverse ?? "#FFFFFF",
              fontWeight: "600",
            }}
          >
            Action
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
