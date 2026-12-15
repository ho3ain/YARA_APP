/**
 * CareNetworkHomeScreen — شبکه مراقبت (Phase 2 v3 Hub).
 *
 * Upgraded, comprehensive Caregiver / Connection module hub featuring:
 * 1. RTL Circular connected caregivers avatar row with custom alias support and quiet add button.
 * 2. 4-metric single horizontal row separated by subtle vertical dividers, with emoji for zero state and action text buttons.
 * 3. Smart "Network Health" actionable triage section (unassigned tasks, expired companion access, confirmation awaiting patient response).
 * 4. Conditional Invitations & Requests section (only surfaces when actionable items/requests require user attention).
 * 5. Profile-style «اقدامات» quick action rows.
 */

import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/src/components/layout/Screen";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppIcon } from "@/src/components/ui/AppIcon";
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
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";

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
  const customizations = useCompanionCustomizationStore((s) => s.customizations);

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

  // Action-required requests / invitations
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
            {/* SECTION 1: Connected Caregivers Circular Avatar Carousel (RTL) */}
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
                {/* Circular "افزودن" Button (RTL First, Transparent BG) */}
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

                {/* Circular Caregivers list with Custom Alias support */}
                {connections.map((conn) => {
                  const customAlias = customizations[conn.id]?.alias?.trim();
                  const displayName = customAlias || conn.counterparty_display_name?.trim() || "بدون نام";
                  const initials = initialsOf(displayName);
                  const isActive = conn.status === "active";
                  const isRevoked = conn.status === "revoked";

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
                      accessibilityLabel={`همراه ${displayName}`}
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
                        {displayName}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <Spacer size={20} />

            {/* ============================================================== */}
            {/* SECTION 2: 4-Metric Horizontal Stats Single Row                */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <SectionTitle>آمار و کارهای مهم</SectionTitle>
              <View style={styles.metricsRow}>
                {/* Metric 1: Active Companions */}
                <MetricCell
                  title="همراهان فعال"
                  value={activeConnections.length}
                  actionLabel="مشاهده"
                  onPress={() => {
                    if (activeConnections[0]) {
                      navigation.navigate(Routes.CareNetwork.Detail, {
                        connectionId: activeConnections[0].id,
                      });
                    }
                  }}
                  isFirst
                />

                {/* Metric 2: Pending Invitations */}
                <MetricCell
                  title="دعوت‌های در انتظار"
                  value={pendingConnections.length}
                  actionLabel={isPatient ? "ارسال دعوت" : "ثبت کد"}
                  onPress={() =>
                    isPatient
                      ? navigation.navigate(Routes.CareNetwork.Permissions)
                      : navigation.navigate(Routes.CareNetwork.EnterCode)
                  }
                />

                {/* Metric 3: Near Expiry Access */}
                <MetricCell
                  title="نزدیک به انقضا"
                  value={nearExpiryConnections.length}
                  actionLabel="تمدید"
                  onPress={() => {
                    if (nearExpiryConnections[0]) {
                      navigation.navigate(Routes.CareNetwork.Detail, {
                        connectionId: nearExpiryConnections[0].id,
                      });
                    }
                  }}
                />

                {/* Metric 4: Active Care Tasks */}
                <MetricCell
                  title="وظایف فعال"
                  value={careTasks.length}
                  actionLabel="وظایف"
                  onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
                />
              </View>
            </View>

            <Spacer size={20} />

            {/* ============================================================== */}
            {/* SECTION 3: Network Health Actionable Attention Triage          */}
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

            {/* ============================================================== */}
            {/* SECTION 4: Conditional Invitations & Requests Section          */}
            {/* Surfaced ONLY when actionable requests require user attention. */}
            {/* ============================================================== */}
            {actionRequiredConnections.length > 0 ? (
              <>
                <Spacer size={20} />
                <View style={styles.sectionBlock}>
                  <SectionTitle>دعوت‌ها و درخواست‌های نیازمند اقدام</SectionTitle>

                  <View style={styles.connectionsListContainer}>
                    {actionRequiredConnections.map((conn, idx) => (
                      <ConnectionListItem
                        key={conn.id}
                        connection={conn}
                        isLast={idx === actionRequiredConnections.length - 1}
                        onPress={() =>
                          navigation.navigate(Routes.CareNetwork.Detail, {
                            connectionId: conn.id,
                          })
                        }
                      />
                    ))}
                  </View>
                </View>
              </>
            ) : null}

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

function MetricCell({
  title,
  value,
  actionLabel,
  onPress,
  isFirst = false,
}: {
  title: string;
  value: number;
  actionLabel?: string;
  onPress?: () => void;
  isFirst?: boolean;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const displayValue = value === 0 ? "😊" : toPersianDigits(String(value));

  return (
    <View style={[styles.metricCell, !isFirst && styles.metricDivider]}>
      <AppText variant="headingMd" style={styles.metricValue}>
        {displayValue}
      </AppText>
      <AppText variant="captionSm" color="secondary" numberOfLines={1} style={styles.metricTitle}>
        {title}
      </AppText>
      {actionLabel && onPress ? (
        <Pressable
          style={styles.metricActionBtn}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${title} - ${actionLabel}`}
          hitSlop={4}
        >
          <AppText variant="captionSm" style={styles.metricActionText}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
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

    // Avatar carousel (RTL)
    avatarCarousel: {
      flexDirection: "row-reverse",
      gap: theme.spacing[12],
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xxs,
      alignItems: "flex-start",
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
      backgroundColor: "transparent",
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
      width: 72,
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

    // Metrics single row
    metricsRow: {
      flexDirection: "row-reverse",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
      alignItems: "center",
      justifyContent: "space-between",
    },
    metricCell: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxs,
    },
    metricDivider: {
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: theme.colors.border.secondary,
    },
    metricValue: {
      textAlign: "center",
      marginBottom: 2,
    },
    metricTitle: {
      textAlign: "center",
      marginBottom: 2,
    },
    metricActionBtn: {
      marginTop: 2,
      paddingVertical: 2,
      paddingHorizontal: 4,
    },
    metricActionText: {
      color: theme.colors.action.primary,
      textAlign: "center",
      fontWeight: "600",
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

    // Connections list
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
