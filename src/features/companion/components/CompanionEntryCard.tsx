/**
 * CompanionEntryCard — Today's door into companion mode (spec §3).
 *
 * Rendered only when this account actually supports at least one person
 * (an accepted connection where the account is the acceptor). It is a door,
 * not a fifth tab: tapping enters `Root.Companion`. When the query fails or
 * the user supports nobody, the card simply does not exist — Today never
 * shows a dead promise.
 */

import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useConnections } from "@/src/features/connection/hooks/useConnections";

export function CompanionEntryCard() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);
  const connections = useConnections({ type: "caregiver" });

  const supported = (connections.data?.items ?? []).filter(
    (c) => c.acceptor_account_id === myUserId && c.status === "active",
  );
  if (supported.length === 0) return null;

  return (
    <Pressable
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.background.secondary,
          borderColor: theme.colors.border.primary,
        },
      ]}
      onPress={() =>
        navigationRef.navigate(Routes.Root.Companion, {
          screen: Routes.Companion.People,
        } as never)
      }
      accessibilityRole="button"
      accessibilityLabel="مراقبت از دیگران"
    >
      <AppIcon name="HeartHandshake" size={22} color={theme.colors.action.primary} />
      <AppText variant="bodyMd" weight="medium" style={styles.text}>
        مراقبت از دیگران
      </AppText>
      <AppText variant="captionSm" color="secondary">
        {supported.length} نفر
      </AppText>
    </Pressable>
  );
}

type AppTheme = ReturnType<typeof useAppTheme>;

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[8],
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[8],
      marginHorizontal: theme.spacing[16],
      marginTop: theme.spacing[8],
    },
    text: { flex: 1 },
  });
}
