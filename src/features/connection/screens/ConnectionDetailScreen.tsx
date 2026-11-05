/**
 * ConnectionDetailScreen — جزئیات همراه درمان (Care Circle), finalized.
 *
 * One relationship from the patient's perspective: an identity box, an
 * access-status box whose header band carries the state (green active /
 * yellow expiring soon / red ended — icon + text, never color alone),
 * a compact care-operations list (tasks, calendar, handovers, report,
 * notification settings, permissions, history), a privacy note, and the
 * management area: a wizard-style switch for this relationship's
 * notifications and a quiet red text action for revocation, confirmed in
 * the app's canonical Dialog.
 *
 * Permissions live on their own page («دسترسی‌های همراه», the edit screen);
 * activity lives on the history page. This screen shows neither inline.
 * Extension is real: POST /connections/:id/extend (owner-only, server-side).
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
import { LoadingState } from "@/src/components/feedback/LoadingState";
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

function OperationRow({
  icon,
  label,
  onPress,
}: {
  icon: "ListChecks" | "CalendarDays" | "ArrowLeftRight" | "FileText" | "Bell" | "ShieldCheck" | "History";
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
      style={({ pressed }) => [styles.opRow, pressed && styles.opRowPressed]}
    >
      <View style={styles.opIcon}>
        <AppIcon name={icon} size={20} color={theme.colors.action.primaryDark} />
      </View>
      <AppText variant="bodyMd" style={styles.opLabel}>
        {label}
      </AppText>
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
  const [error, setError] = useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDays, setExtendDays] = useState<number>(30);
  const [nowMs] = useState(() => Date.now());

  if (isLoading) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="جزئیات همراه" onBack={() => navigation.goBack()} />
        <LoadingState message="در حال بارگذاری اطلاعات همراه…" />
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

  const name = connection.counterparty_display_name?.trim() || "بدون نام";
  const nameParts = name.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : (nameParts[0]?.slice(0, 1) ?? "");

  const band = isRevoked
    ? {
        bg: theme.colors.status.errorSoft,
        fg: theme.colors.status.error,
        icon: "Ban" as const,
        text: "دسترسی این همراه لغو شده است",
      }
    : isExpired
      ? {
          bg: theme.colors.status.errorSoft,
          fg: theme.colors.status.error,
          icon: "Clock3" as const,
          text: "مهلت دسترسی این همراه به پایان رسیده است",
        }
      : isNearExpiry
        ? {
            bg: theme.colors.status.warningSoft,
            fg: theme.colors.status.warning,
            icon: "Clock3" as const,
            text: "دسترسی این همراه به‌زودی به پایان می‌رسد",
          }
        : {
            bg: theme.colors.status.successSoft,
            fg: theme.colors.status.success,
            icon: "ShieldCheck" as const,
            text: "دسترسی این همراه فعال است",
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

        {/* 1 — Identity box */}
        <View style={styles.identityRow}>
          <View style={styles.avatar}>
            {initials ? (
              <AppText variant="headingMd" style={{ color: theme.colors.action.primaryDark }}>
                {initials}
              </AppText>
            ) : (
              <AppIcon name="User" size={28} color={theme.colors.action.primaryDark} />
            )}
          </View>
          <AppText variant="headingMd" numberOfLines={1} style={styles.identityName}>
            {name}
          </AppText>
          <View style={styles.typeBadge}>
            <AppIcon name="HeartHandshake" size={14} color={theme.colors.text.inverse} />
            <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.text.inverse }}>
              {CONNECTION_TYPE_LABELS[connection.connection_type]}
            </AppText>
          </View>
        </View>

        {/* 2 — Access status box */}
        <SectionTitle>وضعیت دسترسی</SectionTitle>
        <Card padding="none" style={styles.statusCard}>
          <View style={[styles.statusBand, { backgroundColor: band.bg }]}>
            <AppIcon name={band.icon} size={20} color={band.fg} />
            <AppText variant="bodyMd" weight="bold" align="center" style={{ color: band.fg, flex: 1 }}>
              {band.text}
            </AppText>
          </View>
          <View style={styles.statusBody}>
            <View style={styles.kvRow}>
              <AppText variant="bodySm" color="secondary">شروع دسترسی</AppText>
              <AppText variant="bodySm">{jalaliLabel(connection.created_at)}</AppText>
            </View>
            <View style={styles.kvRow}>
              <AppText variant="bodySm" color="secondary">پایان دسترسی</AppText>
              <View style={styles.kvValue}>
                {daysLeft !== null ? (
                  <View
                    style={[
                      styles.daysChip,
                      {
                        backgroundColor: isNearExpiry
                          ? theme.colors.status.warningSoft
                          : theme.colors.action.primarySoft,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{
                        color: isNearExpiry ? theme.colors.status.warning : theme.colors.action.primaryDark,
                      }}
                    >
                      {toPersianDigits(String(daysLeft))} روز مانده
                    </AppText>
                  </View>
                ) : null}
                <AppText variant="bodySm">
                  {connection.expires_at
                    ? isExpired
                      ? `${jalaliLabel(connection.expires_at)} (به پایان رسیده)`
                      : jalaliLabel(connection.expires_at)
                    : "بدون انقضا"}
                </AppText>
              </View>
            </View>
            {connection.revoked_at ? (
              <View style={styles.kvRow}>
                <AppText variant="bodySm" color="secondary">تاریخ لغو</AppText>
                <AppText variant="bodySm" color="error">{jalaliLabel(connection.revoked_at)}</AppText>
              </View>
            ) : null}
            {connection.expires_at && !isRevoked ? (
              <Button
                title="تمدید دسترسی"
                onPress={() => setExtendOpen(true)}
                variant="outline"
                fullWidth
                leftIcon="CalendarClock"
                style={{ marginTop: theme.spacing.sm }}
              />
            ) : null}
          </View>
        </Card>

        {/* 3+4 — Care operations (permissions & history live on their own pages) */}
        <SectionTitle>عملیات مراقبتی</SectionTitle>
        <Card padding="sm">
          {isActive ? (
            <>
              <OperationRow
                icon="ListChecks"
                label="وظایف مراقبت"
                onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
              />
              <OperationRow
                icon="CalendarDays"
                label="تقویم مشترک"
                onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
              />
              <OperationRow
                icon="ArrowLeftRight"
                label="واگذاری مسئولیت"
                onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
              />
              <OperationRow
                icon="FileText"
                label="گزارش مراقبت"
                onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
              />
              <OperationRow
                icon="Bell"
                label="تنظیمات اعلان‌ها"
                onPress={() => navigation.navigate(Routes.CareNetwork.NotificationSettings)}
              />
              <OperationRow
                icon="ShieldCheck"
                label="مشاهده و ویرایش دسترسی‌ها"
                onPress={() => navigation.navigate(Routes.CareNetwork.EditPermissions, { connectionId })}
              />
            </>
          ) : null}
          <OperationRow
            icon="History"
            label="تاریخچهٔ رابطه و دسترسی"
            onPress={() => navigation.navigate(Routes.CareNetwork.Activity, { connectionId })}
          />
        </Card>

        {/* Privacy & patient control */}
        <SectionTitle>حریم خصوصی</SectionTitle>
        <Card padding="md" style={styles.privacyCard}>
          <View style={styles.privacyHead}>
            <AppIcon name="ShieldCheck" size={20} color={theme.colors.action.primaryDark} />
            <AppText variant="bodyMd" weight="bold" align="center">
              کنترل اطلاعات سلامت شما همیشه در اختیار شماست.
            </AppText>
          </View>
          <AppText variant="bodySm" color="secondary" align="center" style={styles.privacyBody}>
            این همراه فقط به بخش‌هایی دسترسی دارد که شما اجازه داده‌اید. هر زمان بخواهید می‌توانید
            دسترسی‌ها را تغییر دهید یا این دسترسی را به‌طور کامل لغو کنید؛ لغو دسترسی روی سرور اعمال
            می‌شود.
          </AppText>
        </Card>

        {/* 6+7 — Management: notification switch + quiet revoke */}
        <SectionTitle>مدیریت دسترسی</SectionTitle>
        {isActive ? (
          <>
            <Card padding="md">
              <View style={styles.switchRow}>
                <AppText variant="bodyMd" weight="semibold" align="right" style={styles.switchText}>
                  اعلان‌های این همراه
                </AppText>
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
          <AppText variant="bodySm" color="secondary">
            {isRevoked
              ? "این دسترسی لغو شده است و این همراه دیگر به اطلاعات شما دسترسی ندارد."
              : "مهلت این دسترسی به پایان رسیده است. برای دسترسی دوباره، از صفحهٔ شبکهٔ مراقبت دعوت تازه‌ای بسازید."}
          </AppText>
        )}
        <Spacer size={32} />
      </ScrollView>

      {/* 7 — Revoke confirmation (canonical app Dialog, right-aligned) */}
      <Dialog visible={revokeOpen} onClose={() => setRevokeOpen(false)} title="لغو دسترسی">
        <View style={styles.dialogContent}>
          <AppText variant="bodyMd" align="right">
            آیا از لغو دسترسی {name} مطمئن هستید؟
          </AppText>
          <AppText variant="bodySm" color="secondary" align="right" style={{ marginTop: theme.spacing.sm }}>
            پس از لغو دسترسی، این فرد دیگر نباید بتواند به اطلاعات و عملیات مجاز قبلی دسترسی داشته باشد.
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

      {/* 2 — Extend access (real backend capability) */}
      <Dialog visible={extendOpen} onClose={() => setExtendOpen(false)} title="تمدید دسترسی">
        <View style={styles.dialogContent}>
        <AppText variant="bodyMd" align="right">
          دسترسی {name} تا {connection.expires_at ? jalaliLabel(connection.expires_at) : "—"} اعتبار دارد.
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
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    identityName: { flex: 1, minWidth: 0 },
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
    statusCard: { overflow: "hidden" },
    statusBand: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[12],
    },
    statusBody: { padding: theme.spacing[16] },
    kvRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.xs,
    },
    kvValue: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    daysChip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.full,
    },
    opRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
    },
    opRowPressed: { backgroundColor: theme.colors.action.primaryFaint },
    opIcon: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    opLabel: { flex: 1, textAlign: "right" },
    privacyCard: { backgroundColor: theme.colors.action.primarySoft, borderWidth: 0 },
    privacyHead: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
    },
    privacyBody: { marginTop: theme.spacing.sm, lineHeight: 22 },
    switchRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    switchText: { flex: 1, minWidth: 0, gap: theme.spacing.xxs },
    revokeTextButton: {
      alignItems: "center",
      marginTop: theme.spacing[32],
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
