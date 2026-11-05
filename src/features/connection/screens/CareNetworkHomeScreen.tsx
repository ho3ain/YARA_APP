/**
 * CareNetworkHomeScreen — شبکه مراقبت.
 *
 * Opens straight on your people — no marketing hero. Section captions match
 * the profile page (small tertiary label, right-aligned). Member cards sit
 * on a soft tinted surface with the avatar on the right; quick actions are
 * three-per-row tiles on a brand band; and the page CTAs close the page,
 * «افزودن مراقب» last — the wizard's primary-button language. A patient who
 * also cares for others gets «از دیگران مراقبت کن» into the companion door
 * instead of a raw "enter code" button.
 */

import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { navigationRef, Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useConnections } from "../hooks/useConnections";
import { ConnectionListItem } from "../components/ConnectionListItem";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Home">;

function SectionTitle({ children }: { children: string }) {
  const theme = useAppTheme();
  return (
    <AppText
      variant="labelSm"
      color="tertiary"
      align="right"
      accessibilityRole="header"
      style={{ marginBottom: theme.spacing[12] }}
    >
      {children}
    </AppText>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: "ListChecks" | "CalendarDays" | "ArrowLeftRight" | "FileText" | "Bell";
  label: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
    >
      <View style={styles.tileIcon}>
        <AppIcon name={icon} size={22} color={theme.colors.action.primaryDark} />
      </View>
      <AppText variant="bodySm" weight="bold" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

export function CareNetworkHomeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const accountInfo = useAccountStore((s) => s.accountInfo);

  const { data, isLoading, isError, refetch } = useConnections();
  const connections = useMemo(() => data?.items ?? [], [data]);

  const isPatient = accountInfo?.role === "patient";

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="شبکه مراقبت" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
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
            {connections.map((conn) => (
              <View key={conn.id} style={styles.cardGap}>
                <ConnectionListItem
                  connection={conn}
                  onPress={() =>
                    navigation.navigate(Routes.CareNetwork.Detail, {
                      connectionId: conn.id,
                    })
                  }
                />
              </View>
            ))}

            {isPatient ? (
              <>
                <Spacer size={24} />
                <SectionTitle>دسترسی سریع</SectionTitle>
                <View style={styles.band}>
                  <View style={styles.tiles}>
                    <QuickAction
                      icon="ListChecks"
                      label="وظایف مراقبتی"
                      onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
                    />
                    <QuickAction
                      icon="CalendarDays"
                      label="تقویم مشترک"
                      onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
                    />
                    <QuickAction
                      icon="ArrowLeftRight"
                      label="انتقال مسئولیت"
                      onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
                    />
                    <QuickAction
                      icon="FileText"
                      label="گزارش مراقبت"
                      onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
                    />
                    <QuickAction
                      icon="Bell"
                      label="تنظیمات اعلان"
                      onPress={() => navigation.navigate(Routes.CareNetwork.NotificationSettings)}
                    />
                  </View>
                </View>
              </>
            ) : null}
          </>
        )}

        <Spacer size={24} />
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
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[32], flexGrow: 1 },
    cardGap: { marginBottom: theme.spacing[12] },
    bottomActions: { gap: theme.spacing[12] },
    band: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.xl,
      padding: theme.spacing[12],
    },
    tiles: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[12],
    },
    tile: {
      width: "31%",
      flexGrow: 1,
      minHeight: 96,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      paddingVertical: theme.spacing[12],
      paddingHorizontal: theme.spacing.xs,
    },
    tilePressed: { backgroundColor: theme.colors.action.primaryFaint },
    tileIcon: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
  });
