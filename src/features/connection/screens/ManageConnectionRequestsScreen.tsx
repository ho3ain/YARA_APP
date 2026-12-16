/**
 * ManageConnectionRequestsScreen — مدیریت دعوت‌ها (Phase 2 v3 Final).
 *
 * Requirements:
 * 1. Dedicated YARA Delete Confirmation Modal without header, with red danger delete button and YARA typography.
 * 2. Scrollable content inside Details Modal for long permissions lists.
 * 3. Side-by-side key-value layout in Details Modal (Label on right, Value on left). Code validity displayed as duration (e.g. «۱۰ دقیقه»).
 * 4. Permissions section inside popup uses strictly the label «مجوزها».
 * 5. Popup bottom actions: Centered circular icon-only action buttons side-by-side (Share/Regenerate + Delete).
 * 6. Filter carousel strictly starts from the right with «همه» at the rightmost edge on initial load.
 */

import React, { useMemo, useRef, useState } from "react";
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
  const [deletingRequest, setDeletingRequest] = useState<ConnectionRequestResponse | null>(null);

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

  const executeDelete = async () => {
    if (!deletingRequest) return;
    try {
      await revoke.mutateAsync(deletingRequest.id);
      Toast.show({
        type: "success",
        text1: "دعوت‌نامه با موفقیت حذف شد",
        position: "top",
      });
      setDeletingRequest(null);
      if (detailRequest?.id === deletingRequest.id) {
        setDetailRequest(null);
      }
    } catch (err) {
      const msg = connectionErrorToMessage(
        err,
        "خطا در حذف دعوت‌نامه. لطفاً دوباره تلاش کنید.",
      );
      Toast.show({ type: "error", text1: msg, position: "top" });
    }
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

        {/* Doctor Directory / Health Hubs style Pill Filters Carousel (Strictly starts right) */}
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
                <View
                  key={req.id}
                  style={[
                    styles.requestCard,
                    isExpiredOrRevoked && styles.requestCardExpired,
                  ]}
                >
                  {/* 100% Full-Width Flush Status Header Banner */}
                  <View
                    style={[
                      styles.statusHeaderBanner,
                      { backgroundColor: badge.bg },
                      isExpiredOrRevoked && styles.statusHeaderBannerExpired,
                    ]}
                  >
                    <View style={styles.bannerStatusGroup}>
                      <AppIcon name={badge.icon} size={14} color={badge.fg} />
                      <AppText
                        variant="captionSm"
                        style={{
                          color: badge.fg,
                          fontWeight: "700",
                          opacity: isExpiredOrRevoked ? 0.8 : 1,
                        }}
                      >
                        {badge.label}
                      </AppText>
                    </View>
                    <AppText
                      variant="captionSm"
                      style={{
                        color: badge.fg,
                        fontWeight: "500",
                        opacity: isExpiredOrRevoked ? 0.7 : 1,
                      }}
                    >
                      {isPending ? "اعتبار کد: ۱۰ دقیقه" : ""}
                    </AppText>
                  </View>

                  {/* Card Body — RTL Metadata on Right, Circular Icon-Only Actions on Left */}
                  <View style={styles.cardBody}>
                    <View style={styles.cardInfoCol}>
                      <AppText
                        variant="headingSm"
                        style={{
                          color: isExpiredOrRevoked
                            ? theme.colors.text.secondary
                            : theme.colors.text.primary,
                        }}
                      >
                        دعوت‌نامه همراه مراقبت
                      </AppText>
                      <AppText
                        variant="captionSm"
                        color="tertiary"
                        style={{ marginTop: 3, opacity: isExpiredOrRevoked ? 0.75 : 1 }}
                      >
                        صدور: {jalaliFormat(req.created_at)}
                      </AppText>
                      <AppText
                        variant="captionSm"
                        color="secondary"
                        style={{ marginTop: 2, opacity: isExpiredOrRevoked ? 0.75 : 1 }}
                      >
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

                      {/* 4. Delete / Trash (Always available on all cards) */}
                      <Pressable
                        style={({ pressed }) => [
                          styles.circleActionBtn,
                          styles.circleActionDanger,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => setDeletingRequest(req)}
                        accessibilityRole="button"
                        accessibilityLabel="حذف دعوت‌نامه"
                      >
                        <AppIcon name="Trash2" size={18} color={theme.colors.status.error} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Standard YARA Details Modal / Bottom Sheet */}
      <Modal
        visible={!!detailRequest}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailRequest(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDetailRequest(null)}
          accessibilityLabel="بستن"
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
            accessibilityViewIsModal
          >
            {/* Centered Title — NO Close (X) button */}
            <View style={styles.modalHeaderCentered}>
              <AppText variant="headingSm" align="center" style={{ color: theme.colors.text.primary }}>
                جزئیات دعوت‌نامه
              </AppText>
            </View>

            {detailRequest ? (
              <>
                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Status Banner */}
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

                  {/* Key Metadata Rows (Side-by-side: Label on right, Value on left) */}
                  <View style={styles.metaGroup}>
                    {/* Alias / Target Name if exists */}
                    {(detailRequest as any).alias || (detailRequest as any).custom_alias ? (
                      <>
                        <View style={styles.metaRow}>
                          <AppText variant="captionSm" color="tertiary">
                            نام مستعار همراه
                          </AppText>
                          <AppText variant="labelMd" style={styles.metaValueText}>
                            {(detailRequest as any).alias || (detailRequest as any).custom_alias}
                          </AppText>
                        </View>
                        <View style={styles.metaDivider} />
                      </>
                    ) : null}

                    {/* Role / Type */}
                    <View style={styles.metaRow}>
                      <AppText variant="captionSm" color="tertiary">
                        نقش / نوع ارتباط
                      </AppText>
                      <AppText variant="labelMd" style={styles.metaValueText}>
                        همراه مراقبت
                      </AppText>
                    </View>

                    <View style={styles.metaDivider} />

                    {/* Creation Date & Time */}
                    <View style={styles.metaRow}>
                      <AppText variant="captionSm" color="tertiary">
                        تاریخ و ساعت صدور
                      </AppText>
                      <AppText variant="labelMd" style={styles.metaValueText}>
                        {jalaliFormat(detailRequest.created_at)}
                      </AppText>
                    </View>

                    <View style={styles.metaDivider} />

                    {/* Code Expiry Duration */}
                    <View style={styles.metaRow}>
                      <AppText variant="captionSm" color="tertiary">
                        مهلت کد اتصال
                      </AppText>
                      <AppText variant="labelMd" style={styles.metaValueText}>
                        ۱۰ دقیقه
                      </AppText>
                    </View>

                    <View style={styles.metaDivider} />

                    {/* Relationship Duration */}
                    <View style={styles.metaRow}>
                      <AppText variant="captionSm" color="tertiary">
                        مدت اعتبار ارتباط
                      </AppText>
                      <AppText variant="labelMd" style={styles.metaValueText}>
                        {detailRequest.relationship_duration_days
                          ? `${toPersianDigits(String(detailRequest.relationship_duration_days))} روز`
                          : "دائمی (بدون محدودیت زمانی)"}
                      </AppText>
                    </View>
                  </View>

                  <Spacer size={20} />

                  {/* Permissions Breakdown with STRICT label: «مجوزها» */}
                  <AppText
                    variant="labelSm"
                    color="tertiary"
                    align="right"
                    style={{ marginBottom: theme.spacing.xs }}
                  >
                    مجوزها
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
                </ScrollView>

                <Spacer size={16} />

                {/* Bottom Actions: Centered Circular Icon-Only Action Buttons Side-by-Side */}
                <View style={styles.modalCircularActionsRow}>
                  {detailRequest.status === "expired" || detailRequest.status === "revoked" ? (
                    <>
                      <Pressable
                        style={({ pressed }) => [
                          styles.circleModalBtn,
                          styles.circleActionPrimary,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => handleRegenerate(detailRequest)}
                        accessibilityRole="button"
                        accessibilityLabel="تمدید دعوت‌نامه"
                      >
                        <AppIcon name="RefreshCw" size={20} color={theme.colors.action.primaryDark} />
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [
                          styles.circleModalBtn,
                          styles.circleActionDanger,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => {
                          const target = detailRequest;
                          setDetailRequest(null);
                          setDeletingRequest(target);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="حذف دعوت‌نامه"
                      >
                        <AppIcon name="Trash2" size={20} color={theme.colors.status.error} />
                      </Pressable>
                    </>
                  ) : detailRequest.status === "pending" ? (
                    <>
                      <Pressable
                        style={({ pressed }) => [
                          styles.circleModalBtn,
                          styles.circleActionPrimary,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => {
                          setDetailRequest(null);
                          handleOpenCode(detailRequest);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="اشتراک‌گذاری کد و بارکد"
                      >
                        <AppIcon name="Share2" size={20} color={theme.colors.action.primaryDark} />
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [
                          styles.circleModalBtn,
                          styles.circleActionDanger,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => {
                          const target = detailRequest;
                          setDetailRequest(null);
                          setDeletingRequest(target);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="حذف دعوت‌نامه"
                      >
                        <AppIcon name="Trash2" size={20} color={theme.colors.status.error} />
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      style={({ pressed }) => [
                        styles.circleModalBtn,
                        styles.circleActionDanger,
                        pressed && { opacity: 0.75 },
                      ]}
                      onPress={() => {
                        const target = detailRequest;
                        setDetailRequest(null);
                        setDeletingRequest(target);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="حذف دعوت‌نامه"
                    >
                      <AppIcon name="Trash2" size={20} color={theme.colors.status.error} />
                    </Pressable>
                  )}
                </View>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Dedicated YARA Delete Confirmation Modal (No Header, Red Delete Button, YARA Typography) */}
      <Modal
        visible={!!deletingRequest}
        transparent
        animationType="fade"
        onRequestClose={() => setDeletingRequest(null)}
      >
        <Pressable
          style={styles.deleteModalBackdrop}
          onPress={() => setDeletingRequest(null)}
        >
          <Pressable
            style={styles.deleteModalCard}
            onPress={(e) => e.stopPropagation()}
            accessibilityViewIsModal
          >
            <View style={styles.deleteIconCircle}>
              <AppIcon name="Trash2" size={26} color={theme.colors.status.error} />
            </View>

            <Spacer size={12} />

            <AppText variant="headingSm" align="center" style={{ color: theme.colors.text.primary }}>
              حذف دعوت‌نامه
            </AppText>

            <Spacer size={8} />

            <AppText variant="bodyMd" color="secondary" align="center" style={styles.deleteModalDesc}>
              آیا از حذف این دعوت‌نامه اطمینان دارید؟ با حذف آن، دیگر امکان اتصال با این کد وجود نخواهد داشت.
            </AppText>

            <Spacer size={20} />

            <View style={styles.deleteModalButtonsRow}>
              <Button
                title="حذف"
                onPress={() => void executeDelete()}
                loading={revoke.isPending}
                disabled={revoke.isPending}
                variant="danger"
                size="md"
                style={{ flex: 1 }}
              />
              <Button
                title="انصراف"
                onPress={() => setDeletingRequest(null)}
                disabled={revoke.isPending}
                variant="ghost"
                size="md"
                style={{ flex: 1 }}
              />
            </View>
          </Pressable>
        </Pressable>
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
      justifyContent: "flex-start",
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

    // Invitation Card Box
    requestCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    requestCardExpired: {
      opacity: 0.68,
      backgroundColor: theme.colors.background.surfaceAlt ?? "#F9FAFB",
      borderColor: theme.colors.border.secondary,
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
    statusHeaderBannerExpired: {
      opacity: 0.8,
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

    // Standard YARA Modal Sheet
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
    modalHeaderCentered: {
      alignItems: "center",
      justifyContent: "center",
      paddingBottom: theme.spacing[12],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    modalScroll: {
      maxHeight: 460,
      marginTop: theme.spacing[12],
    },
    modalScrollContent: {
      paddingBottom: theme.spacing[12],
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

    // Side-by-side Metadata Group
    metaGroup: {
      backgroundColor: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[8],
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 8,
    },
    metaValueText: {
      color: theme.colors.text.primary,
      textAlign: "left",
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

    // Centered Circular Action Buttons in Modal
    modalCircularActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing[16],
      paddingVertical: theme.spacing[8],
    },
    circleModalBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.2,
      ...theme.shadows.xs,
    },

    // Dedicated Delete Confirmation Modal Styles
    deleteModalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing[24],
    },
    deleteModalCard: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing[20],
      alignItems: "center",
      ...theme.shadows.lg,
    },
    deleteIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.colors.status.errorSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    deleteModalDesc: {
      lineHeight: 22,
    },
    deleteModalButtonsRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      width: "100%",
    },
  });
