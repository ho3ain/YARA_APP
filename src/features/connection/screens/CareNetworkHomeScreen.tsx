/**
 * CareNetworkHomeScreen — شبکه مراقبت (Phase 2 v3 Hub).
 *
 * Upgraded, comprehensive Caregiver / Connection module hub featuring:
 * 1. RTL Circular connected caregivers avatar row with custom alias support and quiet add button.
 * 2. 4-metric single horizontal row with transparent background, subtle vertical dividers, emoji for zero state, and bold action text buttons.
 * 3. Dynamic "Network Health" solid color banner with white text, dynamic icon/tone/action, and transparent text button.
 * 4. Conditional Invitations & Requests section (only surfaces when actionable items/requests require user attention).
 * 5. Profile-style «اقدامات» quick action rows with enhanced safe bottom padding.
 */

import React, { useMemo } from "react";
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
import { Dialog } from "@/src/components/ui/Dialog";
import { useProStore } from "@/src/features/pro/state/proStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { navigationRef, Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useAccountStore } from "@/src/app/state/accountStore";
import { toPersianDigits } from "@/src/utils/digits";
import { useConnections, useConnectionRequests } from "../hooks/useConnections";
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
  const insets = useSafeInsets();
  const styles = useMemo(() => makeStyles(theme, insets.bottom), [theme, insets.bottom]);
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const activePerson = useAccountStore((s) => s.activePerson);
  const customizations = useCompanionCustomizationStore((s) => s.customizations);

  const { data, isLoading, isError, refetch } = useConnections();
  const connections = useMemo(() => data?.items ?? [], [data]);

  const { data: requestsData } = useConnectionRequests();
  const pendingRequests = useMemo(
    () => (requestsData ?? []).filter((r) => r.status === "pending"),
    [requestsData],
  );

  const [proModalOpen, setProModalOpen] = React.useState(false);
  const isPro = useProStore((s) => s.entitlement.status === "active");

  const patientId = selfPatient?.patient_id || activePerson?.id;
  const isPatient = accountInfo?.role === "patient";

  const { data: careTasksData } = useCareTasks(
    { patient_id: patientId ?? "" },
    !!patientId,
  );
  const careTasks = useMemo(() => careTasksData?.items ?? [], [careTasksData]);

  // Derived metrics
  const activeConnections = useMemo(
    () => connections.filter((c) => c.status === "active"),
    [connections],
  );

  const handlePressAddCaregiver = () => {
    if (activeConnections.length >= 1 && !isPro) {
      setProModalOpen(true);
      return;
    }
    navigation.navigate(Routes.CareNetwork.Permissions);
  };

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

  const hasActionItems = actionRequiredConnections.length > 0 || pendingRequests.length > 0;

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

  // Dynamic Network Health Configuration
  const healthConfig = useMemo(() => {
    if (unassignedTasks.length > 0) {
      return {
        bg: theme.colors.status.warning,
        icon: "AlertTriangle" as IconName,
        text: `${toPersianDigits(String(unassignedTasks.length))} وظیفه بدون مسئول مشخص`,
        actionLabel: "تخصیص وظیفه",
        onAction: () => navigation.navigate(Routes.CareNetwork.Tasks),
      };
    }
    if (awaitingConfirmationTasks.length > 0) {
      return {
        bg: theme.colors.status.info,
        icon: "Clock" as IconName,
        text: `${toPersianDigits(String(awaitingConfirmationTasks.length))} وظیفه در انتظار تأیید بیمار`,
        actionLabel: "تأیید وظایف",
        onAction: () => navigation.navigate(Routes.CareNetwork.Tasks),
      };
    }
    if (nearExpiryConnections.length > 0) {
      return {
        bg: theme.colors.status.warning,
        icon: "Hourglass" as IconName,
        text: `${toPersianDigits(String(nearExpiryConnections.length))} دسترسی رو به پایان`,
        actionLabel: "تمدید دسترسی",
        onAction: () =>
          navigation.navigate(Routes.CareNetwork.Detail, {
            connectionId: nearExpiryConnections[0].id,
          }),
      };
    }
    if (expiredConnections.length > 0) {
      return {
        bg: theme.colors.status.error,
        icon: "Ban" as IconName,
        text: `${toPersianDigits(String(expiredConnections.length))} دسترسی منقضی شده`,
        actionLabel: "تمدید دسترسی",
        onAction: () =>
          navigation.navigate(Routes.CareNetwork.Detail, {
            connectionId: expiredConnections[0].id,
          }),
      };
    }
    // Optimal Steady State (0 issues)
    return {
      bg: theme.colors.status.success,
      icon: "CheckCircle2" as IconName,
      text: "شبکه مراقبت شما کاملاً فعال و منظم است",
      actionLabel: null,
      onAction: null,
    };
  }, [
    unassignedTasks.length,
    awaitingConfirmationTasks.length,
    nearExpiryConnections,
    expiredConnections,
    navigation,
    theme,
  ]);

  const safeBottomPadding = Math.max(insets.bottom, 28) + theme.spacing["4xl"] + theme.spacing.lg;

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
                    onPress={handlePressAddCaregiver}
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

            <Spacer size={16} />

            {/* ============================================================== */}
            {/* SECTION 2: 4-Metric Horizontal Stats Single Row (Transparent)  */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <View style={styles.metricsRow}>
                {/* Metric 1: Active Companions (No Action Button) */}
                <MetricCell
                  title="همراهان فعال"
                  value={activeConnections.length}
                  isFirst
                />

                {/* Metric 2: Pending Invitations */}
                <MetricCell
                  title="دعوت‌های در انتظار"
                  value={pendingConnections.length + pendingRequests.length}
                  actionLabel={isPatient ? "ارسال دعوت" : "ثبت کد"}
                  onPress={() =>
                    isPatient
                      ? handlePressAddCaregiver()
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
            {/* SECTION 3: Dynamic Network Health Banner                       */}
            {/* Always visible, solid color background, white text & icon,    */}
            {/* and transparent text button when user action is required.      */}
            {/* ============================================================== */}
            <View style={styles.sectionBlock}>
              <SectionTitle>وضعیت سلامت شبکه مراقبت</SectionTitle>
              <View style={[styles.dynamicHealthCard, { backgroundColor: healthConfig.bg }]}>
                <View style={styles.healthContentRow}>
                  <View style={styles.healthRightGroup}>
                    <AppIcon name={healthConfig.icon} size={20} color="#FFFFFF" />
                    <AppText
                      variant="bodyMd"
                      weight="bold"
                      style={styles.healthText}
                      numberOfLines={1}
                    >
                      {healthConfig.text}
                    </AppText>
                  </View>

                  {healthConfig.actionLabel && healthConfig.onAction ? (
                    <Pressable
                      onPress={healthConfig.onAction}
                      accessibilityRole="button"
                      accessibilityLabel={healthConfig.actionLabel}
                      style={({ pressed }) => [
                        styles.healthActionBtn,
                        pressed && styles.healthActionBtnPressed,
                      ]}
                      hitSlop={6}
                    >
                      <AppText variant="labelMd" weight="bold" style={styles.healthActionText}>
                        {healthConfig.actionLabel}
                      </AppText>
                      <AppIcon name="ChevronLeft" size={16} color="#FFFFFF" />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            {/* ============================================================== */}
            {/* SECTION 4: Conditional Invitations & Requests Section          */}
            {/* Surfaced ONLY when actionable requests require user attention. */}
            {/* ============================================================== */}
            {hasActionItems ? (
              <>
                <Spacer size={20} />
                <View style={styles.sectionBlock}>
                  <SectionTitle>دعوت‌ها و درخواست‌های نیازمند اقدام</SectionTitle>

                  <View style={styles.connectionsListContainer}>
                    {pendingRequests.map((req, idx) => (
                      <Pressable
                        key={req.id}
                        style={({ pressed }) => [
                          styles.requestRow,
                          pressed && styles.requestRowPressed,
                          (idx < pendingRequests.length - 1 || actionRequiredConnections.length > 0) &&
                            styles.requestDivider,
                        ]}
                        onPress={() =>
                          navigation.navigate(Routes.CareNetwork.Code, {
                            connectionRequestId: req.id,
                            code: req.code ?? "",
                            qrRef: req.qr_ref ?? "",
                            expiresAt: req.expires_at,
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel="کد اتصال همراه در انتظار"
                      >
                        <View style={styles.requestIconBox}>
                          <AppIcon name="QrCode" size={22} color={theme.colors.action.primaryDark} />
                        </View>
                        <View style={styles.requestTextCol}>
                          <View style={styles.requestTitleRow}>
                            <AppText variant="headingSm" style={{ color: theme.colors.text.primary }}>
                              کد اتصال همراه در انتظار
                            </AppText>
                            <View style={styles.pendingBadge}>
                              <AppText variant="captionSm" style={styles.pendingBadgeText}>
                                فعال
                              </AppText>
                            </View>
                          </View>
                          <AppText variant="captionSm" color="tertiary" style={{ marginTop: 2 }}>
                            {toPersianDigits(String(req.requested_permissions.length))} دسترسی انتخاب شده • لمس برای نمایش کد و بارکد
                          </AppText>
                        </View>
                        <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
                      </Pressable>
                    ))}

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
                    icon="KeyRound"
                    title="مدیریت دعوت‌ها و کدها"
                    onPress={() => navigation.navigate(Routes.CareNetwork.ManageRequests)}
                  />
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

        <Spacer size={32} />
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
                title="دعوت از دیگران"
                onPress={handlePressAddCaregiver}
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

      <Dialog
        visible={proModalOpen}
        title="افزودن بیش از یک همراه (ویژه کاربران پرو)"
        description="در نسخه رایگان می‌توانید ۱ همراه فعال داشته باشید. برای افزودن همراهان بیشتر و مدیریت همزمان شبکه مراقبت، اشتراک پرو یارا را فعال کنید."
        primaryAction={{
          label: "مشاهده و ارتقا به نسخه پرو",
          onPress: () => {
            setProModalOpen(false);
            try {
              (navigationRef as any).navigate(Routes.Tabs.Profile, {
                screen: Routes.Pro.Landing,
              });
            } catch {
              // Safe fallback
            }
          },
        }}
        secondaryAction={{
          label: "انصراف",
          onPress: () => setProModalOpen(false),
        }}
      />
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
  const styles = makeStyles(theme, 0);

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
          hitSlop={6}
        >
          <AppText variant="labelMd" style={styles.metricActionText}>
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

const makeStyles = (theme: AppTheme, bottomInset: number) =>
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

    // Metrics single row (Transparent)
    metricsRow: {
      flexDirection: "row-reverse",
      backgroundColor: "transparent",
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xxs,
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
      marginTop: theme.spacing.xs,
      paddingVertical: 4,
      paddingHorizontal: theme.spacing.xs,
    },
    metricActionText: {
      color: theme.colors.action.primary,
      textAlign: "center",
      fontWeight: "700",
      fontSize: 13,
      lineHeight: 18,
    },

    // Dynamic Network Health Solid Banner
    dynamicHealthCard: {
      borderRadius: theme.radius.xl,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: 14,
      minHeight: 52,
      justifyContent: "center",
      ...theme.shadows.xs,
    },
    healthContentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    healthRightGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      flex: 1,
    },
    healthText: {
      color: "#FFFFFF",
      flexShrink: 1,
      textAlign: "right",
    },
    healthActionBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 2,
      backgroundColor: "transparent",
      paddingVertical: 4,
      paddingHorizontal: 6,
    },
    healthActionBtnPressed: {
      opacity: 0.65,
      backgroundColor: "transparent",
    },
    healthActionText: {
      color: "#FFFFFF",
    },

    // Connections list
    connectionsListContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },

    requestRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingVertical: theme.spacing[12],
      paddingHorizontal: theme.spacing[16],
      backgroundColor: theme.colors.background.surface,
    },
    requestRowPressed: {
      backgroundColor: theme.colors.action.primaryFaint,
    },
    requestDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    requestIconBox: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: theme.spacing.sm,
    },
    requestTextCol: {
      flex: 1,
      alignItems: "flex-end",
    },
    requestTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    pendingBadge: {
      backgroundColor: theme.colors.status.successSoft,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.xs,
    },
    pendingBadgeText: {
      color: theme.colors.status.success,
      fontWeight: "700",
    },

    bottomActions: {
      gap: theme.spacing[12],
      paddingBottom: Math.max(bottomInset, 20) + theme.spacing.md,
    },
  });
