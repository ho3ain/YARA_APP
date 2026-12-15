/**
 * PermissionChecklist — Categorized, Human-Understandable Permission Selector & Reviewer.
 *
 * Provides structured categorization across 6 human-friendly groups:
 * 1. Medications (اطلاعات و برنامه داروها)
 * 2. Measurements & Vitals (اندازه‌گیری‌ها و علائم حیاتی)
 * 3. Symptoms & Mood (علائم و وضعیت روحی — با نشان داده‌های حساس)
 * 4. Care Tasks & Routines (وظایف مراقبتی و روتین‌ها)
 * 5. Reminders & Alerts (یادآورها و هشدارها)
 * 6. Reports & Insights (گزارش‌ها و سوابق سلامت)
 *
 * Clear distinction between View, Log, and Manage capabilities.
 * Proper RTL layout: Right-aligned Persian text & descriptions, Left-aligned Checkboxes.
 */

import React, { useCallback, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  type ConnectionPermission,
} from "../constants/connectionTypes";

export type PermissionCapabilityType = "view" | "log" | "manage" | "receive";

export interface PermissionItemConfig {
  id: ConnectionPermission;
  label: string;
  description: string;
  capability: PermissionCapabilityType;
  isSensitive?: boolean;
}

export interface PermissionCategoryGroup {
  id: string;
  title: string;
  description?: string;
  icon: IconName;
  isSensitive?: boolean;
  permissions: PermissionItemConfig[];
}

