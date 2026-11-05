/**
 * CareNetworkHomeScreen — شبکه مراقبت.
 *
 * The patient's support circle at a glance: a warm hero that says who is
 * standing with you, the primary «افزودن مراقب» action (same primary button
 * as the medication wizard), member cards, and quick actions into tasks,
 * the shared calendar, handovers and reports. Header matches the medication
 * selection wizard header so the flow feels like one product.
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
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useConnections } from "../hooks/useConnections";
import { ConnectionListItem } from "../components/ConnectionListItem";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Home">;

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
  const activeCount = useMemo(
    () => connections.filter((c) => c.status !== "revoked").length,
    [connections],
  );

  const isPatient = accountInfo?.role === "patient";

  return (
    <Screen>
      <MedicationSelectionHeader
        title="شبکه مراقبت"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Support hero — who stands with you in this circle. */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <AppIcon name="HeartHandshake" size={30} color={theme.colors.action.primaryDark} />
          </View>
          <View style={styles.heroText}>
            <AppText variant="headingMd" style={{ color: theme.colors.action.primaryDark }}>
              {isPatient ? "تنها نیستید؛ این‌ها کنار شما هستند" : "شما کنار این افراد هستید"}
            </AppText>
            <AppText variant="bodySm" style={{ color: theme.colors.action.primaryDark, marginTop: theme.spacing.xxs }}>
              {activeCount > 0
                ? isPatient
                  ? `${activeCount} نفر در شبکهٔ مراقبت شما هستند و از شما حمایت می‌کنند.`
                  : `شما از ${activeCount} نفر در این شبکه حمایت می‌کنید.`
                : isPatient
                  ? "با افزودن یک مراقب، شبکهٔ حمایت خود را بسازید."
                  : "با کد اتصال بیمار، به شبکهٔ مراقبت او بپیوندید."}
            </AppText>
          </View>
        </View>

        <Spacer size={16} />

        {/* Primary action — same primary button as the medication wizard. */}
        <Button
          title={isPatient ? "افزودن مراقب" : "اتصال به بیمار"}
          onPress={() => {
            if (isPatient) {
              navigation.navigate(Routes.CareNetwork.Permissions);
            } else {
              navigation.navigate(Routes.CareNetwork.EnterCode);
            }
          }}
          fullWidth
          size="lg"
          leftIcon="UserPlus"
        />
        {isPatient ? (
          <>
            <Spacer size={12} />
            <Button
              title="ورود با کد"
              onPress={() => navigation.navigate(Routes.CareNetwork.EnterCode)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="Keyboard"
              accessibilityHint="پذیرش درخواست اتصال دریافتی با کد ۶ رقمی"
            />
          </>
        ) : null}

        <Spacer size={24} />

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
            <AppText variant="headingSm" style={styles.sectionTitle}>
              {isPatient ? "مراقبان شما" : "افراد تحت مراقبت"}
            </AppText>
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
                <AppText variant="headingSm" style={styles.sectionTitle}>
                  دسترسی سریع
                </AppText>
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
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg },
    hero: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.xl,
      padding: theme.spacing[16],
    },
    heroIcon: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    heroText: { flex: 1, minWidth: 0 },
    sectionTitle: { marginBottom: theme.spacing[12] },
    cardGap: { marginBottom: theme.spacing[12] },
    tiles: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[12],
    },
    tile: {
      width: "31%",
      minHeight: 96,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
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
