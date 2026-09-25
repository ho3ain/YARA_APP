/**
 * CountdownTimer — Phase 2 v3.
 *
 * Shows time remaining (MM:SS) until expires_at.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { formatCountdown, useConnectionCountdown } from "../hooks/useConnections";

type Props = {
  expiresAt: string | undefined;
};

export function CountdownTimer({ expiresAt }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const seconds = useConnectionCountdown(expiresAt);
  const expiring = seconds <= 60 && seconds > 0;
  const expired = seconds === 0;

  return (
    <View style={[styles.container, expired && styles.expired]}>
      <AppIcon
        name="Clock"
        size={16}
        color={expired ? theme.colors.status.error : expiring ? theme.colors.status.warning : theme.colors.text.tertiary}
      />
      <AppText
        variant="labelMd"
        color={expired ? "error" : expiring ? "warning" : "secondary"}
        style={{ marginStart: theme.spacing.sm }}
      >
        {expired ? "منقضی شده" : `اعتبار: ${formatCountdown(seconds)}`}
      </AppText>
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 6,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.full,
      alignSelf: "center",
    },
    expired: {
      backgroundColor: theme.colors.status.errorSoft,
    },
  });
