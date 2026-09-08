/**
 * ConnectionListItem — Phase 2 v3.
 *
 * Row in the Care Network list.
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ConnectionTypeBadge } from "./ConnectionTypeBadge";
import { CONNECTION_PERMISSIONS } from "../constants/connectionTypes";
import type { Connection } from "../types/connection.types";

type Props = {
  connection: Connection;
  onPress: () => void;
};

export function ConnectionListItem({ connection, onPress }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const isRevoked = connection.status === "revoked";

  // Find which permissions are granted (against known permission catalog)
  const grantedLabels = connection.permissions
    .map(
      (p) =>
        CONNECTION_PERMISSIONS.find((cp) => cp.id === p)?.label || p,
    )
    .slice(0, 3);

  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.iconBox}>
        <AppIcon
          name="User"
          size={24}
          color={theme.colors.text.primary}
        />
      </View>
      <View style={styles.textCol}>
        <View style={styles.titleRow}>
          <ConnectionTypeBadge type={connection.connection_type} />
          {isRevoked ? (
            <View style={styles.revokedBadge}>
              <AppText variant="captionSm" color="error">
                لغو شده
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText
          variant="bodyMd"
          style={{ marginTop: 6 }}
          numberOfLines={1}
        >
          {grantedLabels.join("، ") || "بدون دسترسی"}
        </AppText>
        {connection.permissions.length > 3 ? (
          <AppText variant="captionMd" color="tertiary">
            +{connection.permissions.length - 3} دسترسی دیگر
          </AppText>
        ) : null}
      </View>
      <AppIcon
        name="ChevronLeft"
        size={20}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.sm,
    },
    iconBox: {
      width: 48,
      height: 48,
      borderRadius: theme.radius["2xl"],
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: {
      flex: 1,
      marginHorizontal: theme.spacing.md,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    revokedBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      backgroundColor: theme.colors.status.errorSoft,
      borderRadius: theme.radius.full,
    },
  });
