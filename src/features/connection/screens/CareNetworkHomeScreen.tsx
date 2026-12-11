/**
 * CareNetworkHomeScreen — شبکه مراقبت.
 *
 * Member list in grouped card with subtle dividers, access tier chips,
 * and profile-style «اقدامات» action rows.
 */

import React, { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/src/components/layout/Screen";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { navigationRef, Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useConnections } from "../hooks/useConnections";
import { ConnectionListItem } from "../components/ConnectionListItem";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Home">;

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

function SectionTitle({ children }: { children: string }) {
  const theme = useAppTheme();
  return (
    <AppText
      variant="labelSm"
      color="tertiary"
      align="right"
      accessibilityRole="header"
      style={{ marginBottom: theme.spacing.sm, paddingHorizontal: theme.spacing.xs }}
    >
      {children}
    </AppText>
  );
}

export function CareNetworkHomeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeInsets();
  const accountInfo = useAccountStore((s) => s.accountInfo);

  const { data, isLoading, isError, refetch } = useConnections();
  const connections = useMemo(() => data?.items ?? [], [data]);

  const isPatient = accountInfo?.role === "patient";

  const safeBottomPadding = Math.max(insets.bottom, 24) + theme.spacing["3xl"];

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="شبکه مراقبت" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: safeBottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <LoadingState message="در حال بارگذاری..." />
        ) : isError ? (
          <ErrorState message="خطا در بارگذاری ارتباط‌ها" onRetry={refetch} />
        ) : connections.length === 0 ? (
          <EmptyState
            illustration="connect"
            title="هنوز ارتباطی ندارید"
            message={
              isPatient
                ? "برای شروع، یک مراقب اضافه کنید."
                : "برای شروع، یک کد یا QR از بیمار دریافت کنید."
            }
          />
        ) : (
          <>
            <SectionTitle>{isPatient ? "مراقبان شما" : "افراد تحت مراقبت"}</SectionTitle>
            <View style={styles.connectionsListContainer}>
              {connections.map((conn, idx) => (
                <ConnectionListItem
                  key={conn.id}
                  connection={conn}
                  isLast={idx === connections.length - 1}
                  onPress={() =>
                    navigation.navigate(Routes.CareNetwork.Detail, {
                      connectionId: conn.id,
                    })
                  }
                />
              ))}
            </View>

            {isPatient ? (
              <>
                <Spacer size={24} />
                <ProfileGroup title="اقدامات" testID="care-network-actions">
                  <ProfileEntryRow
                    compact
                    icon="ListChecks"
                    title="وظایف مراقبتی"
                    onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
                  />
                  <ProfileEntryRow
                    compact
                    icon="CalendarDays"
                    title="تقویم مشترک"
                    onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
                  />
                  <ProfileEntryRow
                    compact
                    icon="ArrowLeftRight"
                    title="انتقال مسئولیت"
                    onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
                  />
                  <ProfileEntryRow
                    compact
                    icon="FileText"
                    title="گزارش مراقبت"
                    onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
                  />
                  <ProfileEntryRow
                    compact
                    icon="Bell"
                    title="تنظیمات اعلان"
                    onPress={() => navigation.navigate(Routes.CareNetwork.NotificationSettings)}
                  />
                </ProfileGroup>
              </>
            ) : null}
          </>
        )}

        <Spacer size={28} />
        <View style={styles.bottomActions}>
          {isPatient ? (
            <>
              <Button
                title="از دیگران مراقبت کن"
                onPress={() =>
                  navigationRef.navigate(Routes.Root.Companion, {
                    screen: Routes.Companion.People,
                  })
                }
                variant="outline"
                fullWidth
                size="lg"
                leftIcon="HeartHandshake"
                accessibilityHint="ورود به فضای مراقبت از دیگران"
              />
              <Button
                title="افزودن مراقب"
                onPress={() => navigation.navigate(Routes.CareNetwork.Permissions)}
                fullWidth
                size="lg"
                leftIcon="UserPlus"
              />
            </>
          ) : (
            <Button
              title="اتصال به بیمار"
              onPress={() => navigation.navigate(Routes.CareNetwork.EnterCode)}
              fullWidth
              size="lg"
              leftIcon="Keyboard"
            />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      flexGrow: 1,
    },
    connectionsListContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    bottomActions: {
      gap: theme.spacing[12],
    },
  });
