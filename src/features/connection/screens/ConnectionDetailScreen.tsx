/**
 * ConnectionDetailScreen — جزئیات همراه درمان (Care Circle), finalized.
 *
 * One relationship from the patient's perspective:
 *  1. Identity box with dynamic theme color background & nickname edit sheet.
 *  2. Access status box: flush-attached centered semantic header, Jalali start & end dates.
 *  3. Operations list: Care Tasks, Care Handovers, Edit Permissions, Activity Log.
 *  4. Notifications management with flipped RTL switch.
 *  5. Revoke action & redesigned minimal extend access dialog.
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
      style={{ marginBottom: theme.spacing[12], marginTop: theme.spacing[20] }}
    >
      {children}
    </AppText>
  );
}

/** Operations row matching the Profile hub row design pattern (P2-08/P2-14). */
function ProfileStyleOperationRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [styles.profileRow, pressed && styles.profileRowPressed]}
    >
      <View style={styles.profileIconChip}>
        <AppIcon name={icon} size={20} color={theme.colors.action.primaryDark} />
      </View>
      <View style={styles.profileRowTexts}>
        <AppText variant="bodyMd" weight="medium" align="right" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="captionSm" color="secondary" align="right" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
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

  const getAlias = useCompanionCustomizationStore((s) => s.getAlias);
  const getColorId = useCompanionCustomizationStore((s) => s.getColorId);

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
  const displayName = getAlias(connectionId, originalName);
  const colorId = getColorId(connectionId, null);

  const nameParts = displayName.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : (nameParts[0]?.slice(0, 1) ?? "");

  // Box background adapts dynamically to the chosen theme color
  const boxBg = colorId
    ? medicationAppearanceColor(theme, colorId)
    : theme.colors.action.primarySoft;
  const avatarBg = colorId
    ? medicationAppearanceFill(theme, colorId)
    : theme.colors.background.surface;
  const avatarTextColor = colorId
    ? "#FFFFFF"
    : theme.colors.action.primaryDark;

  // Semantic status banner mapping (white text + flush centered header)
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

        {/* 1. Identity section with dynamic theme color background & edit nickname */}
        <View style={[styles.identityRow, { backgroundColor: boxBg }]}>
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            <AppText variant="headingLg" weight="bold" style={{ color: avatarTextColor }}>
              {initials || "—"}
            </AppText>
          </View>
          <View style={styles.identityTextCol}>
            <View style={styles.nameWithEditRow}>
              <AppText variant="headingMd" weight="bold" align="right" numberOfLines={1} style={styles.identityName}>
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

        {/* 2. Access status box (centered flush header, Jalali start & end dates) */}
        <Card variant="elevated" style={styles.statusCard}>
          <View style={[styles.statusBand, { backgroundColor: band.bg }]}>
            <AppIcon name={band.icon} size={18} color={band.fg} />
            <AppText variant="labelMd" weight="bold" align="center" style={{ color: band.fg }}>
              {band.text}
            </AppText>
          </View>

          <View style={styles.statusBody}>
            {/* Start Date */}
            <View style={styles.kvRow}>
              <AppText variant="bodySm" color="secondary">تاریخ شروع دسترسی</AppText>
              <AppText variant="bodySm" weight="medium">{jalaliLabel(connection.created_at)}</AppText>
            </View>

            <View style={styles.divider} />

            {/* End Date / Expiry */}
            {isActive ? (
              connection.expires_at ? (
                <View style={styles.kvRow}>
                  <AppText variant="bodySm" color="secondary">تاریخ پایان دسترسی</AppText>
                  <View style={styles.kvValue}>
                    <AppText variant="bodySm" weight="bold">{jalaliLabel(connection.expires_at)}</AppText>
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
                <View style={styles.kvRow}>
                  <AppText variant="bodySm" color="secondary">مدت اعتبار</AppText>
                  <AppText variant="bodySm" weight="bold">بدون انقضا (دائمی)</AppText>
                </View>
              )
            ) : (
              <View style={styles.kvRow}>
                <AppText variant="bodySm" color="secondary">تاریخ پایان دسترسی</AppText>
                <AppText variant="bodySm" weight="bold">
                  {connection.revoked_at
                    ? jalaliLabel(connection.revoked_at)
                    : connection.expires_at
                      ? jalaliLabel(connection.expires_at)
                      : "—"}
                </AppText>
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
              <AppIcon name="CalendarPlus" size={18} color={theme.colors.text.inverse} />
              <AppText variant="labelLg" weight="bold" style={{ color: theme.colors.text.inverse }}>
                {band.buttonText}
              </AppText>
            </Pressable>
          ) : null}
        </Card>

        {/* 3. Operations List styled like Profile screen rows */}
        <SectionTitle>عملیات و مدیریت</SectionTitle>
        <Card variant="elevated" style={styles.operationsCard}>
          {isActive ? (
            <>
              <ProfileStyleOperationRow
                icon="CheckSquare"
                title="وظایف مراقبت"
                subtitle="مشاهده و تخصیص اقدامات درمانی این همراه"
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.Tasks, {
                    connectionId: connection.id,
                    patientId: connection.target_person_id,
                  })
                }
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="Repeat"
                title="انتقال مسئولیت"
                subtitle="تحویل شیفت و سپردن مراقبت به همراه دیگر"
                onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="Shield"
                title="مشاهده و ویرایش دسترسی‌ها"
                subtitle="تعیین مجوزهای مشاهده پرونده، داروها و گزارش‌ها"
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.EditPermissions, {
                    connectionId: connection.id,
                  })
                }
              />
              <View style={styles.rowDivider} />
            </>
          ) : null}

          <ProfileStyleOperationRow
            icon="Clock"
            title="تاریخچهٔ رابطه و دسترسی"
            subtitle="لاگ کامل ورودها، ویرایش‌ها و تغییرات انجام‌شده"
            onPress={() =>
              navigation.navigate(Routes.CareNetwork.Activity, {
                connectionId: connection.id,
              })
            }
          />
        </Card>

        {/* 4. Notifications Management */}
        {isActive ? (
          <>
            <SectionTitle>تنظیمات اعلان‌ها</SectionTitle>
            <Card variant="elevated" style={styles.managementCard}>
              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <AppText variant="bodyMd" weight="medium" align="right">
                    اعلان‌های این همراه
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    دریافت پیام و رویدادهای مربوط به اقدامات درمانی این همراه
                  </AppText>
                </View>
                <AnimatedSwitch
                  label="اعلان‌های این همراه"
                  value={!connection.notification_muted}
                  onValueChange={(active) => {
                    void setMute.mutateAsync({
                      connectionId: connection.id,
                      muted: !active,
                    });
                  }}
                  accessibilityHint="خاموش یا روشن کردن دریافت پیام‌های این همراه"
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
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[32] },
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
      width: 56,
      height: 56,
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
    },
    statusBand: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[10],
      margin: 0,
    },
    statusBody: {
      padding: theme.spacing[16],
      gap: theme.spacing[10],
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
    kvRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    kvValue: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    daysBadge: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
    },
    flushExtendButton: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.action.primary,
      paddingVertical: theme.spacing[14],
      paddingHorizontal: theme.spacing[16],
      borderBottomLeftRadius: theme.radius.xl,
      borderBottomRightRadius: theme.radius.xl,
    },
    flushExtendButtonPressed: {
      opacity: 0.88,
    },
    operationsCard: {
      borderRadius: theme.radius.xl,
      overflow: "hidden",
    },
    profileRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing[14],
      paddingHorizontal: theme.spacing[16],
    },
    profileRowPressed: {
      backgroundColor: theme.colors.action.primaryFaint,
    },
    profileIconChip: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    profileRowTexts: {
      flex: 1,
      gap: 2,
    },
    rowDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginHorizontal: theme.spacing[16],
    },
    managementCard: {
      borderRadius: theme.radius.xl,
    },
    switchRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    switchTextCol: {
      flex: 1,
      minWidth: 0,
    },
    revokeTextButton: {
      alignItems: "center",
      marginTop: theme.spacing[20],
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
