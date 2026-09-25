/**
 * EmptyState — Phase 1.
 *
 * Display a friendly empty state with icon, title, and optional message.
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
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
};

export function EmptyState({
  title,
  message,
  icon = "Inbox",
  illustration,
  actionLabel,
  onAction,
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
  });
