/**
 * ConnectionDetailScreen — جزئیات همراه درمان (Care Circle), finalized.
 *
 * One relationship from the patient's perspective:
 *  1. Identity box with dynamic theme color background, smaller name typography & edit nickname sheet.
 *  2. Access status box: spacious, elegant card with flush semantic header, generous row heights,
 *     Jalali start & end dates, remaining days badge, and flush-attached extend button.
 *  3. Operations list matching Profile screen style (clean icon without background chip, no subtitles,
 *     all 6 care operations: Tasks, Calendar, Handovers, Report, Permissions, History).
 *  4. Notification settings with 3 channels (In-App/Push, SMS, AI Voice Call).
 *  5. Revoke action & minimal extend access dialog.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { Dialog } from "@/src/components/ui/Dialog";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { YaraBrandLoading } from "@/src/components/feedback/YaraBrandLoading";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import {
  useConnection,
  useExtendConnection,
  useRevokeConnection,
} from "../hooks/useConnections";
import { useSetNotificationMute } from "../hooks/useCareTasks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { CONNECTION_TYPE_LABELS } from "../constants/connectionTypes";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { getJalaliMonthLabel, toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { CompanionCustomizationSheet } from "../components/CompanionCustomizationSheet";
import {
  medicationAppearanceColor,
  medicationAppearanceFill,
} from "@/src/features/treatment/utils/medicationAppearance";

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

/** Operations row matching the Profile screen compact row style (no icon background chip, no subtitles). */
function ProfileStyleCompactRow({
  icon,
  title,
  onPress,
}: {
  icon: IconName;
  title: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.compactRow, pressed && styles.compactRowPressed]}
    >
      <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
      <AppText variant="bodyMd" weight="medium" align="right" style={styles.compactRowText} numberOfLines={1}>
        {title}
      </AppText>
      <AppIcon name={icon} size={20} color={theme.colors.action.primary} />
    </Pressable>
  );
}

