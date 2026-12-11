/**
 * ConnectionDetailScreen — جزئیات همراه درمان (Care Circle), finalized.
 *
 * One relationship from the patient's perspective:
 *  1. Identity box with customizable avatar color & nickname (alias) edit sheet.
 *  2. Access status box: white text with full semantic background, larger icon,
 *     dedicated remaining days sub-box, and flush-attached dynamic colored extension button.
 *  3. Operations list styled like Profile Screen menu rows (icon chip right, chevron left).
 *  4. Clean privacy container with link to Yara's data protection policies.
 *  5. Management area with flipped RTL switch layout and AI Voice Call / SMS escalation alerts.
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
  const [customizationOpen, setCustomizationOpen] = useState(false);
  const [privacyPolicyOpen, setPrivacyPolicyOpen] = useState(false);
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

  const avatarBg = colorId
    ? medicationAppearanceColor(theme, colorId)
    : theme.colors.background.surface;
  const avatarTextColor = colorId
    ? medicationAppearanceFill(theme, colorId)
    : theme.colors.action.primaryDark;

  // Semantic status banner mapping (white text + semantic solid background)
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
          message="شما آفلاین هستید؛ اطلاعات ذخیره‌شدهٔ این همراه نمایش داده می‌شود. برای بررسی وضعیت دسترسی به اینترنت متصل شوید."
        />
        {error ? <ErrorBanner message={error} /> : null}

        {/* 1 — Identity box with Edit Nickname & Theme Color */}
        <View style={styles.identityRow}>
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            {initials ? (
              <AppText variant="headingMd" weight="bold" style={{ color: avatarTextColor }}>
                {initials}
              </AppText>
            ) : (
              <AppIcon name="User" size={28} color={avatarTextColor} />
            )}
          </View>
          <View style={styles.identityTextCol}>
            <View style={styles.nameWithEditRow}>
              <AppText variant="headingMd" weight="bold" numberOfLines={1} style={styles.identityName}>
                {displayName}
              </AppText>
              <Pressable
                onPress={() => setCustomizationOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="ویرایش نام مستعار و رنگ همراه"
                style={styles.editAliasButton}
              >
                <AppIcon name="Pencil" size={16} color={theme.colors.action.primaryDark} />
              </Pressable>
            </View>
            {originalName !== displayName ? (
              <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                نام حساب: {originalName}
              </AppText>
            ) : null}
          </View>
          <View style={styles.typeBadge}>
            <AppIcon name="HeartHandshake" size={14} color={theme.colors.text.inverse} />
            <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.text.inverse }}>
              {CONNECTION_TYPE_LABELS[connection.connection_type]}
            </AppText>
          </View>
        </View>

        {/* 2 — Access status box with solid semantic header and remaining days sub-box */}
        <SectionTitle>وضعیت دسترسی</SectionTitle>
        <Card padding="none" style={styles.statusCard}>
          {/* Header Band: Full Semantic Background with White Text and 24px Icon */}
          <View style={[styles.statusBand, { backgroundColor: band.bg }]}>
            <AppIcon name={band.icon} size={24} color={band.fg} />
            <AppText variant="bodyMd" weight="bold" align="right" style={{ color: band.fg, flex: 1 }}>
              {band.text}
            </AppText>
          </View>

          <View style={styles.statusBody}>
            {/* If Active & Time-boxed: Dedicated Clean Remaining Days Sub-Box */}
            {isActive && daysLeft !== null ? (
              <View style={styles.remainingDaysBox}>
                <View style={styles.remainingDaysHeader}>
                  <View style={styles.daysBadge}>
                    <AppText variant="headingSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                      {toPersianDigits(String(daysLeft))}
                    </AppText>
                    <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                      {toPersianDigits(String(daysLeft))} روز مانده
                    </AppText>
                  </View>
                  <View style={styles.remainingDaysTexts}>
                    <AppText variant="bodyMd" weight="bold" align="right">
                      زمان باقی‌مانده تا پایان دسترسی
                    </AppText>
                    <AppText variant="captionSm" color="secondary" align="right">
                      پس از اتمام زمان، دسترسی همراه متوقف می‌شود مگر اینکه تمدید گردد.
                    </AppText>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.kvRow}>
                  <AppText variant="bodySm" color="secondary">تاریخ شروع دسترسی</AppText>
                  <AppText variant="bodySm" weight="medium">{jalaliLabel(connection.created_at)}</AppText>
                </View>
                <View style={styles.kvRow}>
                  <AppText variant="bodySm" color="secondary">تاریخ انقضای دسترسی</AppText>
                  <AppText variant="bodySm" weight="medium">
                    {connection.expires_at ? jalaliLabel(connection.expires_at) : "بدون انقضا"}
                  </AppText>
                </View>
              </View>
            ) : (
              <View style={styles.inactiveDateBox}>
                <View style={styles.kvRow}>
                  <AppText variant="bodySm" color="secondary">شروع دسترسی</AppText>
                  <AppText variant="bodySm">{jalaliLabel(connection.created_at)}</AppText>
                </View>
                <View style={styles.kvRow}>
                  <AppText variant="bodySm" color="secondary">پایان دسترسی</AppText>
                  <AppText variant="bodySm">
                    {connection.expires_at
                      ? isExpired
                        ? `${jalaliLabel(connection.expires_at)} (به پایان رسیده)`
                        : jalaliLabel(connection.expires_at)
                      : "بدون انقضا"}
                  </AppText>
                </View>
                {connection.revoked_at ? (
                  <View style={styles.kvRow}>
                    <AppText variant="bodySm" color="secondary">تاریخ لغو</AppText>
                    <AppText variant="bodySm" color="error">{jalaliLabel(connection.revoked_at)}</AppText>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          {/* Extend / Renew Button: Attached Flush to the Bottom of Status Card (only if expires_at & not revoked) */}
          {connection.expires_at && !isRevoked ? (
            <Pressable
              onPress={() => setExtendOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={band.buttonText}
              style={({ pressed }) => [
                styles.flushExtendButton,
                pressed && styles.flushExtendButtonPressed,
              ]}
            >
              <AppIcon name="CalendarClock" size={20} color="#FFFFFF" />
              <AppText variant="bodyMd" weight="bold" style={{ color: "#FFFFFF" }}>
                {band.buttonText}
              </AppText>
            </Pressable>
          ) : null}
        </Card>

        {/* 3 — Care operations (Profile Screen row style) */}
        <SectionTitle>عملیات مراقبتی</SectionTitle>
        <Card padding="none" style={styles.operationsCard}>
          {isActive ? (
            <>
              <ProfileStyleOperationRow
                icon="ListChecks"
                title="وظایف مراقبت"
                subtitle="مشاهده، ایجاد و مدیریت وظایف روزانه همراه"
                onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="CalendarDays"
                title="تقویم مشترک"
                subtitle="برنامه درمانی و موعدهای ثبت سلامت"
                onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="ArrowLeftRight"
                title="واگذاری مسئولیت"
                subtitle="انتقال مسئولیت مراقبت به همراه دیگر"
                onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="FileText"
                title="گزارش مراقبت"
                subtitle="خلاصه پایبندی و سوابق دارویی مشترک"
                onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="Bell"
                title="تنظیمات اعلان‌ها"
                subtitle="سفارشی‌سازی یادآورها و اعلان‌های حساس"
                onPress={() => navigation.navigate(Routes.CareNetwork.NotificationSettings)}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="ShieldCheck"
                title="مشاهده و ویرایش دسترسی‌ها"
                subtitle="کنترل سطوح دسترسی به پرونده سلامت"
                onPress={() => navigation.navigate(Routes.CareNetwork.EditPermissions, { connectionId })}
              />
              <View style={styles.rowDivider} />
              <ProfileStyleOperationRow
                icon="History"
                title="تاریخچهٔ رابطه و دسترسی"
                subtitle="ثبت لاگ تغییرات و اقدامات مراقبتی"
                onPress={() => navigation.navigate(Routes.CareNetwork.Activity, { connectionId })}
              />
            </>
          ) : (
            <View style={styles.inactiveOpsBox}>
              <ProfileStyleOperationRow
                icon="History"
                title="تاریخچهٔ رابطه و دسترسی"
                subtitle="ثبت لاگ تغییرات و اقدامات مراقبتی"
                onPress={() => navigation.navigate(Routes.CareNetwork.Activity, { connectionId })}
              />
            </View>
          )}
        </Card>

        {/* 4 — Privacy & patient control box (Standalone label removed, generous padding, text button) */}
        <Spacer size={16} />
        <Card padding="lg" style={styles.privacyCard}>
          <View style={styles.privacyHead}>
            <AppIcon name="ShieldCheck" size={22} color={theme.colors.action.primaryDark} />
            <AppText variant="bodyMd" weight="bold" align="right" style={styles.privacyTitle}>
              کنترل اطلاعات سلامت شما همیشه در اختیار شماست
            </AppText>
          </View>
          <AppText variant="bodySm" color="secondary" align="right" style={styles.privacyBody}>
            این همراه فقط به بخش‌هایی دسترسی دارد که شما صراحتاً اجازه داده‌اید. هر زمان بخواهید می‌توانید
            دسترسی‌ها را ویرایش کرده یا ارتباط را به‌طور کامل لغو کنید؛ کلیه تغییرات بدون تاخیر روی سرور امن یارا اعمال می‌شود.
          </AppText>

          <Spacer size={12} />

          <Pressable
            onPress={() => setPrivacyPolicyOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="بیشتر با سیاست‌های یارا آشنا شوید"
            style={styles.privacyTextButton}
          >
            <AppText variant="labelMd" weight="bold" color="brand">
              بیشتر با سیاست‌های یارا آشنا شوید
            </AppText>
            <AppIcon name="ChevronLeft" size={16} color={theme.colors.action.primaryDark} />
          </Pressable>
        </Card>

        {/* 5 — Management: Notification switch & AI Voice Call / SMS escalation alerts + Quiet revoke */}
        <SectionTitle>مدیریت دسترسی</SectionTitle>
        {isActive ? (
          <>
            <Card padding="md" style={styles.managementCard}>
              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <AppText variant="bodyMd" weight="semibold" align="right">
                    اعلان‌های این همراه
                  </AppText>
                </View>
                <AnimatedSwitch
                  label="اعلان‌های این همراه"
                  value={!connection.notification_muted}
                  onValueChange={(on) =>
                    void setMute
                      .mutateAsync({ connectionId, muted: !on })
                      .catch((err: unknown) =>
                        setError(connectionErrorToMessage(err, "خطا در تغییر وضعیت اعلان‌ها.")),
                      )
                  }
                  accessibilityHint="روشن یا خاموش‌کردن اعلان‌های مربوط به همین رابطه"
                />
              </View>
            </Card>

            <Pressable
              onPress={() => setRevokeOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="لغو دسترسی این همراه"
              style={styles.revokeTextButton}
            >
              <AppText variant="bodyMd" weight="bold" style={{ color: theme.colors.status.error }}>
                لغو دسترسی
              </AppText>
            </Pressable>
          </>
        ) : (
          <AppText variant="bodySm" color="secondary" align="right">
            {isRevoked
              ? "این دسترسی لغو شده است و این همراه دیگر به اطلاعات شما دسترسی ندارد."
              : "مهلت این دسترسی به پایان رسیده است. برای دسترسی دوباره، از دکمه تمدید استفاده کرده یا دعوت تازه‌ای بسازید."}
          </AppText>
        )}

        <Spacer size={32} />
      </ScrollView>

      {/* Companion Alias & Color Customization BottomSheet */}
      <CompanionCustomizationSheet
        visible={customizationOpen}
        connectionId={connectionId}
        originalName={originalName}
        onClose={() => setCustomizationOpen(false)}
      />

      {/* Privacy Policy Dialog */}
      <Dialog
        visible={privacyPolicyOpen}
        onClose={() => setPrivacyPolicyOpen(false)}
        title="حریم خصوصی و حفاظت از داده‌ها در یارا"
      >
        <View style={styles.dialogContent}>
          <AppText variant="bodyMd" align="right" style={{ lineHeight: 22 }}>
            در سامانه سلامت یارا، داده‌های سلامت متعلق به شخص بیمار است و اشتراک‌گذاری آن‌ها مبتنی بر اصل رضایت آگاهانه و تفکیک دسترسی (Granular Consent) انجام می‌شود.
          </AppText>
          <Spacer size={12} />
          <AppText variant="bodySm" color="secondary" align="right" style={{ lineHeight: 20 }}>
            • کلیه داده‌های بالینی و هویتی با رمزنگاری پیشرفته ذخیره و منتقل می‌شوند.{"\n"}
            • همراه فقط در بازه زمانی تعیین‌شده و با مجوزهای اعطا شده امکان مشاهده دارد.{"\n"}
            • لغو دسترسی به صورت بلادرنگ و برگشت‌ناپذیر اعمال می‌شود.
          </AppText>
          <Spacer size={16} />
          <Button title="متوجه شدم" variant="primary" onPress={() => setPrivacyPolicyOpen(false)} fullWidth />
        </View>
      </Dialog>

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

      {/* Extend access Dialog */}
      <Dialog visible={extendOpen} onClose={() => setExtendOpen(false)} title="تمدید دسترسی">
        <View style={styles.dialogContent}>
          <AppText variant="bodyMd" align="right">
            دسترسی {displayName} تا {connection.expires_at ? jalaliLabel(connection.expires_at) : "—"} اعتبار دارد.
            چند روز تمدید شود؟
          </AppText>
          <View style={styles.extendChips}>
            {EXTEND_OPTIONS.map((days) => {
              const selected = extendDays === days;
              return (
                <Pressable
                  key={days}
                  onPress={() => setExtendDays(days)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${toPersianDigits(String(days))} روز`}
                  style={[
                    styles.extendChip,
                    selected
                      ? { backgroundColor: theme.colors.action.primary, borderColor: theme.colors.action.primary }
                      : { backgroundColor: theme.colors.background.surface, borderColor: theme.colors.border.secondary },
                  ]}
                >
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    style={{ color: selected ? theme.colors.text.inverse : theme.colors.text.primary }}
                  >
                    {toPersianDigits(String(days))} روز
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {error ? (
            <AppText variant="bodySm" color="error" align="right" style={{ marginTop: theme.spacing.sm }}>
              {error}
            </AppText>
          ) : null}
          <Spacer size={16} />
          <View style={styles.dialogActions}>
            <View style={styles.dialogButton}>
              <Button title="تمدید دسترسی" loading={extend.isPending} onPress={() => void handleExtendConfirm()} />
            </View>
            <Spacer size={12} horizontal />
            <View style={styles.dialogButton}>
              <Button title="انصراف" variant="secondary" onPress={() => setExtendOpen(false)} />
            </View>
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
      backgroundColor: theme.colors.action.primarySoft,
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
    },
    statusBand: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[14],
    },
    statusBody: {
      padding: theme.spacing[16],
    },
    remainingDaysBox: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[14],
      gap: theme.spacing[10],
    },
    remainingDaysHeader: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
    },
    daysBadge: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing[14],
      paddingVertical: theme.spacing[8],
      alignItems: "center",
      justifyContent: "center",
    },
    remainingDaysTexts: {
      flex: 1,
      gap: 2,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
    inactiveDateBox: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
      gap: theme.spacing[6],
    },
    kvRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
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
    inactiveOpsBox: {
      padding: theme.spacing[16],
    },
    privacyCard: {
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 0,
      borderRadius: theme.radius.xl,
      padding: theme.spacing[18],
    },
    privacyHead: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    privacyTitle: {
      flex: 1,
    },
    privacyBody: {
      marginTop: theme.spacing.sm,
      lineHeight: 24,
    },
    privacyTextButton: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: theme.spacing.xxs,
      paddingVertical: theme.spacing.xs,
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
      marginTop: theme.spacing[24],
      paddingVertical: theme.spacing[16],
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
    extendChips: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
      marginTop: theme.spacing[16],
    },
    extendChip: {
      borderWidth: 1,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing.sm,
    },
  });
