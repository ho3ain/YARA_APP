import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import type { Edge } from "react-native-safe-area-context";
import type { StyleProp, ViewStyle } from "react-native";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControlProps,
  ScrollView,
  StatusBar,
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

  /** Drop the top safe-area inset (full-bleed headers handle it themselves). */
  noTopInset?: boolean;

  /** Override the safe-area edges. Default: top + left + right. */
  edges?: readonly Edge[];

  /** Horizontal/vertical padding for the content. Default: `spacing.lg`. Pass 0 for full-bleed. */
  contentPadding?: number;

  /** Extra styles for the ScrollView's content container (scrollable mode). */
  contentContainerStyle?: StyleProp<ViewStyle>;

  /** Pull-to-refresh control rendered by the caller (`<RefreshControl … />`). */
  refreshControl?: React.ReactElement<RefreshControlProps>;

  /**
   * Persistent content below the scroll area (e.g. a wizard action bar).
   * Rendered outside the scroll container so it never scrolls away.
   */
  footer?: React.ReactNode;

  /** Status-bar styling for screens that own it. Default follows the theme. */
  statusBarStyle?: "light-content" | "dark-content";

  /**
   * Colour of the status-bar inset strip only (and the Android status bar).
   *
   * Screen owns the safe area, so a screen whose top surface is a coloured
   * band (the wave headers) cannot paint that strip itself without importing
   * safe-area context — which the guardrails reserve for this file. Passing
   * the band's own start colour here removes the seam between the inset and
   * the header under it. Omitted = the page background, as before.
   */
  topInsetColor?: string;

  style?: StyleProp<ViewStyle>;
};

/**
 * Screen — the canonical application screen shell (Phase 2).
 *
 * One component owns the concerns every screen shares: safe-area edges,
 * status-bar contrast, keyboard avoidance and the scroll/container decision.
 * Application screens must not hand-roll `SafeAreaView` stacks (enforced by
 * guardrails); screens with genuinely different chrome (dashboards with
 * sticky footers, wizard layouts) compose this component via its explicit
 * capabilities (`footer`, `noTopInset`, `edges`, …) instead of bypassing it.
 */
export function Screen({
  children,
  scrollable = false,
  keyboardAvoiding = true,
  noTopInset = false,
  edges,
  contentPadding,
  contentContainerStyle,
  refreshControl,
  footer,
  statusBarStyle,
  topInsetColor,
  style,
}: ScreenProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const padding = contentPadding ?? theme.spacing.lg;
  // P4-28 — readable measure on tablets (no-op on phones: the container is
  // narrower than the cap, so it simply fills). Pure CSS centering — no JS
  // window measurement, no re-renders on rotation.
  const responsiveStyle = {
    width: "100%" as const,
    maxWidth: theme.layout.contentMaxWidth,
    alignSelf: "center" as const,
  };
  const safeEdges: readonly Edge[] = edges ?? (noTopInset ? ["left", "right"] : ["top", "left", "right"]);
  const barStyle = statusBarStyle ?? (theme.isDark ? "light-content" : "dark-content");
  // The inset strip is the band's colour; the body below stays the page colour.
  const insetColor = topInsetColor ?? theme.colors.background.primary;

  const Container = scrollable ? ScrollView : View;
  const containerProps = scrollable
    ? {
        contentContainerStyle: [styles.scrollContent, { padding: padding }, responsiveStyle, contentContainerStyle, style],
        showsVerticalScrollIndicator: false,
        keyboardShouldPersistTaps: "handled" as const,
        refreshControl,
      }
    : { style: [styles.content, { padding }, responsiveStyle, style] };

  return (
    <SafeAreaView
      edges={safeEdges}
      style={[styles.safeArea, { backgroundColor: insetColor }]}
    >
      <StatusBar barStyle={barStyle} backgroundColor={insetColor} />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.colors.background.primary }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        enabled={keyboardAvoiding}
      >
        <Container {...containerProps}>{children}</Container>
        {footer ? (
          <View style={[styles.footer, responsiveStyle]}>{footer}</View>
        ) : null}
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
    footer: {
      flexShrink: 0,
    },
  });
}
