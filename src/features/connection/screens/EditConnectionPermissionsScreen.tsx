/**
 * EditConnectionPermissionsScreen — مدیریت دسترسی‌های همراه (Phase 2 v3 Final).
 *
 * Professional, flat, elegant permission management screen:
 * - Active permissions displayed at the TOP of the list.
 * - Flat, clean rows WITHOUT sub-descriptions.
 * - Sensitive permissions highlighted with an amber "حساس" chip.
 * - Real-time Change Impact Summary (tier level & added/removed diff).
 * - Sensitive Permission Confirmation Dialog with clear clinical & privacy warning.
 * - Backend atomic update with versioning, consent snapshot update, audit trail, and push notification.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { useConnection, useUpdateConnectionPermissions } from "../hooks/useConnections";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";
import {
  getAccessTier,
  type ConnectionPermission,
} from "../constants/connectionTypes";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.EditPermissions">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.EditPermissions">;

interface PermissionDefinition {
  id: ConnectionPermission;
  label: string;
  isSensitive: boolean;
  sensitiveReason?: string;
}

const PERMISSION_REGISTRY: PermissionDefinition[] = [
  {
    id: "VIEW_MEDICATIONS",
    label: "مشاهده داروها",
    isSensitive: false,
  },
  {
    id: "EDIT_MEDICATIONS",
    label: "ویرایش و ثبت داروها",
    isSensitive: true,
    sensitiveReason: "این دسترسی به همراه اجازه می‌دهد داروهای شما را تغییر دهد یا حذف کند.",
  },
  {
    id: "LOG_MEDICATIONS",
    label: "ثبت مصرف دارو",
    isSensitive: false,
  },
  {
    id: "MANAGE_MEDICATION_PLAN",
    label: "مدیریت برنامه دارویی",
    isSensitive: true,
    sensitiveReason: "همراه می‌تواند دوره‌ها و پروتکل‌های درمانی شما را بازتعریف کند.",
  },
  {
    id: "VIEW_REMINDERS",
    label: "مشاهده یادآورها",
    isSensitive: false,
  },
  {
    id: "EDIT_REMINDERS",
    label: "ویرایش و تنظیم یادآورها",
    isSensitive: true,
    sensitiveReason: "تغییر ساعت یادآورها می‌تواند بر نظم مصرف و سلامت شما اثر بگذارد.",
  },
  {
    id: "VIEW_MEASUREMENTS",
    label: "مشاهده اندازه‌گیری‌ها",
    isSensitive: false,
  },
  {
    id: "EDIT_MEASUREMENTS",
    label: "ثبت و ویرایش اندازه‌گیری‌ها",
    isSensitive: true,
    sensitiveReason: "همراه می‌تواند مقادیر علائم حیاتی شما را ثبت یا اصلاح نماید.",
  },
  {
    id: "VIEW_ACTIVITIES",
    label: "مشاهده فعالیت‌های ورزشی",
    isSensitive: false,
  },
  {
    id: "EDIT_ACTIVITIES",
    label: "ثبت و ویرایش فعالیت‌ها",
    isSensitive: false,
  },
  {
    id: "VIEW_SYMPTOMS",
    label: "مشاهده علائم و خلق‌وخو",
    isSensitive: false,
  },
  {
    id: "EDIT_SYMPTOMS",
    label: "ثبت و ویرایش علائم",
    isSensitive: false,
  },
  {
    id: "VIEW_ROUTINES",
    label: "مشاهده روتین‌های روزانه",
    isSensitive: false,
  },
  {
    id: "EDIT_ROUTINES",
    label: "ویرایش روتین‌های مراقبت",
    isSensitive: false,
  },
  {
    id: "VIEW_PRESCRIPTIONS",
    label: "مشاهده نسخه‌های پزشکی",
    isSensitive: false,
  },
  {
    id: "VIEW_REPORTS",
    label: "مشاهده گزارش‌های سلامت",
    isSensitive: false,
  },
  {
    id: "VIEW_PROFILE",
    label: "مشاهده اطلاعات پرونده سلامت",
    isSensitive: false,
  },
  {
    id: "EDIT_PROFILE",
    label: "ویرایش پرونده سلامت",
    isSensitive: true,
    sensitiveReason: "اطلاعات حساس پزشکی مانند آلرژی‌ها توسط همراه قابل تغییر خواهد بود.",
  },
  {
    id: "MANAGE_CARE_TASKS",
    label: "مدیریت وظایف مراقبتی",
    isSensitive: false,
  },
  {
    id: "MANAGE_CAREGIVERS",
    label: "مدیریت و دعوت همراهان",
    isSensitive: true,
    sensitiveReason: "همراه می‌تواند افراد دیگری را نیز به شبکه مراقبت شما متصل کند.",
  },
];

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

export function EditConnectionPermissionsScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const styles = useMemo(() => makeStyles(theme, insets.bottom), [theme, insets.bottom]);
  const { connectionId } = route.params;

  const { data: connection, isLoading } = useConnection(connectionId);
  const update = useUpdateConnectionPermissions();

  const [permissions, setPermissions] = useState<ConnectionPermission[]>([]);
  const [sensitiveModalOpen, setSensitiveModalOpen] = useState(false);

  // Seed permissions from server connection once
  const [seededId, setSeededId] = useState<string | null>(null);
  if (connection && seededId !== connection.id) {
    setSeededId(connection.id);
    const catalog = new Set<string>(PERMISSION_REGISTRY.map((p) => p.id));
    const initial = connection.permissions
      .map((p) => String(p).trim().toUpperCase())
      .filter((p): p is ConnectionPermission => catalog.has(p));
    setPermissions(initial);
  }

  const initialPermissions = useMemo(() => {
    if (!connection) return [];
    const catalog = new Set<string>(PERMISSION_REGISTRY.map((p) => p.id));
    return connection.permissions
      .map((p) => String(p).trim().toUpperCase())
      .filter((p): p is ConnectionPermission => catalog.has(p));
  }, [connection]);

  // Diff calculations
  const addedPermissions = useMemo(
    () => permissions.filter((p) => !initialPermissions.includes(p)),
    [permissions, initialPermissions],
  );

  const removedPermissions = useMemo(
    () => initialPermissions.filter((p) => !permissions.includes(p)),
    [permissions, initialPermissions],
  );

  const newlyAddedSensitive = useMemo(
    () =>
      addedPermissions
        .map((p) => PERMISSION_REGISTRY.find((r) => r.id === p))
        .filter((r): r is PermissionDefinition => !!r && r.isSensitive),
    [addedPermissions],
  );

  const currentTier = useMemo(() => getAccessTier(permissions), [permissions]);

  // Active vs Inactive separation to prioritize active items at the TOP
  const activeRegistry = useMemo(
    () => PERMISSION_REGISTRY.filter((p) => permissions.includes(p.id)),
    [permissions],
  );

  const inactiveRegistry = useMemo(
    () => PERMISSION_REGISTRY.filter((p) => !permissions.includes(p.id)),
    [permissions],
  );

  const togglePermission = (id: ConnectionPermission) => {
    setPermissions((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const handlePressSave = () => {
    if (permissions.length === 0) {
      Toast.show({
        type: "error",
        text1: "حداقل یک دسترسی باید انتخاب شود",
        position: "top",
      });
      return;
    }

    // If new sensitive permissions were added, request explicit confirmation
    if (newlyAddedSensitive.length > 0) {
      setSensitiveModalOpen(true);
      return;
    }

    void executeSave();
  };

  const executeSave = async () => {
    try {
      await update.mutateAsync({ id: connectionId, payload: { permissions } });
      setSensitiveModalOpen(false);
      Toast.show({
        type: "success",
        text1: "دسترسی‌های همراه با موفقیت به‌روزرسانی شد",
        position: "top",
      });
      navigation.goBack();
    } catch (err) {
      const msg = connectionErrorToMessage(
        err,
        "خطا در به‌روزرسانی دسترسی‌ها. لطفاً دوباره تلاش کنید.",
      );
      Toast.show({ type: "error", text1: msg, position: "top" });
    }
  };

  const tierBadgeConfig = useMemo(() => {
    switch (currentTier) {
      case "full":
        return { label: "سطح دسترسی: کامل", bg: theme.colors.action.primarySoft, fg: theme.colors.action.primaryDark };
      case "limited":
        return { label: "سطح دسترسی: محدود", bg: theme.colors.status.warningSoft, fg: theme.colors.status.warning };
      case "view_only":
        return { label: "سطح دسترسی: فقط مشاهده", bg: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint, fg: theme.colors.text.secondary };
      default:
        return { label: "بدون دسترسی", bg: theme.colors.status.errorSoft, fg: theme.colors.status.error };
    }
  }, [currentTier, theme]);

  if (isLoading || !connection) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="مدیریت دسترسی‌ها" onBack={() => navigation.goBack()} />
        <LoadingState message="در حال بارگذاری دسترسی‌های همراه…" />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="مدیریت دسترسی‌ها" onBack={() => navigation.goBack()} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Dynamic Impact & Change Summary Banner */}
        <Card style={styles.impactCard}>
          <View style={styles.impactTopRow}>
            <View style={[styles.tierChip, { backgroundColor: tierBadgeConfig.bg }]}>
              <AppText variant="captionSm" style={{ color: tierBadgeConfig.fg, fontWeight: "700" }}>
                {tierBadgeConfig.label}
              </AppText>
            </View>

            <AppText variant="labelMd" style={{ color: theme.colors.text.primary }}>
              {toPersianDigits(String(permissions.length))} دسترسی فعال
            </AppText>
          </View>

          {(addedPermissions.length > 0 || removedPermissions.length > 0) ? (
            <>
              <Spacer size={10} />
              <View style={styles.diffRow}>
                {addedPermissions.length > 0 ? (
                  <View style={styles.diffPillAdd}>
                    <AppText variant="captionSm" style={styles.diffTextAdd}>
                      +{toPersianDigits(String(addedPermissions.length))} مجوز جدید
                    </AppText>
                  </View>
                ) : null}

                {removedPermissions.length > 0 ? (
                  <View style={styles.diffPillRemove}>
                    <AppText variant="captionSm" style={styles.diffTextRemove}>
                      -{toPersianDigits(String(removedPermissions.length))} مجوز حذف‌شده
                    </AppText>
                  </View>
                ) : null}
              </View>
            </>
          ) : null}
        </Card>

        <Spacer size={16} />

        {/* Section 1: Active Permissions (At the TOP) */}
        {activeRegistry.length > 0 ? (
          <View style={styles.sectionBlock}>
            <AppText variant="labelSm" color="tertiary" align="right" style={styles.sectionTitle}>
              دسترسی‌های فعال ({toPersianDigits(String(activeRegistry.length))})
            </AppText>

            <View style={styles.permissionsContainer}>
              {activeRegistry.map((perm, idx) => (
                <Pressable
                  key={perm.id}
                  onPress={() => togglePermission(perm.id)}
                  style={({ pressed }) => [
                    styles.permRow,
                    idx < activeRegistry.length - 1 && styles.permDivider,
                    pressed && styles.permRowPressed,
                  ]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: true }}
                  accessibilityLabel={`${perm.label}، فعال`}
                >
                  <AnimatedSwitch
                    value={true}
                    onValueChange={() => togglePermission(perm.id)}
                    label={perm.label}
                    disabled={update.isPending}
                  />

                  <View style={styles.permTitleRow}>
                    <AppText
                      variant="bodyMd"
                      weight="bold"
                      style={{ color: theme.colors.text.primary }}
                    >
                      {perm.label}
                    </AppText>

                    {perm.isSensitive ? (
                      <View style={styles.sensitiveChip}>
                        <AppIcon name="ShieldAlert" size={11} color={theme.colors.status.warning} />
                        <AppText variant="captionSm" style={styles.sensitiveChipText}>
                          حساس
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {activeRegistry.length > 0 && inactiveRegistry.length > 0 ? <Spacer size={20} /> : null}

        {/* Section 2: Other Available Permissions */}
        {inactiveRegistry.length > 0 ? (
          <View style={styles.sectionBlock}>
            <AppText variant="labelSm" color="tertiary" align="right" style={styles.sectionTitle}>
              سایر دسترسی‌های قابل اعطا ({toPersianDigits(String(inactiveRegistry.length))})
            </AppText>

            <View style={styles.permissionsContainer}>
              {inactiveRegistry.map((perm, idx) => (
                <Pressable
                  key={perm.id}
                  onPress={() => togglePermission(perm.id)}
                  style={({ pressed }) => [
                    styles.permRow,
                    idx < inactiveRegistry.length - 1 && styles.permDivider,
                    pressed && styles.permRowPressed,
                  ]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: false }}
                  accessibilityLabel={`${perm.label}، غیرفعال`}
                >
                  <AnimatedSwitch
                    value={false}
                    onValueChange={() => togglePermission(perm.id)}
                    label={perm.label}
                    disabled={update.isPending}
                  />

                  <View style={styles.permTitleRow}>
                    <AppText
                      variant="bodyMd"
                      weight="medium"
                      style={{ color: theme.colors.text.secondary }}
                    >
                      {perm.label}
                    </AppText>

                    {perm.isSensitive ? (
                      <View style={styles.sensitiveChip}>
                        <AppIcon name="ShieldAlert" size={11} color={theme.colors.status.warning} />
                        <AppText variant="captionSm" style={styles.sensitiveChipText}>
                          حساس
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Spacer size={24} />

        <Button
          title={update.isPending ? "در حال ذخیره..." : "ذخیره تغییرات دسترسی"}
          onPress={handlePressSave}
          loading={update.isPending}
          disabled={update.isPending}
          fullWidth
          size="lg"
        />
      </ScrollView>

      {/* Sensitive Permissions Explicit Confirmation Modal */}
      <Modal
        visible={sensitiveModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSensitiveModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconCircle}>
              <AppIcon name="ShieldAlert" size={28} color={theme.colors.status.warning} />
            </View>

            <Spacer size={12} />

            <AppText variant="headingSm" align="center" style={{ color: theme.colors.text.primary }}>
              تأیید دسترسی‌های حساس و اثر تغییرات
            </AppText>

            <Spacer size={8} />

            <AppText variant="bodySm" color="secondary" align="center">
              شما در حال اعطای دسترسی‌های حساس زیر به همراه هستید. لطفاً پیش از ذخیره، اثر این مجوزها را بررسی کنید:
            </AppText>

            <Spacer size={16} />

            <View style={styles.sensitiveListGroup}>
              {newlyAddedSensitive.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.sensitiveItemRow,
                    idx < newlyAddedSensitive.length - 1 && styles.sensitiveItemDivider,
                  ]}
                >
                  <AppIcon name="AlertTriangle" size={16} color={theme.colors.status.warning} />
                  <View style={styles.sensitiveItemTextCol}>
                    <AppText variant="labelMd" style={{ color: theme.colors.text.primary, textAlign: "right" }}>
                      {item.label}
                    </AppText>
                    {item.sensitiveReason ? (
                      <AppText variant="captionSm" color="secondary" style={{ textAlign: "right", marginTop: 2 }}>
                        {item.sensitiveReason}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>

            <Spacer size={20} />

            <View style={styles.modalButtonsRow}>
              <Button
                title="تأیید و ذخیره دسترسی‌ها"
                onPress={() => void executeSave()}
                loading={update.isPending}
                disabled={update.isPending}
                variant="primary"
                size="md"
                style={{ flex: 1 }}
              />
              <Button
                title="بازگشت و بازبینی"
                onPress={() => setSensitiveModalOpen(false)}
                disabled={update.isPending}
                variant="ghost"
                size="md"
                style={{ flex: 1 }}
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
    sectionBlock: {
      gap: theme.spacing.xs,
    },
    sectionTitle: {
      paddingHorizontal: theme.spacing.xs,
    },

    // Impact Summary Card
    impactCard: {
      padding: theme.spacing[16],
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
    },
    impactTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    tierChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.radius.sm,
    },
    diffRow: {
      flexDirection: "row-reverse",
      gap: 8,
      marginTop: 4,
    },
    diffPillAdd: {
      backgroundColor: theme.colors.status.successSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.xs,
    },
    diffTextAdd: {
      color: theme.colors.status.success,
      fontWeight: "700",
    },
    diffPillRemove: {
      backgroundColor: theme.colors.status.errorSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.xs,
    },
    diffTextRemove: {
      color: theme.colors.status.error,
      fontWeight: "700",
    },

    // Flat Permissions List Container
    permissionsContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    permRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: theme.spacing[16],
      gap: theme.spacing[12],
    },
    permRowPressed: {
      backgroundColor: theme.colors.action.primaryFaint,
    },
    permDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    permTitleRow: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 8,
    },

    sensitiveChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: theme.colors.status.warningSoft,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.xs,
    },
    sensitiveChipText: {
      color: theme.colors.status.warning,
      fontWeight: "700",
      fontSize: 10,
    },

    // Modal
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing[20],
    },
    modalCard: {
      width: "100%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing[20],
      alignItems: "center",
      ...theme.shadows.md,
    },
    modalIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.colors.status.warningSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    sensitiveListGroup: {
      width: "100%",
      backgroundColor: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[12],
    },
    sensitiveItemRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 10,
      paddingVertical: 8,
    },
    sensitiveItemDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    sensitiveItemTextCol: {
      flex: 1,
      alignItems: "flex-end",
    },
    modalButtonsRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      width: "100%",
    },
  });
