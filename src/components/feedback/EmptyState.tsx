/**
 * EmptyState — Phase 1.
 *
 * Display a friendly empty state with icon, title, and optional message.
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Illustration, type IllustrationName } from "@/src/components/illustration";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";

type Props = {
  title: string;
  message?: string;
  icon?: IconName;
  /**
   * P3-18 — render the canonical illustration scene instead of the small
   * icon box. Prefer this on full-section/screen empties; keep `icon` for
   * compact in-flow states. Decorative by default (the title carries the
   * meaning for screen readers).
   */
  illustration?: IllustrationName;
  actionLabel?: string;
  onAction?: () => void;
  /**
   * §16/A — a SECOND path for empty states where the primary CTA is not the
   * user's only real option (e.g. "add a plan" vs "go back to today").
   * Rendered as a quiet text link under the primary CTA; wired only where an
   * in-app destination genuinely exists — never as decoration.
   */
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
};

export function EmptyState({
  title,
  message,
  icon = "Inbox",
  illustration,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      {illustration ? (
        <Illustration name={illustration} size="md" />
      ) : (
        <View style={styles.iconBox}>
          <AppIcon
            name={icon}
            size={32}
            color={theme.colors.action.primary}
          />
        </View>
      )}
      <Spacer size={16} />
      <AppText variant="headingSm" align="center">
        {title}
      </AppText>
      {message ? (
        <>
          <Spacer size={8} />
          <AppText
            variant="bodySm"
            color="secondary"
            align="center"
            style={{ maxWidth: 280 }}
          >
            {message}
          </AppText>
        </>
      ) : null}
      {actionLabel && onAction ? (
        <>
          <Spacer size={16} />
          {/* Canonical CTA (Phase 2): a ghost Button instead of a bare text
              pressable, so the action has a real touch target. */}
          <Button title={actionLabel} variant="ghost" size="sm" onPress={onAction} />
        </>
      ) : null}
      {secondaryActionLabel && onSecondaryAction ? (
        <>
          <Spacer size={8} />
          <Pressable
            onPress={onSecondaryAction}
            hitSlop={8}
            style={({ pressed }) => [styles.secondaryAction, pressed && { opacity: theme.motion.pressed.opacity }]}
            accessibilityRole="button"
            accessibilityLabel={secondaryActionLabel}
          >
            <AppText variant="bodySm" style={{ color: theme.colors.action.primary }}>
              {secondaryActionLabel}
            </AppText>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing["5xl"],
      paddingHorizontal: theme.spacing.xxl,
    },
    iconBox: {
      width: 72,
      height: 72,
      borderRadius: theme.radius.xl,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    // §16/A — the quiet second path: readable text at the standard touch-target
    // minimum, centered under the primary CTA (RTL-safe: plain centering).
    secondaryAction: {
      minHeight: theme.accessibility.touchTarget,
      paddingHorizontal: theme.spacing.md,
      alignItems: "center",
      justifyContent: "center",
    },
  });
