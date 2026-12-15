/**
 * CareNetworkHomeScreen — شبکه مراقبت (Phase 2 v3 Hub).
 *
 * Upgraded, comprehensive Caregiver / Connection module hub featuring:
 * 1. Circular connected caregivers avatar row / carousel (transferred from Profile).
 * 2. 4-metric horizontal stats grid (Active companions, Pending invitations, Near-expiry access, Real backend active care tasks).
 * 3. Categorized Invitations & Requests section (All, Pending, Accepted/Active, Expired, Revoked, Action-Required).
 * 4. Smart "Network Health" actionable triage section (unassigned tasks, expired companion access, confirmation awaiting patient response).
 * 5. Profile-style «اقدامات» quick action rows.
 */

import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/src/components/layout/Screen";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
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
import { toPersianDigits } from "@/src/utils/digits";
import { useConnections } from "../hooks/useConnections";
import { useCareTasks } from "../hooks/useCareTasks";
import { ConnectionListItem } from "../components/ConnectionListItem";
import { getAccessTier } from "../constants/connectionTypes";
import type { Connection } from "../types/connection.types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Home">;

type RequestCategory = "all" | "pending" | "active" | "expired" | "revoked" | "action_required";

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

function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "؟";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`;
}

export function CareNetworkHomeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeInsets();
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const activePerson = useAccountStore((s) => s.activePerson);

  const [selectedCategory, setSelectedCategory] = useState<RequestCategory>("all");

  const { data, isLoading, isError, refetch } = useConnections();
  const connections = useMemo(() => data?.items ?? [], [data]);

  const patientId = selfPatient?.patient_id || activePerson?.id;
  const isPatient = accountInfo?.role === "patient";

  // Real backend Care Tasks query for active/pending tasks
  const { data: careTasksData } = useCareTasks(
    {
      patient_id: patientId,
      status: "pending",
      limit: 100,
    },
    !!patientId && isPatient,
  );

  const careTasks = useMemo(() => careTasksData?.items ?? [], [careTasksData]);

  // Derived metrics
  const activeConnections = useMemo(
    () => connections.filter((c) => c.status === "active"),
    [connections],
  );

  const pendingConnections = useMemo(
    () => connections.filter((c) => c.status === "pending"),
    [connections],
  );

  const nearExpiryConnections = useMemo(
    () =>
      connections.filter((c) => {
        if (c.status !== "active" || !c.expires_at) return false;
        const ms = new Date(c.expires_at).getTime() - Date.now();
        return ms > 0 && ms <= 7 * 24 * 60 * 60 * 1000;
      }),
    [connections],
  );

  const expiredConnections = useMemo(
    () =>
      connections.filter((c) => {
        if (c.status === "expired") return true;
        if (c.status !== "revoked" && c.expires_at && new Date(c.expires_at).getTime() <= Date.now()) {
          return true;
        }
        return false;
      }),
    [connections],
  );

  const revokedConnections = useMemo(
    () => connections.filter((c) => c.status === "revoked"),
    [connections],
  );

  const actionRequiredConnections = useMemo(
    () =>
      connections.filter(
        (c) =>
          c.status === "pending" ||
          nearExpiryConnections.some((n) => n.id === c.id) ||
          expiredConnections.some((e) => e.id === c.id),
      ),
    [connections, nearExpiryConnections, expiredConnections],
  );

  // Filtered connections for Section 3
  const filteredConnections = useMemo(() => {
    switch (selectedCategory) {
      case "pending":
        return pendingConnections;
      case "active":
        return activeConnections;
      case "expired":
        return expiredConnections;
      case "revoked":
        return revokedConnections;
      case "action_required":
        return actionRequiredConnections;
      case "all":
      default:
        return connections;
    }
  }, [
    selectedCategory,
    connections,
    pendingConnections,
    activeConnections,
    expiredConnections,
    revokedConnections,
    actionRequiredConnections,
  ]);

  // Health triage items
  const unassignedTasks = useMemo(
    () => careTasks.filter((t) => !t.assigned_to_user_id),
    [careTasks],
  );

  const awaitingConfirmationTasks = useMemo(
    () =>
      careTasks.filter(
        (t) =>
          t.patient_confirmation_required &&
          t.patient_confirmation_status === "requested",
      ),
    [careTasks],
  );

  const totalHealthAlerts =
    unassignedTasks.length +
    expiredConnections.length +
    awaitingConfirmationTasks.length +
    nearExpiryConnections.length;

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
            {/* ============================================================== */}
            {/* SECTION 1: Connected Caregivers Circular Avatar Carousel       */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <SectionTitle>{isPatient ? "مراقبان شما" : "افراد تحت مراقبت"}</SectionTitle>
                <AppText variant="captionSm" color="tertiary">
                  {toPersianDigits(String(activeConnections.length))} فعال
                </AppText>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.avatarCarousel}
              >
                {/* Circular "افزودن" Button */}
                {isPatient ? (
                  <Pressable
                    style={styles.addAvatarCard}
                    onPress={() => navigation.navigate(Routes.CareNetwork.Permissions)}
                    accessibilityRole="button"
                    accessibilityLabel="افزودن مراقب جدید"
                  >
                    <View style={styles.addAvatarCircle}>
                      <AppIcon name="Plus" size={24} color={theme.colors.action.primary} />
                    </View>
                    <AppText variant="labelSm" style={styles.addAvatarLabel}>
                      افزودن
                    </AppText>
                  </Pressable>
                ) : null}

                {/* Circular Caregivers list */}
                {connections.map((conn) => {
                  const name = conn.counterparty_display_name?.trim() || "بدون نام";
                  const initials = initialsOf(name);
                  const isActive = conn.status === "active";
                  const isRevoked = conn.status === "revoked";
                  const accessTier = getAccessTier(conn.permissions ?? []);

                  const accessLabel = isRevoked
                    ? "لغوشده"
                    : accessTier === "full"
                      ? "دسترسی کامل"
                      : accessTier === "limited"
                        ? "دسترسی محدود"
                        : accessTier === "view_only"
                          ? "فقط مشاهده"
                          : "بدون دسترسی";

                  return (
                    <Pressable
                      key={conn.id}
                      style={styles.avatarCard}
                      onPress={() =>
                        navigation.navigate(Routes.CareNetwork.Detail, {
                          connectionId: conn.id,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`همراه ${name}`}
                    >
                      <View
                        style={[
                          styles.avatarCircle,
                          isActive && styles.avatarCircleActive,
                          isRevoked && styles.avatarCircleRevoked,
                        ]}
                      >
                        <AppText
                          variant="headingSm"
                          style={{
                            color: isRevoked
                              ? theme.colors.status.error
                              : theme.colors.action.primaryDark,
                          }}
                        >
                          {initials}
                        </AppText>
                        {isActive ? <View style={styles.activeDot} /> : null}
                      </View>
                      <AppText variant="labelSm" numberOfLines={1} style={styles.avatarName}>
                        {name}
                      </AppText>
                      <AppText
                        variant="captionSm"
                        numberOfLines={1}
                        style={[
                          styles.avatarRole,
                          {
                            color: isRevoked
                              ? theme.colors.status.error
                              : theme.colors.text.tertiary,
                          },
                        ]}
                      >
                        {accessLabel}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <Spacer size={20} />

            {/* ============================================================== */}
            {/* SECTION 2: 4-Metric Horizontal Stats Grid                      */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <SectionTitle>آمار و کارهای مهم</SectionTitle>
              <View style={styles.metricsGrid}>
                {/* Metric 1: Active Companions */}
                <MetricCard
                  title="همراهان فعال"
                  value={activeConnections.length}
                  icon="Users"
                  tone="brand"
                  onPress={() => setSelectedCategory("active")}
                />

                {/* Metric 2: Pending Invitations */}
                <MetricCard
                  title="دعوت‌های در انتظار"
                  value={pendingConnections.length}
                  icon="Clock"
                  tone="info"
                  onPress={() =>
                    isPatient
                      ? navigation.navigate(Routes.CareNetwork.Permissions)
                      : navigation.navigate(Routes.CareNetwork.EnterCode)
                  }
                />

                {/* Metric 3: Near Expiry Access */}
                <MetricCard
                  title="نزدیک به انقضا"
                  value={nearExpiryConnections.length}
                  icon="Hourglass"
                  tone="warning"
                  onPress={() => {
                    if (nearExpiryConnections[0]) {
                      navigation.navigate(Routes.CareNetwork.Detail, {
                        connectionId: nearExpiryConnections[0].id,
                      });
                    } else {
                      setSelectedCategory("action_required");
                    }
                  }}
                />

                {/* Metric 4: Active Care Tasks */}
                <MetricCard
                  title="وظایف فعال"
                  value={careTasks.length}
                  icon="ListChecks"
                  tone="success"
                  onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
                />
              </View>
            </View>

            <Spacer size={20} />

            {/* ============================================================== */}
            {/* SECTION 4: Network Health Actionable Attention Triage          */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <SectionTitle>وضعیت سلامت شبکه مراقبت</SectionTitle>
              {totalHealthAlerts === 0 ? (
                <View style={styles.healthSuccessCard}>
                  <View style={styles.healthSuccessHeader}>
                    <AppIcon name="CheckCircle2" size={20} color={theme.colors.status.success} />
                    <AppText variant="labelMd" style={{ color: theme.colors.status.successText }}>
                      شبکه مراقبت شما کاملاً فعال و منظم است
                    </AppText>
                  </View>
                  <AppText variant="captionMd" style={styles.healthSuccessSubtext}>
                    تمام وظایف تخصیص داده شده و دسترسی همراهان دارای اعتبار است.
                  </AppText>
                </View>
              ) : (
                <View style={styles.healthWarningCard}>
                  <View style={styles.healthWarningHeader}>
                    <AppIcon name="AlertTriangle" size={20} color={theme.colors.status.warningText} />
                    <AppText variant="labelMd" style={{ color: theme.colors.status.warningText }}>
                      نیازمند توجه شما ({toPersianDigits(String(totalHealthAlerts))} مورد)
                    </AppText>
                  </View>

                  <View style={styles.healthItemsList}>
                    {unassignedTasks.length > 0 ? (
                      <View style={styles.healthItemRow}>
                        <AppText variant="bodySm" style={styles.healthItemText}>
                          {toPersianDigits(String(unassignedTasks.length))} وظیفه بدون مسئول مشخص
                        </AppText>
                        <Button
                          title="تخصیص وظیفه"
                          size="sm"
                          variant="outline"
                          onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
                        />
                      </View>
                    ) : null}

                    {awaitingConfirmationTasks.length > 0 ? (
                      <View style={styles.healthItemRow}>
                        <AppText variant="bodySm" style={styles.healthItemText}>
                          {toPersianDigits(String(awaitingConfirmationTasks.length))} وظیفه در انتظار تأیید بیمار
                        </AppText>
                        <Button
                          title="تأیید وظایف"
                          size="sm"
                          variant="outline"
                          onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
                        />
                      </View>
                    ) : null}

                    {nearExpiryConnections.length > 0 ? (
                      <View style={styles.healthItemRow}>
                        <AppText variant="bodySm" style={styles.healthItemText}>
                          {toPersianDigits(String(nearExpiryConnections.length))} دسترسی رو به پایان
                        </AppText>
                        <Button
                          title="تمدید دسترسی"
                          size="sm"
                          variant="outline"
                          onPress={() =>
                            navigation.navigate(Routes.CareNetwork.Detail, {
                              connectionId: nearExpiryConnections[0].id,
                            })
                          }
                        />
                      </View>
                    ) : null}

                    {expiredConnections.length > 0 ? (
                      <View style={styles.healthItemRow}>
                        <AppText variant="bodySm" style={styles.healthItemText}>
                          {toPersianDigits(String(expiredConnections.length))} دسترسی منقضی شده
                        </AppText>
                        <Button
                          title="تمدید دسترسی"
                          size="sm"
                          variant="outline"
                          onPress={() =>
                            navigation.navigate(Routes.CareNetwork.Detail, {
                              connectionId: expiredConnections[0].id,
                            })
                          }
                        />
                      </View>
                    ) : null}
                  </View>
                </View>
              )}
            </View>

            <Spacer size={20} />

            {/* ============================================================== */}
            {/* SECTION 3: Invitations & Requests Categorized Section          */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <SectionTitle>دعوت‌ها و درخواست‌ها</SectionTitle>

              {/* Category Filter Tabs */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterPillsContainer}
              >
                <FilterPill
                  label="همه"
                  count={connections.length}
                  selected={selectedCategory === "all"}
                  onPress={() => setSelectedCategory("all")}
                />
                <FilterPill
                  label="در انتظار"
                  count={pendingConnections.length}
                  selected={selectedCategory === "pending"}
                  onPress={() => setSelectedCategory("pending")}
                />
                <FilterPill
                  label="پذیرفته‌شده"
                  count={activeConnections.length}
                  selected={selectedCategory === "active"}
                  onPress={() => setSelectedCategory("active")}
                />
                <FilterPill
                  label="نیازمند اقدام"
                  count={actionRequiredConnections.length}
                  selected={selectedCategory === "action_required"}
                  onPress={() => setSelectedCategory("action_required")}
                />
                <FilterPill
                  label="منقضی‌شده"
                  count={expiredConnections.length}
                  selected={selectedCategory === "expired"}
                  onPress={() => setSelectedCategory("expired")}
                />
                <FilterPill
                  label="لغوشده"
                  count={revokedConnections.length}
                  selected={selectedCategory === "revoked"}
                  onPress={() => setSelectedCategory("revoked")}
                />
              </ScrollView>

              <Spacer size={12} />

              <View style={styles.connectionsListContainer}>
                {filteredConnections.length === 0 ? (
                  <View style={styles.emptyCategoryBox}>
                    <AppText variant="bodySm" color="tertiary" align="center">
                      موردی در این دسته یافت نشد.
                    </AppText>
                  </View>
                ) : (
                  filteredConnections.map((conn, idx) => (
                    <ConnectionListItem
                      key={conn.id}
                      connection={conn}
                      isLast={idx === filteredConnections.length - 1}
                      onPress={() =>
                        navigation.navigate(Routes.CareNetwork.Detail, {
                          connectionId: conn.id,
                        })
                      }
                    />
                  ))
                )}
              </View>
            </View>

            {/* ============================================================== */}
            {/* SECTION 5: Profile-Style Quick Action Rows                     */}
            {/* ============================================================== */}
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

// ============================================================================
// Subcomponents
// ============================================================================

function MetricCard({
  title,
  value,
  icon,
  tone,
  onPress,
}: {
  title: string;
  value: number;
  icon: IconName;
  tone: "brand" | "info" | "warning" | "success";
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const colors =
    tone === "brand"
      ? {
          bg: theme.colors.action.primarySoft,
          fg: theme.colors.action.primaryDark,
          border: theme.colors.action.primary,
        }
      : tone === "info"
        ? {
            bg: theme.colors.status.infoSoft,
            fg: theme.colors.status.infoText,
            border: theme.colors.status.info,
          }
        : tone === "warning"
          ? {
              bg: theme.colors.status.warningSoft,
              fg: theme.colors.status.warningText,
              border: theme.colors.status.warning,
            }
          : {
              bg: theme.colors.status.successSoft,
              fg: theme.colors.status.successText,
              border: theme.colors.status.success,
            };

  return (
    <Pressable
      style={({ pressed }) => [styles.metricCard, pressed && styles.metricCardPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title} ${toPersianDigits(String(value))}`}
    >
      <View style={[styles.metricIconWrap, { backgroundColor: colors.bg }]}>
        <AppIcon name={icon} size={18} color={colors.fg} />
      </View>
      <AppText variant="headingMd" style={styles.metricValue}>
        {toPersianDigits(String(value))}
      </AppText>
      <AppText variant="captionSm" color="secondary" numberOfLines={1} style={styles.metricTitle}>
        {title}
      </AppText>
    </Pressable>
  );
}

