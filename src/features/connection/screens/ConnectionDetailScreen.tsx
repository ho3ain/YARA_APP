/**
 * ConnectionDetailScreen — جزئیات همراه درمان (Care Circle), finalized.
 *
 * One relationship from the patient's perspective:
 *  1. Identity box: Avatar and names aligned right, edit icon positioned left.
 *  2. Access status box: Symmetric status band, date rows matching operations typography & height.
 *  3. Operations list: ProfileGroup & ProfileEntryRow with compact layout (6 operations).
 *  4. Notification settings: Whole row clickable, zero-flicker Push toggle, right-aligned RTL text,
 *     clean Persian labels («اعلان درون برنامه»، «اعلان پیامک»، «اعلان صوتی (تماس)»), Pro-gated without navigation crash.
 *  5. Revoke action & refined extend access dialog with centered title, borderless duration row, and red cancel.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { Dialog } from "@/src/components/ui/Dialog";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { YaraBrandLoading } from "@/src/components/feedback/YaraBrandLoading";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";
import {
  useConnection,
  useExtendConnection,
  useRevokeConnection,
} from "../hooks/useConnections";
import { useSetNotificationMute } from "../hooks/useCareTasks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { getJalaliMonthLabel, toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { navigationRef, Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { CompanionCustomizationSheet } from "../components/CompanionCustomizationSheet";
import {
  CareTaskAddSheet,
  type CareTaskCategory,
} from "../components/CareTaskAddSheet";
import { useProStore } from "@/src/features/pro/state/proStore";
import { medicationAppearanceColor } from "@/src/features/treatment/utils/medicationAppearance";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Detail">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.Detail">;

const NEAR_EXPIRY_DAYS = 7;
const EXTEND_OPTIONS = [7, 14, 30, 90] as const;

/** Jalali date label from an ISO timestamp, e.g. «۱۴ آذر ۱۴۰۵». */
function jalaliLabel(iso: string): string {
  const d = new Date(iso);
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${toPersianDigits(String(j.jd))} ${getJalaliMonthLabel(j.jm)} ${toPersianDigits(String(j.jy))}`;
}

function SectionTitle({ children }: { children: string }) {
  const theme = useAppTheme();
  return (
    <AppText
      variant="labelSm"
      color="tertiary"
      align="right"
      accessibilityRole="header"
      style={{ marginBottom: theme.spacing[12], marginTop: theme.spacing[24] }}
    >
      {children}
    </AppText>
  );
}

export function ConnectionDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { connectionId } = route.params;
  const isOffline = useIsOffline();

  const isPro = useProStore((s) => s.entitlement.status === "active");

  const { data: connection, isLoading, isError, isRefetching, refetch } = useConnection(connectionId);
  const revoke = useRevokeConnection();
  const extend = useExtendConnection();
  const setMute = useSetNotificationMute();

  // Zustand state subscription for reactivity
  const customization = useCompanionCustomizationStore(
    (s) => s.customizations[connectionId],
  );
  const setCustomization = useCompanionCustomizationStore(
    (s) => s.setCustomization,
  );

  const [localPushMuted, setLocalPushMuted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDropdownOpen, setExtendDropdownOpen] = useState(false);
  const [customizationOpen, setCustomizationOpen] = useState(false);
  const [createTaskSheetOpen, setCreateTaskSheetOpen] = useState(false);
  const [extendDays, setExtendDays] = useState<number>(30);
  const [nowMs] = useState(() => Date.now());

  if (isLoading && !connection) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="جزئیات همراه" onBack={() => navigation.goBack()} />
        <YaraBrandLoading fullScreen message="در حال بارگذاری اطلاعات همراه…" />
      </Screen>
    );
  }

  if (isError || !connection) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="جزئیات همراه" onBack={() => navigation.goBack()} />
        <View style={styles.errorBox}>
          <AppText variant="bodyMd" color="error" align="center">
            خطا در بارگذاری اطلاعات
          </AppText>
          <Spacer size={16} />
          <Button title="تلاش مجدد" onPress={() => void refetch()} fullWidth />
          <Spacer size={8} />
          <Button title="بازگشت" onPress={() => navigation.goBack()} variant="outline" fullWidth />
        </View>
      </Screen>
    );
  }

  const isRevoked = connection.status === "revoked";
  const expiresAtMs = connection.expires_at ? new Date(connection.expires_at).getTime() : null;
  const isExpired = !isRevoked && expiresAtMs !== null && expiresAtMs <= nowMs;
  const isActive = !isRevoked && !isExpired;
  const daysLeft =
    expiresAtMs !== null && !isExpired ? Math.ceil((expiresAtMs - nowMs) / 86_400_000) : null;
  const isNearExpiry = isActive && daysLeft !== null && daysLeft <= NEAR_EXPIRY_DAYS;

  const originalName = connection.counterparty_display_name?.trim() || "بدون نام";
  const customAlias = customization?.alias?.trim();
  const displayName = customAlias || originalName;

  const colorId = customization?.colorId !== undefined
    ? customization.colorId
    : null;

  const isPushActive = localPushMuted !== null ? !localPushMuted : !connection.notification_muted;

  const smsEnabled = isPro
    ? (customization?.sms_enabled !== undefined ? customization.sms_enabled : true)
    : false;

  const callEnabled = isPro
    ? (customization?.call_enabled !== undefined ? customization.call_enabled : true)
    : false;

  const nameParts = originalName.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : (nameParts[0]?.slice(0, 1) ?? "");

  // Dynamic box background according to companion theme color, avatar color remains static
  const boxBg = colorId
    ? medicationAppearanceColor(theme, colorId)
    : theme.colors.action.primarySoft;

  // Semantic status banner mapping
  const band = isRevoked
    ? {
        bg: theme.colors.status.error,
        fg: "#FFFFFF",
        icon: "Ban" as const,
        text: "دسترسی لغو شده است",
        buttonText: "تمدید دسترسی",
      }
    : isExpired
      ? {
          bg: theme.colors.status.error,
          fg: "#FFFFFF",
          icon: "Clock3" as const,
          text: "مدت دسترسی به پایان رسیده است",
          buttonText: "تمدید دسترسی",
        }
      : isNearExpiry
        ? {
            bg: theme.colors.status.warning,
            fg: "#FFFFFF",
            icon: "Clock3" as const,
            text: "دسترسی این همراه به‌زودی به پایان می‌رسد",
            buttonText: "تمدید دسترسی",
          }
        : {
            bg: theme.colors.status.success,
            fg: "#FFFFFF",
            icon: "ShieldCheck" as const,
            text: "دسترسی فعال است",
            buttonText: "تمدید دسترسی",
          };

  const handleRevokeConfirm = async () => {
    try {
      await revoke.mutateAsync(connectionId);
      setRevokeOpen(false);
      navigation.navigate(Routes.CareNetwork.Home);
    } catch (err) {
      setError(connectionErrorToMessage(err, "خطا در لغو دسترسی. لطفاً دوباره تلاش کنید."));
    }
  };

  const handleExtendConfirm = async () => {
    try {
      await extend.mutateAsync({ id: connectionId, durationDays: extendDays });
      setExtendOpen(false);
      setExtendDropdownOpen(false);
    } catch (err) {
      setError(connectionErrorToMessage(err, "خطا در تمدید دسترسی. لطفاً دوباره تلاش کنید."));
    }
  };

  const handleProGatedPress = () => {
    if (!isPro) {
      try {
        (navigationRef as any).navigate(Routes.Tabs.Profile, {
          screen: Routes.Pro.Landing,
        });
      } catch {
        // Fallback safely
      }
    }
  };

  const togglePush = () => {
    const nextState = !isPushActive;
    setLocalPushMuted(!nextState);
    void setMute
      .mutateAsync({
        connectionId: connection.id,
        muted: !nextState,
      })
      .catch(() => {
        setLocalPushMuted(!isPushActive);
      });
  };

  const toggleSms = () => {
    if (!isPro) {
      handleProGatedPress();
      return;
    }
    setCustomization(connection.id, { sms_enabled: !smsEnabled });
  };

  const toggleCall = () => {
    if (!isPro) {
      handleProGatedPress();
      return;
    }
    setCustomization(connection.id, { call_enabled: !callEnabled });
  };

  const handleSelectTaskCategory = (category: CareTaskCategory) => {
    setCreateTaskSheetOpen(false);
    const patientId = (connection as any)?.patient_id || connection?.target_person_id;

    if (category === "medication") {
      navigation.navigate(Routes.Treatment.SelectMedication as any, {
        patientId,
      });
      return;
    }

    if (category === "measurement") {
      navigation.navigate(Routes.Treatment.SelectMeasurement as any, {
        patientId,
      });
      return;
    }

    if (category === "activity") {
      navigation.navigate(Routes.Treatment.SelectActivity as any, {
        patientId,
      });
      return;
    }

    if (category === "symptom") {
      navigation.navigate(Routes.Treatment.SelectSymptom as any, {
        patientId,
      });
      return;
    }
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="جزئیات همراه" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
      >
        <OfflineBanner
          visible={isOffline}
          message="شما آفلاین هستید؛ اطلاعات ذخیره‌شدهٔ این همراه را مشاهده می‌کنید."
        />
        {error ? (
          <>
            <ErrorBanner message={error} />
            <Spacer size={12} />
          </>
        ) : null}

        {/* 1. Identity Box: Avatar & names grouped on RIGHT, edit icon on LEFT */}
        <View style={[styles.identityRow, { backgroundColor: boxBg }]}>
          <View style={styles.identityRightGroup}>
            <View style={styles.avatar}>
              <AppText variant="bodyLg" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                {initials || "—"}
              </AppText>
            </View>
            <View style={styles.identityTextCol}>
              <AppText variant="bodyLg" weight="bold" align="right" numberOfLines={1} style={styles.identityName}>
                {displayName}
              </AppText>
              {originalName !== displayName ? (
                <AppText variant="captionSm" color="secondary" align="right" numberOfLines={1} style={styles.identitySubName}>
                  {originalName}
                </AppText>
              ) : null}
            </View>
          </View>

          <Pressable
            onPress={() => setCustomizationOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="شخصی‌سازی نام و رنگ همراه"
            style={({ pressed }) => [
              styles.editAliasButton,
              pressed && { opacity: 0.6 },
            ]}
          >
            <AppIcon name="Edit3" size={18} color={theme.colors.action.primaryDark} />
          </Pressable>
        </View>

        <Spacer size={12} />

        {/* Action: Create Task under identity box with sleek shadow */}
        <Button
          title="ایجاد وظیفه"
          rightIcon="PlusCircle"
          size="lg"
          textStyle={{ fontSize: 18, lineHeight: 26 }}
          variant="primary"
          fullWidth
          style={styles.createTaskButton}
          onPress={() => setCreateTaskSheetOpen(true)}
          accessibilityLabel="ایجاد وظیفه برای این همراه"
        />

        <Spacer size={16} />

        {/* 2. Access status box: Date rows matching operations height & typography */}
        <Card variant="elevated" style={styles.statusCard}>
          <View style={[styles.statusBand, { backgroundColor: band.bg }]}>
            <View style={styles.statusBandRight}>
              <AppIcon name={band.icon} size={20} color={band.fg} />
              <AppText variant="bodyMd" weight="bold" style={{ color: band.fg }}>
                {band.text}
              </AppText>
            </View>

            {isActive ? (
              <Pressable
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.EditPermissions, {
                    connectionId: connection.id,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="مشاهده و ویرایش دسترسی‌ها"
                style={({ pressed }) => [
                  styles.statusDetailsButton,
                  pressed && styles.statusDetailsButtonPressed,
                ]}
              >
                <AppText
                  variant="labelSm"
                  weight="bold"
                  style={styles.statusDetailsText}
                >
                  جزئیات
                </AppText>
                <AppIcon name="ChevronLeft" size={14} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.statusBody}>
            {/* Start Date */}
            <View style={styles.statusRow}>
              <AppText variant="bodySm" weight="medium" color="secondary" align="right">
                شروع دسترسی
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {jalaliLabel(connection.created_at)}
              </AppText>
            </View>

            <View style={styles.statusDivider} />

            {/* End Date / Expiry */}
            {isActive ? (
              connection.expires_at ? (
                <View style={styles.statusRow}>
                  <AppText variant="bodySm" weight="medium" color="secondary" align="right">
                    پایان دسترسی
                  </AppText>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    {jalaliLabel(connection.expires_at)}
                  </AppText>
                </View>
              ) : (
                <View style={styles.statusRow}>
                  <AppText variant="bodySm" weight="medium" color="secondary" align="right">
                    مدت اعتبار
                  </AppText>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    بدون انقضا (دائمی)
                  </AppText>
                </View>
              )
            ) : (
              <View style={styles.statusRow}>
                <AppText variant="bodySm" weight="medium" color="secondary" align="right">
                  پایان دسترسی
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {connection.revoked_at
                    ? jalaliLabel(connection.revoked_at)
                    : connection.expires_at
                      ? jalaliLabel(connection.expires_at)
                      : "—"}
                </AppText>
              </View>
            )}
          </View>

          {/* Dynamic Extension Button: Flush attached to bottom of card as text button */}
          {!isRevoked && connection.expires_at ? (
            <Pressable
              onPress={() => {
                setExtendDays(30);
                setExtendDropdownOpen(false);
                setExtendOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="تمدید دسترسی"
              style={({ pressed }) => [
                styles.flushExtendButton,
                pressed && styles.flushExtendButtonPressed,
              ]}
            >
              <AppIcon name="CalendarPlus" size={18} color={theme.colors.action.primaryDark} />
              <AppText variant="labelLg" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                {band.buttonText}
              </AppText>
            </Pressable>
          ) : null}
        </Card>

        {/* 3. Operations List matching Profile hub rows (ProfileGroup & ProfileEntryRow compact style, all 6 items) */}
        <View style={styles.operationsGroupContainer}>
          <ProfileGroup title="مدیریت همراهی و مراقبت">
            {isActive ? (
              <>
                <ProfileEntryRow
                  compact
                  icon="ListChecks"
                  title="وظایف مراقبتی"
                  onPress={() =>
                    navigation.navigate(Routes.CareNetwork.Tasks, {
                      connectionId: connection.id,
                      patientId: connection.target_person_id,
                    })
                  }
                />
                <ProfileEntryRow
                  compact
                  icon="CalendarDays"
                  title="تقویم مراقبت"
                  onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
                />
                <ProfileEntryRow
                  compact
                  icon="ArrowLeftRight"
                  title="واگذاری مسئولیت مراقبت"
                  onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
                />
                <ProfileEntryRow
                  compact
                  icon="FileText"
                  title="گزارش‌های مراقبتی"
                  onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
                />
                <ProfileEntryRow
                  compact
                  icon="ShieldCheck"
                  title="مدیریت دسترسی‌ها"
                  onPress={() =>
                    navigation.navigate(Routes.CareNetwork.EditPermissions, {
                      connectionId: connection.id,
                    })
                  }
                />
              </>
            ) : null}

            <ProfileEntryRow
              compact
              icon="History"
              title="تاریخچه همراهی و دسترسی"
              onPress={() =>
                navigation.navigate(Routes.CareNetwork.Activity, {
                  connectionId: connection.id,
                })
              }
            />
          </ProfileGroup>
        </View>

        {/* 4. Notifications Management: Full-box clickable, Persian labels, compact switches, rounded Pro badge */}
        {isActive ? (
          <>
            <SectionTitle>تنظیمات اطلاع‌رسانی</SectionTitle>
            <Card variant="flat" style={styles.notificationsCard}>
              {/* Channel 1: In-App */}
              <Pressable
                onPress={togglePush}
                accessibilityRole="button"
                accessibilityLabel="اعلان داخل یارا"
                style={styles.switchRow}
              >
                <View style={styles.switchTextCol}>
                  <AppText variant="bodySm" weight="medium" align="right" style={styles.switchLabel}>
                    اعلان داخل یارا
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    دریافت پیام‌ها و یادآوری‌ها در برنامه یارا.
                  </AppText>
                </View>
                <View style={styles.switchWrapper}>
                  <AnimatedSwitch
                    label="اعلان داخل یارا"
                    value={isPushActive}
                    onValueChange={togglePush}
                    accessibilityHint="خاموش یا روشن کردن دریافت اعلان‌های درون‌برنامه‌ای"
                  />
                </View>
              </Pressable>

              <View style={styles.compactRowDivider} />

              {/* Channel 2: SMS (Pro Gated) */}
              <Pressable
                onPress={toggleSms}
                accessibilityRole="button"
                accessibilityLabel="پیامک"
                style={styles.switchRow}
              >
                <View style={styles.labelWithProRow}>
                  <View style={styles.switchTextCol}>
                    <View style={styles.labelAndBadge}>
                      <AppText
                        variant="bodySm"
                        weight="medium"
                        align="right"
                        style={[styles.switchLabel, !isPro && { color: theme.colors.text.secondary }]}
                      >
                        پیامک
                      </AppText>
                      {!isPro ? (
                        <View style={styles.proBadge}>
                          <AppText variant="captionSm" weight="bold" style={styles.proBadgeText}>
                            پرو
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                    <AppText variant="captionSm" color="secondary" align="right">
                      دریافت اطلاع‌رسانی‌ها از طریق پیامک.
                    </AppText>
                  </View>
                </View>
                <View style={styles.switchWrapper}>
                  <AnimatedSwitch
                    label="پیامک"
                    value={smsEnabled}
                    disabled={!isPro}
                    onValueChange={toggleSms}
                    accessibilityHint="خاموش یا روشن کردن پیامک‌های این همراه"
                  />
                </View>
              </Pressable>

              <View style={styles.compactRowDivider} />

              {/* Channel 3: AI Voice Call (Pro Gated) */}
              <Pressable
                onPress={toggleCall}
                accessibilityRole="button"
                accessibilityLabel="تماس تلفنی"
                style={styles.switchRow}
              >
                <View style={styles.labelWithProRow}>
                  <View style={styles.switchTextCol}>
                    <View style={styles.labelAndBadge}>
                      <AppText
                        variant="bodySm"
                        weight="medium"
                        align="right"
                        style={[styles.switchLabel, !isPro && { color: theme.colors.text.secondary }]}
                      >
                        تماس تلفنی
                      </AppText>
                      {!isPro ? (
                        <View style={styles.proBadge}>
                          <AppText variant="captionSm" weight="bold" style={styles.proBadgeText}>
                            پرو
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                    <AppText variant="captionSm" color="secondary" align="right">
                      دریافت اطلاع‌رسانی‌های ضروری از طریق تماس صوتی.
                    </AppText>
                  </View>
                </View>
                <View style={styles.switchWrapper}>
                  <AnimatedSwitch
                    label="تماس تلفنی"
                    value={callEnabled}
                    disabled={!isPro}
                    onValueChange={toggleCall}
                    accessibilityHint="خاموش یا روشن کردن تماس‌های هوشمند این همراه"
                  />
                </View>
              </Pressable>
            </Card>
          </>
        ) : null}

        {/* 5. Revoke Action Button */}
        {isActive ? (
          <Pressable
            onPress={() => setRevokeOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="لغو دسترسی این همراه"
            style={styles.revokeTextButton}
          >
            <AppText variant="labelLg" weight="bold" color="error">
              لغو دسترسی این همراه
            </AppText>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Companion Nickname & Theme Customization Bottom Sheet */}
      <CompanionCustomizationSheet
        visible={customizationOpen}
        connectionId={connectionId}
        originalName={originalName}
        initialAliasName={displayName}
        initialColorId={colorId}
        onClose={() => setCustomizationOpen(false)}
      />

      {/* Revoke confirmation Dialog */}
      <Dialog visible={revokeOpen} onClose={() => setRevokeOpen(false)} title="لغو دسترسی">
        <View style={styles.dialogContent}>
          <AppText variant="bodyMd" align="right">
            آیا از لغو دسترسی {displayName} مطمئن هستید؟
          </AppText>
          <AppText variant="bodySm" color="secondary" align="right" style={{ marginTop: theme.spacing.sm }}>
            پس از لغو دسترسی، این فرد دیگر نمی‌تواند به پرونده و رویدادهای مراقبتی شما دسترسی داشته باشد.
          </AppText>
          {error ? (
            <AppText variant="bodySm" color="error" align="right" style={{ marginTop: theme.spacing.sm }}>
              {error}
            </AppText>
          ) : null}
          <Spacer size={16} />
          <View style={styles.dialogActions}>
            <View style={styles.dialogButton}>
              <Button
                title="بله، لغو دسترسی"
                variant="destructive"
                loading={revoke.isPending}
                onPress={() => void handleRevokeConfirm()}
              />
            </View>
            <Spacer size={12} horizontal />
            <View style={styles.dialogButton}>
              <Button title="انصراف" variant="secondary" onPress={() => setRevokeOpen(false)} />
            </View>
          </View>
        </View>
      </Dialog>

      {/* Extend access Dialog (Centered title, borderless duration row, and red cancel button) */}
      <Dialog visible={extendOpen} onClose={() => setExtendOpen(false)}>
        <View style={styles.dialogContent}>
          <Spacer size={6} />
          <AppText variant="headingSm" weight="bold" align="center" style={styles.dialogCenteredTitle}>
            تمدید دسترسی
          </AppText>

          <Spacer size={16} />

          {/* Borderless Duration Selector Row */}
          <Pressable
            style={styles.durationSelectorRow}
            onPress={() => setExtendDropdownOpen((prev) => !prev)}
            accessibilityRole="combobox"
            accessibilityExpanded={extendDropdownOpen}
            accessibilityLabel={`مدت زمان تمدید، انتخاب شده: ${toPersianDigits(String(extendDays))} روز`}
          >
            <AppText variant="bodySm" color="secondary">
              مدت زمان تمدید
            </AppText>
            <View style={styles.durationSelectorValue}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {toPersianDigits(String(extendDays))} روز
              </AppText>
              <AppIcon
                name={extendDropdownOpen ? "ChevronUp" : "ChevronDown"}
                size={16}
                color={theme.colors.text.secondary}
              />
            </View>
          </Pressable>

          {/* Minimal Expandable Dropdown directly under the value */}
          {extendDropdownOpen ? (
            <View style={styles.dropdownMenu}>
              {EXTEND_OPTIONS.map((days) => {
                const selected = extendDays === days;
                return (
                  <Pressable
                    key={days}
                    onPress={() => {
                      setExtendDays(days);
                      setExtendDropdownOpen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${toPersianDigits(String(days))} روز`}
                    style={[
                      styles.dropdownItem,
                      selected && styles.dropdownItemSelected,
                    ]}
                  >
                    <AppText
                      variant="bodySm"
                      weight={selected ? "bold" : "regular"}
                      color={selected ? "primary" : "secondary"}
                    >
                      {toPersianDigits(String(days))} روز
                    </AppText>
                    {selected ? (
                      <AppIcon
                        name="Check"
                        size={16}
                        color={theme.colors.action.primaryDark}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {error ? (
            <AppText
              variant="bodySm"
              color="error"
              align="right"
              style={{ marginTop: theme.spacing.sm }}
            >
              {error}
            </AppText>
          ) : null}

          <Spacer size={28} />

          {/* Text action buttons located lower down, with Red Cancel */}
          <View style={styles.extendDialogTextActions}>
            <Pressable
              onPress={() => void handleExtendConfirm()}
              accessibilityRole="button"
              accessibilityLabel="تمدید"
              disabled={extend.isPending}
              style={({ pressed }) => [
                styles.dialogTextButton,
                pressed && { opacity: 0.7 },
              ]}
            >
              <AppText
                variant="labelLg"
                weight="bold"
                style={{ color: theme.colors.action.primaryDark }}
              >
                {extend.isPending ? "در حال تمدید..." : "تمدید"}
              </AppText>
            </Pressable>
            <Spacer size={16} horizontal />
            <Pressable
              onPress={() => setExtendOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="انصراف"
              style={({ pressed }) => [
                styles.dialogTextButton,
                pressed && { opacity: 0.7 },
              ]}
            >
              <AppText
                variant="labelLg"
                weight="bold"
                color="error"
              >
                انصراف
              </AppText>
            </Pressable>
          </View>
        </View>
      </Dialog>

      {/* Task Creation Category Sheet */}
      <CareTaskAddSheet
        visible={createTaskSheetOpen}
        onClose={() => setCreateTaskSheetOpen(false)}
        onSelectCategory={handleSelectTaskCategory}
      />
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[36] },
    errorBox: { flex: 1, justifyContent: "center", padding: theme.spacing.xxl },
    identityRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing[16],
      borderRadius: theme.radius.xl,
    },
    identityRightGroup: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing[12],
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    identityTextCol: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    identityName: {
      textAlign: "right",
    },
    identitySubName: {
      textAlign: "right",
    },
    editAliasButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
    createTaskButton: {
      ...theme.shadows.sm,
    },
    statusCard: {
      overflow: "hidden",
      borderRadius: theme.radius.xl,
      padding: 0,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    statusBand: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[14],
      minHeight: 52,
      marginBottom: theme.spacing[12],
    },
    statusBandRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      flex: 1,
    },
    statusDetailsButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: theme.spacing[8],
      paddingVertical: 4,
      borderRadius: theme.radius.full,
      backgroundColor: "transparent",
    },
    statusDetailsButtonPressed: {
      opacity: 0.65,
      backgroundColor: "transparent",
    },
    statusDetailsText: {
      color: "#FFFFFF",
      fontSize: 12,
    },
    statusBody: {
      paddingHorizontal: theme.spacing[20],
      paddingBottom: theme.spacing[16],
      gap: theme.spacing[8],
    },
    statusRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: theme.accessibility.touchTarget,
      paddingVertical: theme.spacing[12],
    },
    statusDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
    },
    flushExtendButton: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      backgroundColor: "transparent",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      paddingVertical: theme.spacing[12],
      paddingHorizontal: theme.spacing[16],
      borderBottomLeftRadius: theme.radius.xl,
      borderBottomRightRadius: theme.radius.xl,
      minHeight: 46,
    },
    flushExtendButtonPressed: {
      opacity: 0.65,
      backgroundColor: theme.colors.action.primarySoft,
    },
    operationsGroupContainer: {
      marginTop: theme.spacing[20],
    },
    compactRowDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginHorizontal: theme.spacing.lg,
    },
    notificationsCard: {
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      overflow: "hidden",
      padding: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    switchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing[8],
      paddingHorizontal: theme.spacing.sm,
      minHeight: theme.accessibility.touchTarget,
    },
    switchTextCol: {
      flex: 1,
      alignItems: "flex-end",
      justifyContent: "center",
      gap: 2,
    },
    labelAndBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    switchLabel: {
      textAlign: "right",
    },
    labelWithProRow: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: theme.spacing.sm,
    },
    switchWrapper: {
      transform: [{ scale: 0.85 }],
    },
    proBadge: {
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing[8],
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    proBadgeText: {
      color: "#FFFFFF",
      fontSize: 11,
      fontWeight: "700",
      lineHeight: 14,
    },
    revokeTextButton: {
      alignItems: "center",
      marginTop: theme.spacing[24],
      paddingVertical: theme.spacing[14],
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
    },
    dialogContent: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[16],
      paddingTop: theme.spacing[4],
    },
    dialogCenteredTitle: {
      paddingVertical: theme.spacing.xs,
    },
    dialogActions: { flexDirection: "row-reverse" },
    dialogButton: { flex: 1 },
    durationSelectorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing[8],
      paddingVertical: theme.spacing[10],
      minHeight: 44,
    },
    durationSelectorValue: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    dropdownMenu: {
      marginTop: theme.spacing.xs,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      overflow: "hidden",
    },
    dropdownItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[10],
    },
    dropdownItemSelected: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    extendDialogTextActions: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      paddingTop: theme.spacing.xs,
    },
    dialogTextButton: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
      minHeight: 36,
      justifyContent: "center",
      alignItems: "center",
    },
  });
