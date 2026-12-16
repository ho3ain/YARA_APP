/**
 * ManageConnectionRequestsScreen — مدیریت دعوت‌ها و کدهای اتصال (Phase 2 v3).
 *
 * Dedicated management hub for connection invitations / requests:
 * - Status filter tabs: All / Pending / Accepted / Expired & Revoked
 * - Full metadata for each request: ID, creation date, relation duration, permissions chips
 * - Direct actions:
 *   * View 6-digit code & QR Code
 *   * Edit permissions for pending requests
 *   * Regenerate / Extend expired or revoked requests
 *   * Revoke pending codes with safety alert
 * - Modal for live permission editing of pending requests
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
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { PermissionChecklist } from "../components/PermissionChecklist";
import {
  useConnectionRequests,
  useRegenerateConnectionRequest,
  useRevokeConnectionRequest,
  useUpdateRequestPermissions,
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
  const [editingRequest, setEditingRequest] = useState<ConnectionRequestResponse | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<ConnectionPermission[]>([]);

  const { data: requests, isLoading, isError, isRefetching, refetch } = useConnectionRequests();
  const regenerate = useRegenerateConnectionRequest();
  const revoke = useRevokeConnectionRequest();
  const updatePermissions = useUpdateRequestPermissions();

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

  const handleStartEditPermissions = (req: ConnectionRequestResponse) => {
    const catalog = new Set<string>(CONNECTION_PERMISSIONS.map((p) => p.id));
    const initialPerms = (req.requested_permissions ?? [])
      .map((p) => String(p).trim().toUpperCase())
      .filter((p): p is ConnectionPermission => catalog.has(p));
    setSelectedPermissions(initialPerms);
    setEditingRequest(req);
  };

  const handleSavePermissions = async () => {
    if (!editingRequest) return;
    if (selectedPermissions.length === 0) {
      Toast.show({
        type: "error",
        text1: "حداقل یک دسترسی باید انتخاب شود",
        position: "top",
      });
      return;
    }

    try {
      await updatePermissions.mutateAsync({
        id: editingRequest.id,
        requestedPermissions: selectedPermissions,
      });
      Toast.show({
        type: "success",
        text1: "دسترسی‌های دعوت‌نامه به‌روزرسانی شد",
        position: "top",
      });
      setEditingRequest(null);
    } catch (err) {
      const msg = connectionErrorToMessage(
        err,
        "خطا در ذخیره دسترسی‌ها. لطفاً دوباره تلاش کنید.",
      );
      Toast.show({ type: "error", text1: msg, position: "top" });
    }
  };

  const getStatusBadge = (status: ConnectionRequestResponse["status"]) => {
    switch (status) {
      case "pending":
        return {
          label: "در انتظار اتصال",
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
        {/* Top Direct Action Button */}
        <Button
          title="صدور دعوت‌نامه جدید"
          onPress={() => navigation.navigate(Routes.CareNetwork.Permissions)}
          variant="primary"
          leftIcon="Plus"
          fullWidth
          size="lg"
        />

        <Spacer size={16} />

        {/* Doctor Directory / Health Hubs style Pill Filters Carousel */}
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
              const permsList = (req.requested_permissions ?? []).map((p) => {
                const found = CONNECTION_PERMISSIONS.find(
                  (cp) => cp.id.toUpperCase() === String(p).toUpperCase(),
                );
                return found?.label || String(p);
              });

              return (
                <Card key={req.id} style={styles.requestCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardHeaderRight}>
                      <View style={styles.roleIconCircle}>
                        <AppIcon name="HeartHandshake" size={20} color={theme.colors.action.primaryDark} />
                      </View>
                      <View>
                        <AppText variant="headingSm" style={{ color: theme.colors.text.primary }}>
                          دعوت‌نامه همراه مراقبت
                        </AppText>
                        <AppText variant="captionSm" color="tertiary" style={{ marginTop: 2 }}>
                          {jalaliFormat(req.created_at)}
                        </AppText>
                      </View>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                      <AppIcon name={badge.icon} size={12} color={badge.fg} />
                      <AppText variant="captionSm" style={{ color: badge.fg, fontWeight: "700" }}>
                        {badge.label}
                      </AppText>
                    </View>
                  </View>

                  <Spacer size={12} />

                  {/* Permissions Chips */}
                  <View style={styles.permissionsContainer}>
                    <AppText variant="captionSm" color="secondary" style={styles.permsTitle}>
                      دسترسی‌های درخواست‌شده ({toPersianDigits(String(permsList.length))} مورد):
                    </AppText>
                    <View style={styles.chipsRow}>
                      {permsList.slice(0, 4).map((label, idx) => (
                        <View key={idx} style={styles.permChip}>
                          <AppText variant="captionSm" color="secondary">
                            {label}
                          </AppText>
                        </View>
                      ))}
                      {permsList.length > 4 ? (
                        <View style={[styles.permChip, styles.permChipMore]}>
                          <AppText variant="captionSm" style={{ color: theme.colors.action.primaryDark }}>
                            +{toPersianDigits(String(permsList.length - 4))} مورد دیگر
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <Spacer size={16} />

                  {/* Actions Footer */}
                  {req.status === "pending" ? (
                    <View style={styles.cardActionsCol}>
                      <Button
                        title="نمایش کد ۶ رقمی و بارکد QR"
                        onPress={() => handleOpenCode(req)}
                        variant="primary"
                        leftIcon="QrCode"
                        fullWidth
                        size="md"
                      />
                      <View style={styles.dualActionsRow}>
                        <Button
                          title="ویرایش دسترسی‌ها"
                          onPress={() => handleStartEditPermissions(req)}
                          variant="secondary"
                          leftIcon="SlidersHorizontal"
                          size="sm"
                          style={{ flex: 1 }}
                        />
                        <Button
                          title="لغو کد"
                          onPress={() => handleRevoke(req)}
                          variant="ghost"
                          leftIcon="Ban"
                          size="sm"
                          style={{ flex: 1 }}
                        />
                      </View>
                    </View>
                  ) : req.status === "expired" || req.status === "revoked" ? (
                    <Button
                      title="تولید مجدد کد و تمدید"
                      onPress={() => handleRegenerate(req)}
                      variant="outline"
                      leftIcon="RefreshCw"
                      fullWidth
                      size="md"
                    />
                  ) : (
                    <View style={styles.acceptedNotice}>
                      <AppIcon name="ShieldCheck" size={16} color={theme.colors.status.success} />
                      <AppText variant="captionSm" style={{ color: theme.colors.status.success, fontWeight: "600" }}>
                        این ارتباط فعال است و در لیست همراهان قرار دارد.
                      </AppText>
                    </View>
                  )}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Edit Permissions Modal */}
      <Modal
        visible={!!editingRequest}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingRequest(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Pressable
                onPress={() => setEditingRequest(null)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="بستن"
              >
                <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
              </Pressable>
              <AppText variant="headingSm" style={{ color: theme.colors.text.primary }}>
                ویرایش دسترسی‌های دعوت‌نامه
              </AppText>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <AppText variant="captionSm" color="secondary" style={{ textAlign: "right", marginBottom: 12 }}>
                دسترسی‌هایی که همراه پس از پذیرش این کد خواهد داشت را تعیین کنید:
              </AppText>

              <PermissionChecklist
                selected={selectedPermissions}
                onChange={setSelectedPermissions}
                disabled={updatePermissions.isPending}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Button
                title={updatePermissions.isPending ? "در حال ذخیره..." : "ذخیره دسترسی‌ها"}
                onPress={handleSavePermissions}
                loading={updatePermissions.isPending}
                disabled={updatePermissions.isPending}
                fullWidth
                size="lg"
              />
            </View>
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

    // Pill filters carousel (Doctor directory / Health Hubs style)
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
    requestCard: {
      padding: theme.spacing[16],
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
    },
    cardHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    cardHeaderRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing[12],
      flex: 1,
    },
    roleIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    statusBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: theme.radius.xs,
    },

    permissionsContainer: {
      alignItems: "flex-end",
    },
    permsTitle: {
      marginBottom: 6,
    },
    chipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },
    permChip: {
      backgroundColor: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: theme.radius.xs,
    },
    permChipMore: {
      backgroundColor: theme.colors.action.primarySoft,
    },

    cardActionsCol: {
      gap: theme.spacing.xs,
    },
    dualActionsRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.xs,
    },

    acceptedNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.status.successSoft,
      padding: 10,
      borderRadius: theme.radius.md,
      justifyContent: "center",
    },

    // Modal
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
    modalFooter: {
      paddingTop: theme.spacing[8],
    },
  });