export function ConnectionDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { connectionId } = route.params;
  const isOffline = useIsOffline();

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

  const [error, setError] = useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDropdownOpen, setExtendDropdownOpen] = useState(false);
  const [customizationOpen, setCustomizationOpen] = useState(false);
  const [extendDays, setExtendDays] = useState<number>(30);
  const [nowMs] = useState(() => Date.now());

  if (isLoading) {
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
  const displayName = customAlias || connection.custom_alias?.trim() || originalName;

  const colorId = customization?.colorId !== undefined
    ? customization.colorId
    : (connection.theme_color || null);

  const smsEnabled = customization?.sms_enabled !== undefined
    ? customization.sms_enabled
    : true;

  const callEnabled = customization?.call_enabled !== undefined
    ? customization.call_enabled
    : true;

  const nameParts = displayName.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : (nameParts[0]?.slice(0, 1) ?? "");

  // Dynamic appearance colors
  const boxBg = colorId
    ? medicationAppearanceColor(theme, colorId)
    : theme.colors.action.primarySoft;
  const avatarBg = colorId
    ? medicationAppearanceFill(theme, colorId)
    : theme.colors.background.surface;
  const avatarTextColor = colorId
    ? "#FFFFFF"
    : theme.colors.action.primaryDark;

  // Semantic status banner mapping
  const band = isRevoked
    ? {
        bg: theme.colors.status.error,
        fg: "#FFFFFF",
        icon: "Ban" as const,
        text: "دسترسی این همراه لغو شده است",
        buttonText: "تمدید دسترسی",
      }
    : isExpired
      ? {
          bg: theme.colors.status.error,
          fg: "#FFFFFF",
          icon: "Clock3" as const,
          text: "مهلت دسترسی این همراه به پایان رسیده است",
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
            text: "دسترسی این همراه فعال است",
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

        {/* 1. Identity section with dynamic theme color background & refined smaller typography */}
        <View style={[styles.identityRow, { backgroundColor: boxBg }]}>
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            <AppText variant="bodyLg" weight="bold" style={{ color: avatarTextColor }}>
              {initials || "—"}
            </AppText>
          </View>
          <View style={styles.identityTextCol}>
            <View style={styles.nameWithEditRow}>
              <AppText variant="bodyLg" weight="bold" align="right" numberOfLines={1} style={styles.identityName}>
                {displayName}
              </AppText>
              <Pressable
                onPress={() => setCustomizationOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="شخصی‌سازی نام و رنگ همراه"
                style={styles.editAliasButton}
              >
                <AppIcon name="Edit3" size={14} color={theme.colors.action.primaryDark} />
              </Pressable>
            </View>
            {originalName !== displayName ? (
              <AppText variant="captionSm" color="secondary" align="right" numberOfLines={1}>
                نام حساب: {originalName}
              </AppText>
            ) : null}
          </View>
          <View style={styles.typeBadge}>
            <AppIcon name="Shield" size={12} color={theme.colors.text.inverse} />
            <AppText variant="labelSm" weight="bold" style={{ color: theme.colors.text.inverse }}>
              {CONNECTION_TYPE_LABELS[connection.connection_type] ?? "مراقب"}
            </AppText>
          </View>
        </View>

        <Spacer size={16} />

        {/* 2. Access status box (Generous, spacious, elegant and eye-catching) */}
        <Card variant="elevated" style={styles.statusCard}>
          <View style={[styles.statusBand, { backgroundColor: band.bg }]}>
            <AppIcon name={band.icon} size={18} color={band.fg} />
            <AppText variant="labelMd" weight="bold" align="center" style={{ color: band.fg }}>
              {band.text}
            </AppText>
          </View>

          <View style={styles.statusBody}>
            {/* Start Date */}
            <View style={styles.statusRow}>
              <View style={styles.statusRowLabelCol}>
                <AppText variant="bodyMd" weight="medium" color="secondary" align="right">
                  تاریخ شروع دسترسی
                </AppText>
              </View>
              <View style={styles.statusRowValueCol}>
                <AppText variant="bodyMd" weight="bold" color="primary">
                  {jalaliLabel(connection.created_at)}
                </AppText>
              </View>
            </View>

            <View style={styles.statusDivider} />

            {/* End Date / Expiry */}
            {isActive ? (
              connection.expires_at ? (
                <View style={styles.statusRow}>
                  <View style={styles.statusRowLabelCol}>
                    <AppText variant="bodyMd" weight="medium" color="secondary" align="right">
                      تاریخ پایان دسترسی
                    </AppText>
                  </View>
                  <View style={styles.statusRowValueColWithBadge}>
                    <AppText variant="bodyMd" weight="bold" color="primary">
                      {jalaliLabel(connection.expires_at)}
                    </AppText>
                    {daysLeft !== null ? (
                      <View style={styles.daysBadge}>
                        <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                          {toPersianDigits(String(daysLeft))} روز مانده
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : (
                <View style={styles.statusRow}>
                  <View style={styles.statusRowLabelCol}>
                    <AppText variant="bodyMd" weight="medium" color="secondary" align="right">
                      مدت اعتبار
                    </AppText>
                  </View>
                  <View style={styles.statusRowValueCol}>
                    <AppText variant="bodyMd" weight="bold" color="primary">
                      بدون انقضا (دائمی)
                    </AppText>
                  </View>
                </View>
              )
            ) : (
              <View style={styles.statusRow}>
                <View style={styles.statusRowLabelCol}>
                  <AppText variant="bodyMd" weight="medium" color="secondary" align="right">
                    تاریخ پایان دسترسی
                  </AppText>
                </View>
                <View style={styles.statusRowValueCol}>
                  <AppText variant="bodyMd" weight="bold" color="primary">
                    {connection.revoked_at
                      ? jalaliLabel(connection.revoked_at)
                      : connection.expires_at
                        ? jalaliLabel(connection.expires_at)
                        : "—"}
                  </AppText>
                </View>
              </View>
            )}
          </View>

          {/* Dynamic Extension Button: Flush attached to bottom of card */}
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
              <AppIcon name="CalendarPlus" size={20} color={theme.colors.text.inverse} />
              <AppText variant="labelLg" weight="bold" style={{ color: theme.colors.text.inverse }}>
                {band.buttonText}
              </AppText>
            </Pressable>
          ) : null}
        </Card>

        {/* 3. Operations List matching Profile hub rows (no icon background chip, no subtitles, all 6 items) */}
        <SectionTitle>عملیات و مدیریت</SectionTitle>
        <Card variant="flat" style={styles.operationsCard}>
          {isActive ? (
            <>
              <ProfileStyleCompactRow
                icon="ListChecks"
                title="وظایف مراقبت"
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.Tasks, {
                    connectionId: connection.id,
                    patientId: connection.target_person_id,
                  })
                }
              />
              <View style={styles.compactRowDivider} />
              <ProfileStyleCompactRow
                icon="CalendarDays"
                title="تقویم مشترک"
                onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
              />
              <View style={styles.compactRowDivider} />
              <ProfileStyleCompactRow
                icon="ArrowLeftRight"
                title="انتقال مسئولیت"
                onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
              />
              <View style={styles.compactRowDivider} />
              <ProfileStyleCompactRow
                icon="FileText"
                title="گزارش مراقبت"
                onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
              />
              <View style={styles.compactRowDivider} />
              <ProfileStyleCompactRow
                icon="ShieldCheck"
                title="مشاهده و ویرایش دسترسی‌ها"
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.EditPermissions, {
                    connectionId: connection.id,
                  })
                }
              />
              <View style={styles.compactRowDivider} />
            </>
          ) : null}

          <ProfileStyleCompactRow
            icon="History"
            title="تاریخچهٔ رابطه و دسترسی"
            onPress={() =>
              navigation.navigate(Routes.CareNetwork.Activity, {
                connectionId: connection.id,
              })
            }
          />
        </Card>

        {/* 4. Notifications Management (3 Channels: In-App, SMS, Voice Call) */}
        {isActive ? (
          <>
            <SectionTitle>تنظیمات اعلان‌ها</SectionTitle>
            <Card variant="flat" style={styles.notificationsCard}>
              {/* Channel 1: In-App / Push */}
              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <AppText variant="bodyMd" weight="medium" align="right">
                    اعلان‌های درون‌برنامه‌ای (Push)
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    دریافت پیام و رویدادهای درمانی این همراه در اپلیکیشن
                  </AppText>
                </View>
                <AnimatedSwitch
                  label="اعلان‌های درون‌برنامه‌ای"
                  value={!connection.notification_muted}
                  onValueChange={(active) => {
                    void setMute.mutateAsync({
                      connectionId: connection.id,
                      muted: !active,
                    });
                  }}
                  accessibilityHint="خاموش یا روشن کردن دریافت اعلان‌های درون‌برنامه‌ای"
                />
              </View>

              <View style={styles.compactRowDivider} />

              {/* Channel 2: SMS */}
              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <AppText variant="bodyMd" weight="medium" align="right">
                    اطلاع‌رسانی از طریق پیامک (SMS)
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    ارسال پیامک برای هشدارهای مهم و یادآوری‌های دارویی
                  </AppText>
                </View>
                <AnimatedSwitch
                  label="اطلاع‌رسانی از طریق پیامک"
                  value={smsEnabled}
                  onValueChange={(active) => {
                    setCustomization(connection.id, { sms_enabled: active });
                  }}
                  accessibilityHint="خاموش یا روشن کردن پیامک‌های این همراه"
                />
              </View>

              <View style={styles.compactRowDivider} />

              {/* Channel 3: AI Voice Call */}
              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <AppText variant="bodyMd" weight="medium" align="right">
                    اطلاع‌رسانی از طریق تماس هوشمند (AI Call)
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    تماس صوتی خودکار در صورت عدم پاسخگویی یا شرایط اضطراری
                  </AppText>
                </View>
                <AnimatedSwitch
                  label="اطلاع‌رسانی از طریق تماس هوشمند"
                  value={callEnabled}
                  onValueChange={(active) => {
                    setCustomization(connection.id, { call_enabled: active });
                  }}
                  accessibilityHint="خاموش یا روشن کردن تماس‌های هوشمند این همراه"
                />
              </View>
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

      {/* Extend access Dialog (Redesigned with minimal dropdown and bottom-right text buttons) */}
      <Dialog visible={extendOpen} onClose={() => setExtendOpen(false)} title="تمدید دسترسی">
        <View style={styles.dialogContent}>
          {/* Duration Selector Row */}
          <Pressable
            style={styles.durationSelectorRow}
            onPress={() => setExtendDropdownOpen((prev) => !prev)}
            accessibilityRole="combobox"
            accessibilityExpanded={extendDropdownOpen}
            accessibilityLabel={`مدت زمان تمدید، انتخاب شده: ${toPersianDigits(String(extendDays))} روز`}
          >
            <AppText variant="bodyMd" weight="medium" color="primary">
              مدت زمان تمدید
            </AppText>
            <View style={styles.durationSelectorValue}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {toPersianDigits(String(extendDays))} روز
              </AppText>
              <AppIcon
                name={extendDropdownOpen ? "ChevronUp" : "ChevronDown"}
                size={18}
                color={theme.colors.text.secondary}
              />
            </View>
          </Pressable>

          {/* Minimal Expandable Dropdown */}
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

          <Spacer size={20} />

          {/* Text action buttons located at the bottom right */}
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
                weight="medium"
                style={{ color: theme.colors.text.secondary }}
              >
                انصراف
              </AppText>
            </Pressable>
          </View>
        </View>
      </Dialog>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[36] },
    errorBox: { flex: 1, justifyContent: "center", padding: theme.spacing.xxl },
    identityRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
      borderRadius: theme.radius.xl,
      padding: theme.spacing[16],
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    identityTextCol: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    nameWithEditRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    identityName: {
      flexShrink: 1,
    },
    editAliasButton: {
      width: 28,
      height: 28,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    typeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xxs,
      backgroundColor: theme.colors.status.info,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      alignSelf: "center",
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
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[14],
      margin: 0,
    },
    statusBody: {
      paddingHorizontal: theme.spacing[20],
      paddingVertical: theme.spacing[18],
      gap: theme.spacing[14],
    },
    statusRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 36,
    },
    statusRowLabelCol: {
      flex: 1,
      alignItems: "flex-start",
    },
    statusRowValueCol: {
      alignItems: "flex-end",
    },
    statusRowValueColWithBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    statusDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
    daysBadge: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing[10],
      paddingVertical: theme.spacing.xxs,
    },
    flushExtendButton: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.action.primary,
      paddingVertical: theme.spacing[16],
      paddingHorizontal: theme.spacing[16],
      borderBottomLeftRadius: theme.radius.xl,
      borderBottomRightRadius: theme.radius.xl,
    },
    flushExtendButtonPressed: {
      opacity: 0.88,
    },
    operationsCard: {
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      overflow: "hidden",
      padding: 0,
    },
    compactRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      minHeight: theme.accessibility.touchTarget,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing[12],
      gap: theme.spacing.md,
    },
    compactRowPressed: {
      backgroundColor: theme.colors.action.primaryFaint,
    },
    compactRowText: {
      flex: 1,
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
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    switchRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    switchTextCol: {
      flex: 1,
      minWidth: 0,
      gap: 2,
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
    dialogActions: { flexDirection: "row-reverse" },
    dialogButton: { flex: 1 },
    durationSelectorRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[14],
      paddingVertical: theme.spacing[12],
      minHeight: 48,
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
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[12],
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
