/**
 * ConnectionDetailScreen — جزئیات همراه درمان (Care Circle).
 *
 * One relationship from the patient's perspective: who this companion is,
 * whether access is active / expired / revoked, exactly which permissions
 * are on or off (grouped in patient language — مشاهده / ثبت / مدیریت stay
 * distinct, never implied), the care operations this relationship supports,
 * recent relationship activity, and the management actions the backend
 * actually offers (edit permissions, per-relationship mute, revoke).
 *
 * Honesty rules enforced here:
 *  - Dates render in Jalali from the server's authoritative timestamps;
 *    "expired" is derived from expires_at, never an invented status.
 *  - No extend/suspend action: the backend has no such endpoint.
 *  - Revocation is confirmed by the backend before we leave the screen.
 *  - While offline, cached data is labeled as cached (OfflineBanner).
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { ConnectionTypeBadge } from "../components/ConnectionTypeBadge";
import { useConnection, useRevokeConnection } from "../hooks/useConnections";
import { useConnectionActivity, useSetNotificationMute } from "../hooks/useCareTasks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import {
  CONNECTION_PERMISSIONS,
  CONNECTION_TYPE_LABELS,
  PERMISSION_CAPABILITY_DESCRIPTIONS,
  PERMISSION_CAPABILITY_LABELS,
  PERMISSION_CATEGORY_LABELS,
  PERMISSION_CATEGORY_ORDER,
  hasPermission,
  permissionCapability,
  permissionLabel,
} from "../constants/connectionTypes";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { getJalaliMonthLabel, toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Detail">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.Detail">;

const ACTIVITY_EVENT_LABELS: Record<string, string> = {
  CONNECTION_REQUEST_CREATED: "دعوت همراهی ساخته شد",
  CONNECTION_REQUEST_REVOKED: "دعوت پس گرفته شد",
  CONNECTION_ACCEPTED: "دعوت پذیرفته و رابطه فعال شد",
  CONNECTION_REJECTED: "دعوت رد شد",
  CONNECTION_PERMISSIONS_UPDATED: "مجوزهای دسترسی تغییر کرد",
  CONNECTION_REVOKED: "رابطهٔ مراقبتی پایان یافت",
  RELATIONSHIP_CONSENT_GRANTED: "رضایت رابطه ثبت شد",
  RELATIONSHIP_CONSENT_WITHDRAWN: "رضایت رابطه پس گرفته شد",
};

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
  const activity = useConnectionActivity(connectionId);
  const revoke = useRevokeConnection();
  const setMute = useSetNotificationMute();
  const [error, setError] = useState<string | null>(null);
  // Snapshot of "now" for expiry derivation — recomputed on each mount /
  // refetch render cycle, never a ticking render-time clock.
  const [nowMs] = useState(() => Date.now());

  const groupedPermissions = useMemo(() => {
    if (!connection) return [];
    return PERMISSION_CATEGORY_ORDER.map((category) => ({
      category,
      label: PERMISSION_CATEGORY_LABELS[category] ?? category,
      items: CONNECTION_PERMISSIONS.filter((p) => p.category === category),
    })).filter((g) => g.items.length > 0);
  }, [connection]);

  const handleRevoke = () => {
    const name = connection?.counterparty_display_name?.trim() || "این همراه";
    Alert.alert(
      "لغو دسترسی",
      `آیا از لغو دسترسی ${name} مطمئن هستید؟\n\nپس از لغو دسترسی، این فرد دیگر نباید بتواند به اطلاعات و عملیات مجاز قبلی دسترسی داشته باشد.`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "لغو دسترسی",
          style: "destructive",
          onPress: async () => {
            try {
              await revoke.mutateAsync(connectionId);
              navigation.goBack();
            } catch (err) {
              setError(
                connectionErrorToMessage(err, "خطا در لغو دسترسی. لطفاً دوباره تلاش کنید."),
              );
            }
          },
        },
      ],
    );
  };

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
    expiresAtMs !== null && !isExpired
      ? Math.ceil((expiresAtMs - nowMs) / 86_400_000)
      : null;

  const name = connection.counterparty_display_name?.trim() || "بدون نام";
  const nameParts = name.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : (nameParts[0]?.slice(0, 1) ?? "");
  const grantedCount = CONNECTION_PERMISSIONS.filter((p) =>
    hasPermission(connection.permissions, p.id),
  ).length;
  const recentActivity = (activity.data?.items ?? []).slice(0, 3);

  const statusLine = isRevoked
    ? { icon: "Ban" as const, text: "دسترسی این همراه لغو شده است.", color: theme.colors.status.error }
    : isExpired
      ? { icon: "Clock3" as const, text: "مهلت دسترسی این همراه به پایان رسیده است.", color: theme.colors.status.error }
      : { icon: "ShieldCheck" as const, text: "دسترسی این همراه فعال است.", color: theme.colors.action.primaryDark };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="جزئیات همراه" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
      >
        <OfflineBanner
          visible={isOffline}
          message="شما آفلاین هستید؛ اطلاعات ذخیره‌شدهٔ این همراه نمایش داده می‌شود. برای بررسی وضعیت دسترسی به اینترنت متصل شوید."
        />
        {error ? <ErrorBanner message={error} /> : null}

        {/* A — Identity */}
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
          <View style={styles.identityText}>
            <AppText variant="headingMd" numberOfLines={1}>
              {name}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              همراه درمان شما
              {connection.connection_type
                ? ` · ${CONNECTION_TYPE_LABELS[connection.connection_type]}`
                : ""}
            </AppText>
          </View>
          <ConnectionTypeBadge type={connection.connection_type} size="md" />
        </View>

        {/* B — Relationship status & access summary */}
        <SectionTitle>وضعیت دسترسی</SectionTitle>
        <Card padding="md">
          <View style={styles.statusLine}>
            <AppIcon name={statusLine.icon} size={20} color={statusLine.color} />
            <AppText variant="bodyMd" weight="bold" style={{ color: statusLine.color, flex: 1 }}>
              {statusLine.text}
            </AppText>
          </View>
          <Spacer size={12} />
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
                  : `${jalaliLabel(connection.expires_at)}${daysLeft !== null ? ` · ${toPersianDigits(String(daysLeft))} روز مانده` : ""}`
                : "بدون انقضا"}
            </AppText>
          </View>
          {connection.revoked_at ? (
            <View style={styles.kvRow}>
              <AppText variant="bodySm" color="secondary">تاریخ لغو</AppText>
              <AppText variant="bodySm" color="error">{jalaliLabel(connection.revoked_at)}</AppText>
            </View>
          ) : null}
          <View style={styles.kvRow}>
            <AppText variant="bodySm" color="secondary">دسترسی‌های فعال</AppText>
            <AppText variant="bodySm">{toPersianDigits(String(grantedCount))} مورد</AppText>
          </View>
        </Card>

        {/* C — Permissions, grouped in patient language */}
        <SectionTitle>مجوزهای دسترسی</SectionTitle>
        {groupedPermissions.map((group) => (
          <View key={group.category} style={styles.permGroup}>
            <AppText variant="labelMd" style={styles.permGroupTitle}>
              {group.label}
            </AppText>
            <Card padding="md">
              {group.items.map((p, idx) => {
                const granted = hasPermission(connection.permissions, p.id);
                const capability = permissionCapability(p.id);
                return (
                  <View
                    key={p.id}
                    style={[styles.permRow, idx > 0 && styles.permRowBorder]}
                    accessibilityLabel={`${permissionLabel(p.id)}: ${granted ? "فعال" : "غیرفعال"}`}
                  >
                    <AppIcon
                      name={granted ? "CheckCircle2" : "MinusCircle"}
                      size={20}
                      color={granted ? theme.colors.action.primary : theme.colors.text.tertiary}
                    />
                    <View style={styles.permText}>
                      <AppText variant="bodyMd" color={granted ? "primary" : "tertiary"}>
                        {permissionLabel(p.id)}
                      </AppText>
                      <AppText variant="captionSm" color="tertiary">
                        {PERMISSION_CAPABILITY_LABELS[capability]} —{" "}
                        {PERMISSION_CAPABILITY_DESCRIPTIONS[capability]}
                      </AppText>
                    </View>
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{
                        color: granted ? theme.colors.action.primaryDark : theme.colors.text.tertiary,
                      }}
                    >
                      {granted ? "فعال" : "غیرفعال"}
                    </AppText>
                  </View>
                );
              })}
            </Card>
            {group.category === "symptom" ? (
              <AppText variant="captionSm" color="tertiary" style={styles.sensitiveNote}>
                خلق‌وخو و علائم اطلاعات حساسی است و فقط با اجازهٔ صریح شما برای همراه فعال می‌شود.
              </AppText>
            ) : null}
          </View>
        ))}

        {/* D — Care operations (only while access is genuinely active) */}
        {isActive ? (
          <>
            <SectionTitle>عملیات مراقبتی</SectionTitle>
            <Card padding="sm">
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
            </Card>
          </>
        ) : null}

        {/* E — Recent activity (server audit, parties only) */}
        {recentActivity.length > 0 ? (
          <>
            <SectionTitle>فعالیت‌های اخیر</SectionTitle>
            <Card padding="md">
              {recentActivity.map((item, idx) => (
                <View key={`${item.timestamp}-${idx}`} style={[styles.activityRow, idx > 0 && styles.permRowBorder]}>
                  <AppIcon name="History" size={16} color={theme.colors.text.tertiary} />
                  <View style={styles.permText}>
                    <AppText variant="bodySm">
                      {ACTIVITY_EVENT_LABELS[item.event] ?? "رویداد رابطه"}
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      {jalaliLabel(item.timestamp)}
                    </AppText>
                  </View>
                </View>
              ))}
              <Pressable
                onPress={() => navigation.navigate(Routes.CareNetwork.Activity, { connectionId })}
                accessibilityRole="button"
                accessibilityLabel="مشاهدهٔ همهٔ تاریخچهٔ رابطه"
                style={styles.seeAll}
              >
                <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                  مشاهدهٔ همهٔ تاریخچه
                </AppText>
                <AppIcon name="ChevronLeft" size={16} color={theme.colors.action.primaryDark} />
              </Pressable>
            </Card>
          </>
        ) : (
          <>
            <SectionTitle>فعالیت‌های اخیر</SectionTitle>
            <Pressable
              onPress={() => navigation.navigate(Routes.CareNetwork.Activity, { connectionId })}
              accessibilityRole="button"
              accessibilityLabel="تاریخچهٔ رابطه و دسترسی"
              style={styles.historyLink}
            >
              <AppIcon name="History" size={18} color={theme.colors.action.primaryDark} />
              <AppText variant="bodyMd" style={styles.opLabel}>
                تاریخچهٔ رابطه و دسترسی
              </AppText>
              <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
            </Pressable>
          </>
        )}

        {/* F — Privacy & patient control */}
        <SectionTitle>حریم خصوصی</SectionTitle>
        <Card padding="md" style={styles.privacyCard}>
          <View style={styles.statusLine}>
            <AppIcon name="ShieldCheck" size={20} color={theme.colors.action.primaryDark} />
            <AppText variant="bodyMd" weight="bold" style={{ flex: 1 }}>
              کنترل اطلاعات سلامت شما همیشه در اختیار شماست.
            </AppText>
          </View>
          <AppText variant="bodySm" color="secondary" style={styles.privacyBody}>
            این همراه فقط به بخش‌هایی دسترسی دارد که شما اجازه داده‌اید. هر زمان
            بخواهید می‌توانید دسترسی‌ها را تغییر دهید یا این دسترسی را به‌طور کامل
            لغو کنید؛ لغو دسترسی روی سرور اعمال می‌شود.
          </AppText>
        </Card>

        {/* G — Relationship management (backend-supported actions only) */}
        {isActive ? (
          <>
            <SectionTitle>مدیریت دسترسی</SectionTitle>
            <Button
              title="ویرایش دسترسی‌ها"
              onPress={() => navigation.navigate(Routes.CareNetwork.EditPermissions, { connectionId })}
              variant="outline"
              fullWidth
              leftIcon="Settings"
            />
            <Spacer size={12} />
            <Button
              title={
                connection.notification_muted
                  ? "فعال‌کردن اعلان‌های این رابطه"
                  : "بی‌صدا کردن اعلان‌های این رابطه"
              }
              onPress={() =>
                void setMute.mutateAsync({ connectionId, muted: !connection.notification_muted }).catch((err: unknown) =>
                  setError(connectionErrorToMessage(err, "خطا در تغییر وضعیت اعلان‌ها.")),
                )
              }
              variant="outline"
              fullWidth
              leftIcon={connection.notification_muted ? "BellOff" : "Bell"}
              loading={setMute.isPending}
            />
            <Spacer size={12} />
            <Button
              title="لغو دسترسی"
              onPress={handleRevoke}
              variant="destructive"
              fullWidth
              loading={revoke.isPending}
            />
          </>
        ) : (
          <>
            <SectionTitle>مدیریت دسترسی</SectionTitle>
            <AppText variant="bodySm" color="secondary">
              {isRevoked
                ? "این دسترسی لغو شده است و این همراه دیگر به اطلاعات شما دسترسی ندارد."
                : "مهلت این دسترسی به پایان رسیده است. برای دسترسی دوباره، از صفحهٔ شبکهٔ مراقبت دعوت تازه‌ای بسازید."}
            </AppText>
          </>
        )}
        <Spacer size={32} />
      </ScrollView>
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
    identityText: { flex: 1, minWidth: 0 },
    statusLine: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    kvRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.xs,
    },
    permGroup: { marginBottom: theme.spacing[16] },
    permGroupTitle: { marginBottom: theme.spacing.sm },
    permRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
    },
    permRowBorder: { borderTopWidth: 1, borderTopColor: theme.colors.border.secondary },
    permText: { flex: 1, minWidth: 0 },
    sensitiveNote: { marginTop: theme.spacing.sm },
    opRow: {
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
    opLabel: { flex: 1 },
    activityRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
    },
    seeAll: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xxs,
      paddingTop: theme.spacing.sm,
    },
    historyLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[16],
    },
    privacyCard: { backgroundColor: theme.colors.action.primarySoft, borderWidth: 0 },
    privacyBody: { marginTop: theme.spacing.sm, lineHeight: 22 },
  });