export const PERMISSION_GROUPS_CONFIG: PermissionCategoryGroup[] = [
  {
    id: "medications",
    title: "اطلاعات و برنامه داروها",
    description: "دسترسی به فهرست داروها، ثبت مصرف و ویرایش برنامه دارویی",
    icon: "Pill",
    permissions: [
      {
        id: "VIEW_MEDICATIONS",
        label: "مشاهده داروها",
        description: "مشاهده فهرست داروها، دوز، زمان‌بندی و دستور مصرف",
        capability: "view",
      },
      {
        id: "LOG_MEDICATIONS",
        label: "ثبت مصرف دارو",
        description: "امکان ثبت مصرف یا عدم مصرف دارو از طرف بیمار",
        capability: "log",
      },
      {
        id: "EDIT_MEDICATIONS",
        label: "ویرایش داروها",
        description: "امکان اصلاح و به‌روزرسانی مشخصات داروها",
        capability: "manage",
      },
      {
        id: "MANAGE_MEDICATION_PLAN",
        label: "مدیریت برنامهٔ دارویی",
        description: "امکان افزودن، حذف یا تغییر زمان و دوز داروها",
        capability: "manage",
      },
    ],
  },
  {
    id: "measurements",
    title: "اندازه‌گیری‌ها و علائم حیاتی",
    description: "سوابق قند خون، فشار خون، ضربان قلب و ثبت اندازه‌گیری جدید",
    icon: "HeartPulse",
    permissions: [
      {
        id: "VIEW_MEASUREMENTS",
        label: "مشاهده اندازه‌گیری‌ها",
        description: "مشاهده سوابق و نمودارهای قند، فشار خون و سایر علائم",
        capability: "view",
      },
      {
        id: "LOG_MEASUREMENTS",
        label: "ثبت اندازه‌گیری",
        description: "امکان ثبت مقادیر جدید فشار خون، قند، وزن و...",
        capability: "log",
      },
      {
        id: "EDIT_MEASUREMENTS",
        label: "ویرایش اندازه‌گیری‌ها",
        description: "امکان اصلاح مقادیر قبلی ثبت‌شده علائم حیاتی",
        capability: "manage",
      },
      {
        id: "MANAGE_MEASUREMENT_PLAN",
        label: "مدیریت برنامهٔ اندازه‌گیری",
        description: "تنظیم و تغییر بازه‌های ثبت و پایش علائم حیاتی",
        capability: "manage",
      },
    ],
  },
  {
    id: "symptoms_mood",
    title: "علائم و وضعیت روحی",
    description: "ثبت و مشاهده احوال روحی و علائم بالینی (داده‌های حساس)",
    icon: "Smile",
    isSensitive: true,
    permissions: [
      {
        id: "VIEW_SYMPTOMS",
        label: "مشاهده علائم",
        description: "مشاهده سوابق علائم بالینی و شدت آنها",
        capability: "view",
        isSensitive: true,
      },
      {
        id: "LOG_SYMPTOMS",
        label: "ثبت علائم",
        description: "امکان ثبت بروز علامت جدید یا تغییر شدت آن",
        capability: "log",
        isSensitive: true,
      },
      {
        id: "EDIT_SYMPTOMS",
        label: "ویرایش علائم",
        description: "امکان اصلاح و به‌روزرسانی علائم ثبت‌شده",
        capability: "manage",
        isSensitive: true,
      },
      {
        id: "VIEW_MOOD",
        label: "مشاهدهٔ حال‌وهوا",
        description: "مشاهده وضعیت خلقی و روحی روزانه بیمار",
        capability: "view",
        isSensitive: true,
      },
      {
        id: "LOG_MOOD",
        label: "ثبت حال‌وهوا",
        description: "امکان ثبت وضعیت خلقی و روحی روزانه",
        capability: "log",
        isSensitive: true,
      },
    ],
  },
  {
    id: "care_tasks",
    title: "وظایف مراقبتی و روتین‌ها",
    description: "پیگیری وظایف روزانه، روتین‌های خودمراقبتی و فعالیت‌ها",
    icon: "ClipboardCheck",
    permissions: [
      {
        id: "MANAGE_CARE_TASKS",
        label: "مدیریت وظایف مراقبتی",
        description: "ایجاد، واگذاری و پیگیری وظایف مراقبتی مشترک",
        capability: "manage",
      },
      {
        id: "VIEW_ROUTINES",
        label: "مشاهده روتین‌ها",
        description: "مشاهده روتین‌های روزانه و عادات خودمراقبتی",
        capability: "view",
      },
      {
        id: "EDIT_ROUTINES",
        label: "ویرایش روتین‌ها",
        description: "امکان اصلاح ساعت و جزییات روتین‌های روزانه",
        capability: "manage",
      },
      {
        id: "MANAGE_ROUTINES",
        label: "مدیریت روتین‌ها",
        description: "امکان افزودن، تغییر یا حذف روتین‌های روزانه",
        capability: "manage",
      },
      {
        id: "VIEW_ACTIVITIES",
        label: "مشاهده فعالیت‌ها",
        description: "مشاهده فعالیت‌های بدنی و ورزشی ثبت‌شده",
        capability: "view",
      },
      {
        id: "LOG_ACTIVITIES",
        label: "ثبت فعالیت",
        description: "امکان ثبت فعالیت‌های بدنی و ورزشی جدید",
        capability: "log",
      },
      {
        id: "EDIT_ACTIVITIES",
        label: "ویرایش فعالیت‌ها",
        description: "امکان اصلاح مشخصات فعالیت‌های بدنی",
        capability: "manage",
      },
      {
        id: "MANAGE_ACTIVITY_PLAN",
        label: "مدیریت برنامهٔ فعالیت",
        description: "تنظیم و تغییر برنامه اهداف فعالیت بدنی",
        capability: "manage",
      },
    ],
  },
  {
    id: "alerts_reminders",
    title: "یادآورها و هشدارها",
    description: "دریافت اعلان‌های زمان مصرف و هشدارهای مهم سلامت",
    icon: "Bell",
    permissions: [
      {
        id: "RECEIVE_REMINDERS",
        label: "دریافت یادآورها",
        description: "دریافت نوتیفیکیشن هم‌زمان با موعد مصرف دارو",
        capability: "receive",
      },
      {
        id: "RECEIVE_ALERTS",
        label: "دریافت هشدارها",
        description: "دریافت هشدارهای فوری فراموشی دارو یا مقادیر بحرانی",
        capability: "receive",
      },
      {
        id: "RECEIVE_FOLLOWUPS",
        label: "دریافت پیگیری‌ها",
        description: "دریافت اعلان پیگیری روند سلامت و مراجعات",
        capability: "receive",
      },
      {
        id: "VIEW_REMINDERS",
        label: "مشاهده یادآورها",
        description: "مشاهده فهرست و زمان‌بندی یادآورهای بیمار",
        capability: "view",
      },
      {
        id: "EDIT_REMINDERS",
        label: "ویرایش یادآورها",
        description: "امکان اصلاح ساعت و وضعیت یادآورهای فعال",
        capability: "manage",
      },
      {
        id: "MANAGE_REMINDERS",
        label: "مدیریت یادآورها",
        description: "امکان افزودن و پیکربندی یادآورهای هوشمند جدید",
        capability: "manage",
      },
    ],
  },
  {
    id: "reports_insights",
    title: "گزارش‌ها و سوابق سلامت",
    description: "مشاهده نمودار پایبندی به درمان و گزارش‌های دوره‌ای",
    icon: "Activity",
    permissions: [
      {
        id: "VIEW_REPORTS",
        label: "مشاهدهٔ گزارش‌ها",
        description: "مشاهده گزارش‌های تحلیلی و روندهای درمانی دوره‌ای",
        capability: "view",
      },
      {
        id: "VIEW_ADHERENCE",
        label: "مشاهدهٔ نظم درمان",
        description: "مشاهده درصد و آمار پایبندی به برنامه درمانی",
        capability: "view",
      },
      {
        id: "VIEW_PROFILE",
        label: "مشاهدهٔ پروفایل",
        description: "مشاهده اطلاعات پایه سلامت و سوابق پزشکی",
        capability: "view",
      },
      {
        id: "EDIT_PROFILE",
        label: "ویرایش پروفایل",
        description: "امکان اصلاح و به‌روزرسانی پروفایل سلامت",
        capability: "manage",
      },
      {
        id: "MANAGE_CAREGIVERS",
        label: "مدیریت همراهان",
        description: "مشاهده سایر اعضای شبکه مراقبت و هماهنگی‌ها",
        capability: "manage",
      },
      {
        id: "VIEW_PRESCRIPTIONS",
        label: "مشاهده نسخه‌ها",
        description: "مشاهده تصاویر و مشخصات نسخه‌های ثبت‌شده",
        capability: "view",
      },
    ],
  },
];

