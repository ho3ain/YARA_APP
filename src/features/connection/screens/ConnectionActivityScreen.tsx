/**
 * ConnectionActivityScreen — relationship history & access log
 * (spec §5 page 5, backend §10.1 `GET /connections/:id/activity`).
 *
 * Shows lifecycle events only (invitation, acceptance, permission changes,
 * revocation, consent withdrawal) — exactly what the server's audit log
 * stores, with metadata already whitelisted server-side. A non-party gets
 * the server's 403, rendered as an explained denial, never a data leak.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { SalamatError } from "@/src/lib/api/errors";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useConnectionActivity } from "../hooks/useCareTasks";
import { PermissionDeniedState } from "../components/CareContextComponents";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Activity">;
type Route = RouteProp<CareNetworkStackParamList, "CareNetwork.Activity">;

const EVENT_LABELS: Record<string, string> = {
  CONNECTION_REQUEST_CREATED: "دعوت همراهی ساخته شد",
  CONNECTION_REQUEST_REVOKED: "دعوت پس گرفته شد",
  CONNECTION_ACCEPTED: "دعوت پذیرفته و رابطه فعال شد",
  CONNECTION_REJECTED: "دعوت رد شد",
  CONNECTION_PERMISSIONS_UPDATED: "مجوزهای دسترسی تغییر کرد",
  CONNECTION_ACCESS_EXTENDED: "دسترسی تمدید شد",
  CONNECTION_REVOKED: "رابطهٔ مراقبتی پایان یافت",
  RELATIONSHIP_CONSENT_GRANTED: "رضایت رابطه ثبت شد",
  RELATIONSHIP_CONSENT_WITHDRAWN: "رضایت رابطه پس گرفته شد",
};

export function ConnectionActivityScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const activity = useConnectionActivity(route.params.connectionId);

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="تاریخچهٔ رابطه و دسترسی" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="bodySm" color="secondary" style={styles.intro}>
          هر تغییری در این رابطهٔ مراقبتی اینجا ثبت می‌شود تا همیشه بدانید چه
          کسی، چه زمانی، چه دسترسی‌ای داشته است.
        </AppText>
        {activity.isPending ? (
          <LoadingState message="در حال بارگذاری تاریخچه…" />
        ) : activity.isError ? (
          activity.error instanceof SalamatError && activity.error.code === "FORBIDDEN" ? (
            <PermissionDeniedState />
          ) : (
            <ErrorState message="بارگذاری تاریخچه انجام نشد." onRetry={() => void activity.refetch()} />
          )
        ) : activity.data.items.length === 0 ? (
          <EmptyState title="هنوز رویدادی ثبت نشده است" message="رویدادهای این رابطهٔ مراقبتی اینجا نمایش داده می‌شود." />
        ) : (
          activity.data.items.map((item, idx) => (
            <View key={`${item.timestamp}-${idx}`} style={styles.row}>
              <View style={styles.dot} />
              <View style={styles.rowText}>
                <AppText variant="bodyMd">
                  {EVENT_LABELS[item.event] ?? item.event}
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  {new Date(item.timestamp).toLocaleString("fa-IR")}
                </AppText>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[12] },
    intro: { lineHeight: 22 },
    row: { flexDirection: "row", gap: theme.spacing[12], alignItems: "flex-start" },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.action.primary,
      marginTop: theme.spacing[4],
    },
    rowText: { flex: 1, gap: theme.spacing[2] },
  });
}
