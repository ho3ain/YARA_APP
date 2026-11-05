/**
 * CareNotificationSettingsScreen — two-level notification settings for the
 * Care Circle (spec §5 page 8):
 *   1) Global channels (the account's real notification preferences).
 *   2) Per-relationship: lifecycle events (invitation accepted, task
 *      assigned/completed, relationship ended) are explained here, and each
 *      relationship's own controls live on its detail screen — the server
 *      has no per-relationship mute, so this screen does not pretend one
 *      exists; it routes the patient to the place that truly controls it
 *      (permissions / revoke), which is also where such an event stops.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useConnections } from "../hooks/useConnections";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.NotificationSettings">;

const LIFECYCLE_EVENTS = [
  "پذیرفته یا رد شدن دعوت همراهی",
  "واگذاری یا انجام یک وظیفهٔ مراقبتی",
  "تغییر مجوزهای دسترسی شما",
  "پایان یک رابطهٔ مراقبتی",
];

export function CareNotificationSettingsScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const connections = useConnections({ type: "caregiver" });

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="تنظیمات اعلان حلقهٔ مراقبت" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="headingSm" weight="bold">
          رویدادهای حلقهٔ مراقبت
        </AppText>
        <AppText variant="bodySm" color="secondary" style={styles.body}>
          این رویدادها داخل خود برنامه اطلاع‌رسانی می‌شوند و هرگز شامل نام
          دارو یا دادهٔ سلامت نیستند:
        </AppText>
        {LIFECYCLE_EVENTS.map((e) => (
          <AppText key={e} variant="bodySm" color="secondary">
            • {e}
          </AppText>
        ))}

        <AppText variant="headingSm" weight="bold" style={styles.section}>
          کانال‌های کلی اعلان
        </AppText>
        <AppText variant="bodySm" color="secondary" style={styles.body}>
          کانال‌های کلی (پوش، ایمیل، پیامک) از «پروفایل ← تنظیمات ← اعلان‌ها»
          مدیریت می‌شوند و روی همهٔ اعلان‌های حساب اثر می‌گذارند.
        </AppText>

        <AppText variant="headingSm" weight="bold" style={styles.section}>
          برای هر رابطه
        </AppText>
        <AppText variant="bodySm" color="secondary" style={styles.body}>
          کنترل هر رابطه روی صفحهٔ جزئیات همان اتصال است: تغییر مجوزها یا
          پایان رابطه، رویدادهای آن رابطه را هم متوقف می‌کند.
        </AppText>
        {connections.isPending ? (
          <LoadingState message="در حال بارگذاری رابطه‌ها…" />
        ) : connections.isError ? (
          <ErrorState message="بارگذاری رابطه‌ها انجام نشد." onRetry={() => void connections.refetch()} />
        ) : (
          (connections.data?.items ?? []).map((c) => (
            <Pressable
              key={c.id}
              style={styles.linkRow}
              onPress={() =>
                navigation.navigate(Routes.CareNetwork.Detail, { connectionId: c.id })
              }
            >
              <AppText variant="bodyMd">
                رابطهٔ مراقبتی ({c.status === "active" ? "فعال" : "پایان‌یافته"})
              </AppText>
              <AppText variant="captionSm" color="secondary">
                مدیریت مجوزها و پایان رابطه
              </AppText>
            </Pressable>
          ))
        )}
        <View style={styles.spacer} />
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[8] },
    body: { lineHeight: 22 },
    section: { marginTop: theme.spacing[16] },
    linkRow: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
      gap: theme.spacing[2],
    },
    spacer: { height: theme.spacing[24] },
  });
}