function FilterPill({
  label,
  count,
  selected,
  onPress,
}: {
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <Pressable
      style={[
        styles.filterPill,
        selected ? styles.filterPillSelected : styles.filterPillUnselected,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <AppText
        variant="labelSm"
        style={{
          color: selected ? theme.colors.action.primaryDark : theme.colors.text.secondary,
        }}
      >
        {label} ({toPersianDigits(String(count))})
      </AppText>
    </Pressable>
  );
}

// ============================================================================
// Styles
// ============================================================================

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      flexGrow: 1,
    },
    sectionBlock: {
      marginBottom: theme.spacing.xs,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },

    // Avatar carousel
    avatarCarousel: {
      flexDirection: "row-reverse",
      gap: theme.spacing[12],
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xxs,
    },
    addAvatarCard: {
      alignItems: "center",
      width: 72,
    },
    addAvatarCircle: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.full,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.xs,
    },
    addAvatarLabel: {
      color: theme.colors.action.primary,
      textAlign: "center",
    },
    avatarCard: {
      alignItems: "center",
      width: 76,
    },
    avatarCircle: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.xs,
      position: "relative",
    },
    avatarCircleActive: {
      borderColor: theme.colors.status.success,
      borderWidth: 1.5,
    },
    avatarCircleRevoked: {
      borderColor: theme.colors.status.error,
      backgroundColor: theme.colors.status.errorSoft,
      opacity: 0.8,
    },
    activeDot: {
      position: "absolute",
      bottom: 1,
      left: 1,
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: theme.colors.status.success,
      borderWidth: 2,
      borderColor: theme.colors.background.surface,
    },
    avatarName: {
      textAlign: "center",
      width: "100%",
    },
    avatarRole: {
      textAlign: "center",
      width: "100%",
    },

    // Metrics grid
    metricsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    metricCard: {
      flex: 1,
      minWidth: "46%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      alignItems: "flex-end",
    },
    metricCardPressed: {
      backgroundColor: theme.colors.action.primaryFaint,
    },
    metricIconWrap: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.sm,
    },
    metricValue: {
      textAlign: "right",
      marginBottom: 2,
    },
    metricTitle: {
      textAlign: "right",
    },

    // Health triage
    healthSuccessCard: {
      backgroundColor: theme.colors.status.successSoft,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.status.success,
      padding: theme.spacing.md,
    },
    healthSuccessHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.xxs,
    },
    healthSuccessSubtext: {
      color: theme.colors.status.successText,
      textAlign: "right",
      marginRight: theme.spacing.lg,
    },
    healthWarningCard: {
      backgroundColor: theme.colors.status.warningSoft,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.status.warning,
      padding: theme.spacing.md,
    },
    healthWarningHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
    },
    healthItemsList: {
      gap: theme.spacing.sm,
    },
    healthItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.secondary,
    },
    healthItemText: {
      flex: 1,
      textAlign: "right",
      marginRight: theme.spacing.xs,
    },

    // Filter pills
    filterPillsContainer: {
      flexDirection: "row-reverse",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xxs,
    },
    filterPill: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      borderWidth: 1,
    },
    filterPillSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    filterPillUnselected: {
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
    },

    // Connections list
    connectionsListContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    emptyCategoryBox: {
      padding: theme.spacing.xl,
      alignItems: "center",
      justifyContent: "center",
    },

    bottomActions: {
      gap: theme.spacing[12],
    },
  });
