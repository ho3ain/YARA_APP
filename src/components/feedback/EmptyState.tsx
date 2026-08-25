/**
 * EmptyState — Phase 1.
 *
 * Display a friendly empty state with icon, title, and optional message.
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";

type Props = {
  title: string;
  message?: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({
  title,
  message,
  icon = "Inbox",
  actionLabel,
  onAction,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.iconBox}>
        <AppIcon
          name={icon}
          size={48}
          color={theme.colors.text.tertiary}
        />
      </View>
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
          <AppText
            variant="labelMd"
            color="primary"
            onPress={onAction}
          >
            {actionLabel}
          </AppText>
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
      paddingVertical: 48,
      paddingHorizontal: 24,
    },
    iconBox: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
  });
