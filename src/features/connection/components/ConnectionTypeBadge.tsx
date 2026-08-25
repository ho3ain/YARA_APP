/**
 * ConnectionTypeBadge — Phase 2 v3.
 *
 * Visual badge for a connection_type.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { CONNECTION_TYPE_LABELS, type ConnectionType } from "../constants/connectionTypes";

type Props = {
  type: ConnectionType;
  size?: "sm" | "md";
};

export function ConnectionTypeBadge({ type, size = "sm" }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme, size);
  return (
    <View style={styles.badge}>
      <AppText
        variant={size === "sm" ? "captionMd" : "labelMd"}
        color="primary"
      >
        {CONNECTION_TYPE_LABELS[type]}
      </AppText>
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>, size: "sm" | "md") =>
  StyleSheet.create({
    badge: {
      paddingHorizontal: size === "sm" ? 8 : 12,
      paddingVertical: size === "sm" ? 4 : 6,
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.full,
      alignSelf: "flex-start",
    },
  });
