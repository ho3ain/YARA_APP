/**
 * AppointmentManagementHubScreen — مرکز مدیریت نوبت‌ها
 *
 * Scaffolding & Header structure for appointment management.
 */

import React from "react";
import { StyleSheet, View, ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Card } from "@/src/components/cards/Card";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";

export function AppointmentManagementHubScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <SettingsHeader
        title="مرکز مدیریت نوبت‌ها"
        onBack={() => {
          haptics.selection();
          navigation.goBack();
        }}
      />

      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Description Banner */}
        <View style={styles.introBanner}>
          <View style={styles.introIconBox}>
            <AppIcon name="CalendarClock" size={20} color={theme.colors.action.primary} />
          </View>
          <View style={styles.introTextWrap}>
            <AppText variant="bodyMd" weight="bold" color="primary">
              مدیریت و پیگیری نوبت‌های پزشکی
            </AppText>
            <AppText variant="captionSm" color="secondary" style={styles.introSubtext}>
              مشاهده سوابق ویزیت‌ها، نوبت‌های پیش‌رو و امکان مدیریت و زمان‌بندی جلسات درمانی
            </AppText>
          </View>
        </View>

        {/* Filter Pills Skeleton */}
        <View style={styles.filterPillsRow}>
          <View style={[styles.filterPill, styles.filterPillActive]}>
            <AppText variant="captionSm" weight="bold" style={styles.filterPillTextActive}>
              نوبت‌های پیش‌رو
            </AppText>
          </View>
          <View style={styles.filterPill}>
            <AppText variant="captionSm" color="secondary">
              سوابق و گذشته
            </AppText>
          </View>
          <View style={styles.filterPill}>
            <AppText variant="captionSm" color="secondary">
              لغوشده
            </AppText>
          </View>
        </View>

        {/* Main Skeleton Placeholder Card */}
        <Card variant="default" padding="lg" style={styles.placeholderCard}>
          <View style={styles.placeholderIconOuter}>
            <View style={styles.placeholderIconInner}>
              <AppIcon name="Calendar" size={32} color={theme.colors.action.primary} />
            </View>
          </View>

          <AppText variant="bodyLg" weight="bold" color="primary" align="center" style={styles.placeholderTitle}>
            مرکز مدیریت نوبت‌ها در حال راه‌اندازی است
          </AppText>

          <AppText variant="captionMd" color="secondary" align="center" style={styles.placeholderSubtitle}>
            امکانات پیشرفته پیگیری نوبت‌ها، تغییر زمان و پرونده جلسات درمانی به‌زودی در این بخش فعال خواهد شد.
          </AppText>
        </Card>
      </ScrollView>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    scrollContent: {
      padding: 16,
      gap: 16,
      paddingBottom: 32,
    },
    introBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 14,
      gap: 12,
    },
    introIconBox: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.colors.action.primary + "14",
      alignItems: "center",
      justifyContent: "center",
    },
    introTextWrap: {
      flex: 1,
      alignItems: "flex-end",
    },
    introSubtext: {
      marginTop: 2,
      textAlign: "right",
      lineHeight: 18,
    },
    filterPillsRow: {
      flexDirection: "row-reverse",
      gap: 8,
    },
    filterPill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    filterPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    filterPillTextActive: {
      color: "#FFFFFF",
    },
    placeholderCard: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 36,
      paddingHorizontal: 20,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginTop: 8,
    },
    placeholderIconOuter: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: theme.colors.action.primary + "12",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    placeholderIconInner: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.colors.action.primary + "20",
      alignItems: "center",
      justifyContent: "center",
    },
    placeholderTitle: {
      marginBottom: 8,
    },
    placeholderSubtitle: {
      lineHeight: 22,
      maxWidth: 280,
    },
  });
}