const CAPABILITY_BADGE_CONFIG: Record<
  PermissionCapabilityType,
  { label: string; icon: IconName }
> = {
  view: { label: "مشاهده", icon: "Eye" },
  log: { label: "ثبت", icon: "Plus" },
  manage: { label: "مدیریت", icon: "Sliders" },
  receive: { label: "اعلان", icon: "Bell" },
};

type Props = {
  selected: ConnectionPermission[];
  /** Omit for the editing surfaces: all canonical permissions render as interactive checkboxes. */
  onChange?: (next: ConnectionPermission[]) => void;
  disabled?: boolean;
  /**
   * Read-only review — the accept-time surface. Renders ONLY the requested
   * permissions as static grouped rows.
   */
  readOnly?: boolean;
};

export function PermissionChecklist({
  selected,
  onChange,
  disabled,
  readOnly = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const selectedSet = useMemo(() => {
    return new Set(selected.map((p) => String(p).trim().toUpperCase()));
  }, [selected]);

  const toggle = useCallback(
    (id: ConnectionPermission) => {
      if (disabled || readOnly || !onChange) return;
      const normalizedId = id.trim().toUpperCase() as ConnectionPermission;
      if (selectedSet.has(normalizedId)) {
        onChange(selected.filter((p) => String(p).trim().toUpperCase() !== normalizedId));
      } else {
        onChange([...selected, normalizedId]);
      }
    },
    [selected, selectedSet, onChange, disabled, readOnly],
  );

  // Filter groups if in readOnly mode so empty groups don't clutter the review
  const displayGroups = useMemo(() => {
    if (!readOnly) return PERMISSION_GROUPS_CONFIG;
    return PERMISSION_GROUPS_CONFIG.map((group) => ({
      ...group,
      permissions: group.permissions.filter((p) => selectedSet.has(p.id)),
    })).filter((group) => group.permissions.length > 0);
  }, [readOnly, selectedSet]);

  return (
    <View style={styles.container}>
      {displayGroups.map((group, groupIdx) => {
        const selectedCountInGroup = group.permissions.filter((p) =>
          selectedSet.has(p.id),
        ).length;

        return (
          <View
            key={group.id}
            style={[styles.groupCard, groupIdx > 0 && styles.groupSpacing]}
          >
            {/* Category Header */}
            <View style={styles.groupHeader}>
              <View style={styles.groupHeaderTitleContainer}>
                <View style={styles.groupIconContainer}>
                  <AppIcon
                    name={group.icon}
                    size={18}
                    color={theme.colors.action.primary}
                  />
                </View>
                <AppText variant="headingSm" color="primary" style={styles.groupTitleText}>
                  {group.title}
                </AppText>
              </View>

              <View style={styles.groupHeaderBadges}>
                {group.isSensitive ? (
                  <View style={styles.sensitiveBadge}>
                    <AppIcon name="Shield" size={12} color={theme.colors.status.warning} />
                    <AppText
                      variant="captionSm"
                      color="warning"
                      style={styles.sensitiveBadgeText}
                    >
                      داده‌های حساس
                    </AppText>
                  </View>
                ) : null}

                {!readOnly ? (
                  <View style={styles.countBadge}>
                    <AppText variant="captionSm" color="secondary">
                      {selectedCountInGroup} از {group.permissions.length}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>

            {group.description && !readOnly ? (
              <AppText variant="captionMd" color="secondary" style={styles.groupDesc}>
                {group.description}
              </AppText>
            ) : null}

            {/* Permission Items */}
            <View style={styles.itemsList}>
              {group.permissions.map((p, itemIdx) => {
                const isSelected = selectedSet.has(p.id);
                const capBadge = CAPABILITY_BADGE_CONFIG[p.capability] || CAPABILITY_BADGE_CONFIG.view;

                if (readOnly) {
                  return (
                    <View
                      key={p.id}
                      style={[styles.row, itemIdx > 0 && styles.borderTop]}
                      accessibilityRole="text"
                    >
                      {/* Left: Checkmark indicator */}
                      <View style={[styles.checkbox, styles.checkboxSelected]}>
                        <AppIcon name="Check" size={15} color={theme.colors.text.inverse} />
                      </View>

                      {/* Right: Content (RTL right-aligned) */}
                      <View style={styles.contentColumn}>
                        <View style={styles.titleRow}>
                          <AppText variant="bodyMd" weight="medium" color="primary">
                            {p.label}
                          </AppText>
                          <View
                            style={[
                              styles.capabilityChip,
                              p.capability === "log" && styles.capabilityChipLog,
                              p.capability === "manage" && styles.capabilityChipManage,
                              p.capability === "receive" && styles.capabilityChipReceive,
                            ]}
                          >
                            <AppText
                              variant="captionSm"
                              color={
                                p.capability === "log"
                                  ? "success"
                                  : p.capability === "manage"
                                  ? "primary"
                                  : p.capability === "receive"
                                  ? "warning"
                                  : "secondary"
                              }
                            >
                              {capBadge.label}
                            </AppText>
                          </View>
                        </View>

                        <AppText
                          variant="captionSm"
                          color="secondary"
                          style={styles.descText}
                        >
                          {p.description}
                        </AppText>
                      </View>
                    </View>
                  );
                }

                return (
                  <Pressable
                    key={p.id}
                    style={[
                      styles.row,
                      itemIdx > 0 && styles.borderTop,
                      isSelected && styles.rowSelected,
                    ]}
                    onPress={() => toggle(p.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected, disabled: !!disabled }}
                    accessibilityLabel={p.label}
                  >
                    {/* Left: Checkbox */}
                    <View
                      style={[
                        styles.checkbox,
                        isSelected && styles.checkboxSelected,
                        disabled && styles.checkboxDisabled,
                      ]}
                    >
                      {isSelected ? (
                        <AppIcon name="Check" size={15} color={theme.colors.text.inverse} />
                      ) : null}
                    </View>

                    {/* Right: Text info (Right-aligned) */}
                    <View style={styles.contentColumn}>
                      <View style={styles.titleRow}>
                        <AppText variant="bodyMd" weight="medium" color="primary">
                          {p.label}
                        </AppText>

                        <View
                          style={[
                            styles.capabilityChip,
                            p.capability === "log" && styles.capabilityChipLog,
                            p.capability === "manage" && styles.capabilityChipManage,
                            p.capability === "receive" && styles.capabilityChipReceive,
                          ]}
                        >
                          <AppText
                            variant="captionSm"
                            color={
                              p.capability === "log"
                                ? "success"
                                : p.capability === "manage"
                                ? "primary"
                                : p.capability === "receive"
                                ? "warning"
                                : "secondary"
                            }
                          >
                            {capBadge.label}
                          </AppText>
                        </View>
                      </View>

                      <AppText
                        variant="captionSm"
                        color="secondary"
                        style={styles.descText}
                      >
                        {p.description}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      width: "100%",
    },
    groupCard: {
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    groupSpacing: {
      marginTop: theme.spacing.lg,
    },
    groupHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xs,
    },
    groupHeaderTitleContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    groupIconContainer: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    groupTitleText: {
      textAlign: "right",
    },
    groupHeaderBadges: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    sensitiveBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.status.warningSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.sm,
    },
    sensitiveBadgeText: {
      fontSize: 11,
      fontWeight: "600",
    },
    countBadge: {
      backgroundColor: theme.colors.background.secondary,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.sm,
    },
    groupDesc: {
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      textAlign: "right",
    },
    itemsList: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    borderTop: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    rowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.sm,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
    },
    checkboxSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    checkboxDisabled: {
      opacity: 0.5,
    },
    contentColumn: {
      flex: 1,
      marginStart: 12,
      alignItems: "flex-end",
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 8,
      width: "100%",
    },
    descText: {
      marginTop: 2,
      textAlign: "right",
      width: "100%",
    },
    capabilityChip: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.xs,
      backgroundColor: theme.colors.background.secondary,
    },
    capabilityChipLog: {
      backgroundColor: theme.colors.status.successSoft,
    },
    capabilityChipManage: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    capabilityChipReceive: {
      backgroundColor: theme.colors.status.warningSoft,
    },
  });
