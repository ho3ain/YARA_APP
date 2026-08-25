import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ScreenProps = {
  children: React.ReactNode;

  /** Use ScrollView for content that may exceed the viewport. */
  scrollable?: boolean;

  /** When true, content avoids the keyboard. Default: true. */
  keyboardAvoiding?: boolean;

  /** Hide the status bar inset. Default: false. */
  noTopInset?: boolean;

  /** Custom style for the outer container. */
  style?: StyleProp<ViewStyle>;

  /** Padding for the content area. Default: theme.spacing.lg. */
  contentPadding?: number;
};

export function Screen({
  children,
  scrollable = false,
  keyboardAvoiding = true,
  noTopInset = false,
  style,
  contentPadding,
}: ScreenProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const padding = contentPadding ?? theme.spacing.lg;
  const safeEdges: readonly ("top" | "bottom" | "left" | "right")[] = noTopInset
    ? ["left", "right"]
    : ["top", "left", "right"];

  const Container = scrollable ? ScrollView : View;
  const containerProps = scrollable
    ? {
        contentContainerStyle: [
          styles.scrollContent,
          { padding: padding },
          style,
        ],
        showsVerticalScrollIndicator: false,
        keyboardShouldPersistTaps: "handled" as const,
      }
    : { style: [styles.content, { padding }, style] };

  return (
    <SafeAreaView
      edges={safeEdges}
      style={[styles.safeArea, { backgroundColor: theme.colors.background.primary }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        enabled={keyboardAvoiding}
      >
        <Container {...containerProps}>{children}</Container>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(_theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    flex: {
      flex: 1,
    },
    content: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
    },
  });
}
