/**
 * ManageConnectionRequestsScreen — مدیریت دعوت‌ها (Phase 2 v3 Final).
 *
 * Requirements:
 * 1. Filter pills starting strictly from right (RTL row-reverse).
 * 2. 100% full-width flush status header banner on each invitation card.
 * 3. Clean card body with RTL metadata and a single row of circular icon-only action buttons:
 *    - Share / View QR & Code (Circular button, active for pending requests)
 *    - View Details (Circular button, opens comprehensive details & permissions sheet)
 *    - Revoke / Delete (Circular button with safety confirmation)
 *    - Regenerate / Extend (Circular button for expired/revoked requests)
 * 4. Permissions chips removed from the main card box and moved cleanly inside the Details Modal.
 * 5. Soft glowing brand shadow on the top "+ صدور دعوت‌نامه جدید" button.
 */

import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

import { Screen } from "@/src/components/layout/Screen";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import {
  useConnectionRequests,
  useRegenerateConnectionRequest,
  useRevokeConnectionRequest,
} from "../hooks/useConnections";
import {
  CONNECTION_PERMISSIONS,
  type ConnectionPermission,
} from "../constants/connectionTypes";
import { getJalaliMonthLabel, toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import type { ConnectionRequestResponse } from "../types/connection.types";

type Nav = NativeStackNavigationProp<
  CareNetworkStackParamList,
  "CareNetwork.ManageRequests"
>;

type FilterTab = "all" | "pending" | "accepted" | "expired_revoked";

function jalaliFormat(iso: string): string {
  const d = new Date(iso);
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const hours = d.getHours().toString().padStart(2, "0");
  const mins = d.getMinutes().toString().padStart(2, "0");
  return `${toPersianDigits(String(j.jd))} ${getJalaliMonthLabel(j.jm)} ${toPersianDigits(String(j.jy))} • ${toPersianDigits(hours)}:${toPersianDigits(mins)}`;
}

export function ManageConnectionRequestsScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(theme, insets.bottom), [theme, insets.bottom]);

  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [detailRequest, setDetailRequest] = useState<ConnectionRequestResponse | null>(null);

  const { data: requests, isLoading, isError, isRefetching, refetch } = useConnectionRequests();
  const regenerate = useRegenerateConnectionRequest();
  const revoke = useRevokeConnectionRequest();

  const allItems = useMemo(() => requests ?? [], [requests]);

  const filteredItems = useMemo(() => {
    switch (activeTab) {
      case "pending":
        return allItems.filter((r) => r.status === "pending");
      case "accepted":
        return allItems.filter((r) => r.status === "accepted");
      case "expired_revoked":
        return allItems.filter((r) => r.status === "expired" || r.status === "revoked");
      case "all":
      default:
        return allItems;
    }
  }, [allItems, activeTab]);

  const pendingCount = useMemo(
    () => allItems.filter((r) => r.status === "pending").length,
    [allItems],
  );

  const handleOpenCode = (req: ConnectionRequestResponse) => {
    navigation.navigate(Routes.CareNetwork.Code, {
      connectionRequestId: req.id,
      code: req.code ?? "",
      qrRef: req.qr_ref ?? "",
      expiresAt: req.expires_at,
    });
  };

  const handleRegenerate = (req: ConnectionRequestResponse) => {
    Alert.alert(
      "تمدید و صدور کد جدید",
      "یک کد اتصال و بارکد ۶ رقمی تازه با همین دسترسی‌ها صادر می‌شود. ادامه می‌دهید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "تولید کد جدید",
          onPress: async () => {
            try {
              const newReq = await regenerate.mutateAsync(req.id);
              Toast.show({
                type: "success",
                text1: "کد جدید با موفقیت ایجاد شد",
                position: "top",
              });
              setDetailRequest(null);
              navigation.navigate(Routes.CareNetwork.Code, {
                connectionRequestId: newReq.id,
                code: newReq.code,
                qrRef: newReq.qr_ref,
                expiresAt: newReq.expires_at,
              });
            } catch (err) {
              const msg = connectionErrorToMessage(
                err,
                "خطا در ایجاد کد جدید. لطفاً دوباره تلاش کنید.",
              );
              Toast.show({ type: "error", text1: msg, position: "top" });
            }
          },
        },
      ],
    );
  };

  const handleRevoke = (req: ConnectionRequestResponse) => {
    Alert.alert(
      "لغو دعوت‌نامه",
      "آیا مطمئن هستید؟ با لغو این دعوت‌نامه، دیگر امکان اتصال با این کد وجود نخواهد داشت.",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "لغو دعوت‌نامه",
          style: "destructive",
          onPress: async () => {
            try {
              await revoke.mutateAsync(req.id);
              Toast.show({
                type: "success",
                text1: "دعوت‌نامه با موفقیت لغو شد",
                position: "top",
              });
              setDetailRequest(null);
            } catch (err) {
              const msg = connectionErrorToMessage(
                err,
                "خطا در لغو دعوت‌نامه. لطفاً دوباره تلاش کنید.",
              );
              Toast.show({ type: "error", text1: msg, position: "top" });
            }
          },
        },
      ],
    );
  };

  const getStatusBadge = (status: ConnectionRequestResponse["status"]) => {
    switch (status) {
      case "pending":
        return {
          label: "در انتظار اتصال همراه",
          bg: theme.colors.status.successSoft,
          fg: theme.colors.status.success,
          icon: "Clock" as IconName,
        };
      case "accepted":
        return {
          label: "پذیرفته و متصل شد",
          bg: theme.colors.action.primarySoft,
          fg: theme.colors.action.primaryDark,
          icon: "CheckCircle2" as IconName,
        };
      case "expired":
        return {
          label: "منقضی شده",
          bg: theme.colors.status.warningSoft,
          fg: theme.colors.status.warning,
          icon: "Hourglass" as IconName,
        };
      case "revoked":
      case "rejected":
        return {
          label: "لغو شده",
          bg: theme.colors.status.errorSoft,
          fg: theme.colors.status.error,
          icon: "Ban" as IconName,
        };
      default:
        return {
          label: status,
          bg: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
          fg: theme.colors.text.secondary,
          icon: "KeyRound" as IconName,
        };
    }
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader
        title="مدیریت دعوت‌ها"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
      >
        {/* Top Direct Action Button with Soft Glow Shadow */}
        <View style={styles.topButtonWrapper}>
          <Button
            title="صدور دعوت‌نامه جدید"
            onPress={() => navigation.navigate(Routes.CareNetwork.Permissions)}
            variant="primary"
            leftIcon="Plus"
            fullWidth
            size="lg"
          />
        </View>

        <Spacer size={16} />

        {/* Doctor Directory / Health Hubs style Pill Filters Carousel (Strictly RTL starting right) */}
        <View style={styles.filtersWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersScrollContent}
          >
            {/* 1. All */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="فیلتر همه دعوت‌نامه‌ها"
              onPress={() => setActiveTab("all")}
              style={({ pressed }) => [
                styles.filterPill,
                activeTab === "all" ? styles.filterPillActive : styles.filterPillInactive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon
                name="LayoutGrid"
                size={14}
                color={
                  activeTab === "all"
                    ? theme.colors.action.primaryDark
                    : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelSm"
                style={[
                  styles.filterPillText,
                  activeTab === "all" && styles.filterPillTextActive,
                ]}
              >
                همه
              </AppText>
              <View
                style={[
                  styles.pillBadge,
                  activeTab === "all" ? styles.pillBadgeActive : styles.pillBadgeInactive,
                ]}
              >
                <AppText
                  variant="captionSm"
                  style={[
                    styles.pillBadgeText,
                    activeTab === "all" && styles.pillBadgeTextActive,
                  ]}
                >
                  {toPersianDigits(String(allItems.length))}
                </AppText>
              </View>
            </Pressable>

            {/* 2. Pending */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="فیلتر دعوت‌های در انتظار"
              onPress={() => setActiveTab("pending")}
              style={({ pressed }) => [
                styles.filterPill,
                activeTab === "pending" ? styles.filterPillActive : styles.filterPillInactive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon
                name="Clock"
                size={14}
                color={
                  activeTab === "pending"
                    ? theme.colors.action.primaryDark
                    : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelSm"
                style={[
                  styles.filterPillText,
                  activeTab === "pending" && styles.filterPillTextActive,
                ]}
              >
                در انتظار اتصال
              </AppText>
              {pendingCount > 0 ? (
                <View
                  style={[
                    styles.pillBadge,
                    activeTab === "pending" ? styles.pillBadgeActive : styles.pillBadgeInactive,
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    style={[
                      styles.pillBadgeText,
                      activeTab === "pending" && styles.pillBadgeTextActive,
                    ]}
                  >
                    {toPersianDigits(String(pendingCount))}
                  </AppText>
                </View>
              ) : null}
            </Pressable>

            {/* 3. Accepted */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="فیلتر دعوت‌های پذیرفته‌شده"
              onPress={() => setActiveTab("accepted")}
              style={({ pressed }) => [
                styles.filterPill,
                activeTab === "accepted" ? styles.filterPillActive : styles.filterPillInactive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon
                name="CheckCircle2"
                size={14}
                color={
                  activeTab === "accepted"
                    ? theme.colors.action.primaryDark
                    : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelSm"
                style={[
                  styles.filterPillText,
                  activeTab === "accepted" && styles.filterPillTextActive,
                ]}
              >
                پذیرفته‌شده
              </AppText>
            </Pressable>

            {/* 4. Expired & Revoked */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="فیلتر دعوت‌های منقضی و لغوشده"
              onPress={() => setActiveTab("expired_revoked")}
              style={({ pressed }) => [
                styles.filterPill,
                activeTab === "expired_revoked" ? styles.filterPillActive : styles.filterPillInactive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon
                name="Hourglass"
                size={14}
                color={
                  activeTab === "expired_revoked"
                    ? theme.colors.action.primaryDark
                    : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelSm"
                style={[
                  styles.filterPillText,
                  activeTab === "expired_revoked" && styles.filterPillTextActive,
                ]}
              >
                منقضی و لغو شده
              </AppText>
            </Pressable>
          </ScrollView>
        </View>

        <Spacer size={16} />

        {/* Content Body */}
        {isLoading ? (
          <LoadingState message="در حال بارگذاری دعوت‌نامه‌ها..." />
        ) : isError ? (
          <ErrorState message="خطا در بارگذاری دعوت‌نامه‌ها" onRetry={() => void refetch()} />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title="موردی یافت نشد"
            message={
              activeTab === "pending"
                ? "در حال حاضر هیچ کد اتصال فعالی در انتظار نیست."
                : "هیچ دعوت‌نامه‌ای در این بخش وجود ندارد."
            }
          />
        ) : (
          <View style={styles.list}>
            {filteredItems.map((req) => {
              const badge = getStatusBadge(req.status);
              const isPending = req.status === "pending";
              const isExpiredOrRevoked = req.status === "expired" || req.status === "revoked";

              return (
                <View key={req.id} style={styles.requestCard}>
                  {/* 100% Full-Width Flush Status Header Banner */}
                  <View style={[styles.statusHeaderBanner, { backgroundColor: badge.bg }]}>
                    <View style={styles.bannerStatusGroup}>
                      <AppIcon name={badge.icon} size={14} color={badge.fg} />
                      <AppText variant="captionSm" style={{ color: badge.fg, fontWeight: "700" }}>
                        {badge.label}
                      </AppText>
                    </View>
                    <AppText variant="captionSm" style={{ color: badge.fg, fontWeight: "500" }}>
                      {isPending ? "اعتبار کد: ۱۰ دقیقه" : ""}
                    </AppText>
                  </View>

                  {/* Card Body — RTL Metadata on Right, Circular Icon-Only Actions on Left */}
                  <View style={styles.cardBody}>
                    <View style={styles.cardInfoCol}>
                      <AppText variant="headingSm" style={{ color: theme.colors.text.primary }}>
                        دعوت‌نامه همراه مراقبت
                      </AppText>
                      <AppText variant="captionSm" color="tertiary" style={{ marginTop: 3 }}>
                        صدور: {jalaliFormat(req.created_at)}
                      </AppText>
                      <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                        {toPersianDigits(String(req.requested_permissions?.length ?? 0))} دسترسی مجاز تعیین شده
                      </AppText>
                    </View>

                    {/* Circular Action Buttons Row */}
                    <View style={styles.circularActionsRow}>
                      {/* 1. Share / View Code & QR (Pending only) */}
                      {isPending ? (
                        <Pressable
                          style={({ pressed }) => [
                            styles.circleActionBtn,
                            styles.circleActionPrimary,
                            pressed && { opacity: 0.75 },
                          ]}
                          onPress={() => handleOpenCode(req)}
                          accessibilityRole="button"
                          accessibilityLabel="اشتراک‌گذاری و نمایش کد ۶ رقمی"
                        >
                          <AppIcon name="QrCode" size={18} color={theme.colors.action.primaryDark} />
                        </Pressable>
                      ) : null}

                      {/* 2. Regenerate / Extend (Expired / Revoked only) */}
                      {isExpiredOrRevoked ? (
                        <Pressable
                          style={({ pressed }) => [
                            styles.circleActionBtn,
                            styles.circleActionPrimary,
                            pressed && { opacity: 0.75 },
                          ]}
                          onPress={() => handleRegenerate(req)}
                          accessibilityRole="button"
                          accessibilityLabel="تولید مجدد کد و تمدید"
                        >
                          <AppIcon name="RefreshCw" size={18} color={theme.colors.action.primaryDark} />
                        </Pressable>
                      ) : null}

                      {/* 3. View Details (Always available) */}
                      <Pressable
                        style={({ pressed }) => [
                          styles.circleActionBtn,
                          styles.circleActionNeutral,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => setDetailRequest(req)}
                        accessibilityRole="button"
                        accessibilityLabel="مشاهده جزئیات دعوت‌نامه"
                      >
                        <AppIcon name="Eye" size={18} color={theme.colors.text.primary} />
                      </Pressable>

                      {/* 4. Delete / Revoke (Pending only) */}
                      {isPending ? (
                        <Pressable
                          style={({ pressed }) => [
                            styles.circleActionBtn,
                            styles.circleActionDanger,
                            pressed && { opacity: 0.75 },
                          ]}
                          onPress={() => handleRevoke(req)}
                          accessibilityRole="button"
                          accessibilityLabel="لغو و حذف دعوت‌نامه"
                        >
                          <AppIcon name="Trash2" size={18} color={theme.colors.status.error} />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Comprehensive Details Modal / Sheet */}
      <Modal
        visible={!!detailRequest}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailRequest(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Pressable
                onPress={() => setDetailRequest(null)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="بستن"
              >
                <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
              </Pressable>
              <AppText variant="headingSm" style={{ color: theme.colors.text.primary }}>
                جزئیات دعوت‌نامه همراه
              </AppText>
            </View>

            {detailRequest ? (
              <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                {/* Status Callout */}
                <View
                  style={[
                    styles.modalStatusBox,
                    { backgroundColor: getStatusBadge(detailRequest.status).bg },
                  ]}
                >
                  <AppIcon
                    name={getStatusBadge(detailRequest.status).icon}
                    size={18}
                    color={getStatusBadge(detailRequest.status).fg}
                  />
                  <AppText
                    variant="bodyMd"
                    weight="bold"
                    style={{ color: getStatusBadge(detailRequest.status).fg }}
                  >
                    {getStatusBadge(detailRequest.status).label}
                  </AppText>
                </View>

                <Spacer size={16} />

                {/* Key Metadata Rows */}
                <View style={styles.metaGroup}>
                  <View style={styles.metaRow}>
                    <AppText variant="captionSm" color="tertiary">
                      نوع اتصال
                    </AppText>
                    <AppText variant="labelMd" style={{ color: theme.colors.text.primary }}>
                      همراه مراقبت
                    </AppText>
                  </View>

                  <View style={styles.metaDivider} />

                  <View style={styles.metaRow}>
                    <AppText variant="captionSm" color="tertiary">
                      تاریخ و ساعت صدور
                    </AppText>
                    <AppText variant="labelMd" style={{ color: theme.colors.text.primary }}>
                      {jalaliFormat(detailRequest.created_at)}
                    </AppText>
                  </View>

                  <View style={styles.metaDivider} />

                  <View style={styles.metaRow}>
                    <AppText variant="captionSm" color="tertiary">
                      مهلت انقضای کد اتصال
                    </AppText>
                    <AppText variant="labelMd" style={{ color: theme.colors.text.primary }}>
                      {jalaliFormat(detailRequest.expires_at)}
                    </AppText>
                  </View>

                  <View style={styles.metaDivider} />

                  <View style={styles.metaRow}>
                    <AppText variant="captionSm" color="tertiary">
                      مدت ارتباط پس از اتصال
                    </AppText>
                    <AppText variant="labelMd" style={{ color: theme.colors.text.primary }}>
                      {detailRequest.relationship_duration_days
                        ? `${toPersianDigits(String(detailRequest.relationship_duration_days))} روز`
                        : "دائمی (بدون محدودیت زمانی)"}
                    </AppText>
                  </View>
                </View>

                <Spacer size={20} />

                {/* Permissions Breakdown */}
                <AppText
                  variant="labelSm"
                  color="tertiary"
                  align="right"
                  style={{ marginBottom: theme.spacing.xs }}
                >
                  دسترسی‌های اعطاشده به همراه ({toPersianDigits(String(detailRequest.requested_permissions?.length ?? 0))} مورد):
                </AppText>

                <View style={styles.permsListContainer}>
                  {(detailRequest.requested_permissions ?? []).map((p, idx) => {
                    const found = CONNECTION_PERMISSIONS.find(
                      (cp) => cp.id.toUpperCase() === String(p).toUpperCase(),
                    );
                    const label = found?.label || String(p);

                    return (
                      <View
                        key={idx}
                        style={[
                          styles.permItemRow,
                          idx < (detailRequest.requested_permissions?.length ?? 0) - 1 &&
                            styles.permItemDivider,
                        ]}
                      >
                        <AppText variant="bodySm" style={{ color: theme.colors.text.primary, flex: 1, textAlign: "right" }}>
                          {label}
                        </AppText>
                        <AppIcon name="CheckCircle2" size={16} color={theme.colors.status.success} />
                      </View>
                    );
                  })}
                </View>

                <Spacer size={24} />

                {/* Action Buttons inside Details Sheet */}
                {detailRequest.status === "pending" ? (
                  <Button
                    title="نمایش کد ۶ رقمی و بارکد تصویری"
                    onPress={() => {
                      setDetailRequest(null);
                      handleOpenCode(detailRequest);
                    }}
                    variant="primary"
                    leftIcon="QrCode"
                    fullWidth
                    size="lg"
                  />
                ) : detailRequest.status === "expired" || detailRequest.status === "revoked" ? (
                  <Button
                    title="تولید مجدد کد و تمدید"
                    onPress={() => handleRegenerate(detailRequest)}
                    variant="primary"
                    leftIcon="RefreshCw"
                    fullWidth
                    size="lg"
                  />
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme, bottomInset: number) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing[16],
      paddingTop: theme.spacing[16],
      paddingBottom: Math.max(bottomInset, 20) + theme.spacing[32],
    },

    // Top action button with soft glow shadow
    topButtonWrapper: {
      borderRadius: theme.radius.lg,
      shadowColor: theme.colors.action.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 4,
    },

    // Pill filters carousel (Strictly RTL starting right)
    filtersWrapper: {
      width: "100%",
    },
    filtersScrollContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: 2,
    },
    filterPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: theme.radius.full,
      borderWidth: 1.2,
    },
    filterPillActive: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    filterPillInactive: {
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
    },
    filterPillText: {
      color: theme.colors.text.secondary,
      fontWeight: "500",
      fontSize: 13,
    },
    filterPillTextActive: {
      color: theme.colors.action.primaryDark,
      fontWeight: "700",
    },
    pillBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
    },
    pillBadgeActive: {
      backgroundColor: theme.colors.action.primary,
    },
    pillBadgeInactive: {
      backgroundColor: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
    },
    pillBadgeText: {
      fontSize: 11,
      fontWeight: "700",
      color: theme.colors.text.tertiary,
    },
    pillBadgeTextActive: {
      color: "#FFFFFF",
    },

    list: {
      gap: theme.spacing[12],
    },

    // Refined Invitation Card Box
    requestCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      ...theme.shadows.xs,
    },

    // 100% Full-Width Flush Status Header Banner
    statusHeaderBanner: {
      width: "100%",
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[16],
      paddingVertical: 8,
      minHeight: 36,
    },
    bannerStatusGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },

    // Card Body
    cardBody: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing[16],
      gap: theme.spacing.sm,
    },
    cardInfoCol: {
      flex: 1,
      alignItems: "flex-end",
    },

    // Circular Action Buttons Row
    circularActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    circleActionBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: StyleSheet.hairlineWidth,
    },
    circleActionPrimary: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    circleActionNeutral: {
      backgroundColor: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
      borderColor: theme.colors.border.secondary,
    },
    circleActionDanger: {
      backgroundColor: theme.colors.status.errorSoft,
      borderColor: theme.colors.status.error,
    },

    // Modal Sheet
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius["2xl"],
      borderTopRightRadius: theme.radius["2xl"],
      maxHeight: "85%",
      paddingTop: theme.spacing[16],
      paddingHorizontal: theme.spacing[16],
      paddingBottom: Math.max(bottomInset, 20) + theme.spacing[16],
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: theme.spacing[12],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    modalCloseBtn: {
      padding: 4,
    },
    modalScroll: {
      marginTop: theme.spacing[12],
      marginBottom: theme.spacing[16],
    },
    modalStatusBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: theme.radius.lg,
    },

    metaGroup: {
      backgroundColor: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[12],
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    metaDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },

    permsListContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    permItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      paddingHorizontal: 12,
      gap: 8,
    },
    permItemDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
  });
