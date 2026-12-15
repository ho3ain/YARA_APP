/**
 * PermissionChecklist — Categorized, Collapsible Human-Understandable Permission Selector & Reviewer.
 *
 * Provides structured categorization across 6 human-friendly groups:
 * 1. Medications (اطلاعات و برنامه داروها)
 * 2. Measurements & Vitals (اندازه‌گیری‌ها و علائم حیاتی)
 * 3. Symptoms & Mood (علائم و وضعیت روحی — با نشان داده‌های حساس)
 * 4. Care Tasks & Routines (وظایف مراقبتی و روتین‌ها)
 * 5. Reminders & Alerts (یادآورها و هشدارها)
 * 6. Reports & Insights (گزارش‌ها و سوابق سلامت)
 *
 * Capabilities & Visual Hierarchy:
 * - View (مشاهده): Eye icon
 * - Log (ثبت): Plus icon
 * - Manage (مدیریت): Sliders icon
 * - Receive (اعلان): Bell icon
 *
 * Features:
 * - Collapsible category cards with selected count badge and smooth layout animation.
 * - RTL layout: Capability icon & text info on right, Checkbox on left.
 * - Smooth spring & press selection animation with tactile haptic feedback.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from "react-native";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { haptics } from "@/src/lib/haptics";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { type ConnectionPermission } from "../constants/connectionTypes";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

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

export const CAPABILITY_CONFIG: Record<
  PermissionCapabilityType,
  { label: string; icon: IconName; colorKey: "primary" | "success" | "manage" | "warning" }
> = {
  view: { label: "مشاهده", icon: "Eye", colorKey: "primary" },
  log: { label: "ثبت", icon: "Plus", colorKey: "success" },
  manage: { label: "مدیریت", icon: "Sliders", colorKey: "manage" },
  receive: { label: "اعلان", icon: "Bell", colorKey: "warning" },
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
  /** Whether all groups should start expanded by default */
  defaultExpandedAll?: boolean;
};

/**
 * AnimatedPermissionRow — Smooth interactive permission row with spring animation,
 * capability icon on right, and checkbox on left.
 */
function AnimatedPermissionRow({
  permission,
  isSelected,
  onToggle,
  disabled,
  readOnly,
  isFirst,
}: {
  permission: PermissionItemConfig;
  isSelected: boolean;
  onToggle: () => void;
  disabled?: boolean;
  readOnly?: boolean;
  isFirst?: boolean;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const checkAnim = useRef(new Animated.Value(isSelected ? 1 : 0.85)).current;

  useEffect(() => {
    Animated.spring(checkAnim, {
      toValue: isSelected ? 1 : 0.85,
      friction: 6,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, [isSelected, checkAnim]);

  const handlePressIn = () => {
    if (disabled || readOnly) return;
    Animated.timing(scaleAnim, {
      toValue: 0.98,
      duration: 70,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (disabled || readOnly) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  };

  const capConfig = CAPABILITY_CONFIG[permission.capability] || CAPABILITY_CONFIG.view;

  // Icon styling per capability
  const iconBgColor =
    permission.capability === "log"
      ? theme.colors.status.successSoft
      : permission.capability === "manage"
      ? theme.colors.action.primarySoft
      : permission.capability === "receive"
      ? theme.colors.status.warningSoft
      : theme.colors.action.primarySoft;

  const iconColor =
    permission.capability === "log"
      ? theme.colors.status.success
      : permission.capability === "manage"
      ? theme.colors.action.primaryDark
      : permission.capability === "receive"
      ? theme.colors.status.warning
      : theme.colors.action.primary;

  if (readOnly) {
    return (
      <View
        style={[styles.row, !isFirst && styles.borderTop]}
        accessibilityRole="text"
      >
        {/* Left Side (RTL End): Checked Indicator */}
        <View style={[styles.checkbox, styles.checkboxSelected]}>
          <AppIcon name="Check" size={14} color="#FFFFFF" strokeWidth={2.5} />
        </View>

        {/* Right Side (RTL Start): Capability Icon + Title & Description */}
        <View style={styles.itemContentRight}>
          <View style={styles.textContent}>
            <AppText variant="bodyMd" weight="bold" color="primary" style={styles.rightAlign}>
              {permission.label}
            </AppText>
            <AppText variant="captionSm" color="secondary" style={styles.descText}>
              {permission.description}
            </AppText>
          </View>
          <View style={[styles.capabilityIconBox, { backgroundColor: iconBgColor }]}>
            <AppIcon name={capConfig.icon} size={16} color={iconColor} strokeWidth={2.2} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        style={[
          styles.row,
          !isFirst && styles.borderTop,
          isSelected && styles.rowSelected,
        ]}
        onPress={() => {
          haptics.selection();
          onToggle();
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected, disabled: !!disabled }}
        accessibilityLabel={permission.label}
      >
        {/* Left Side (RTL End): Checkbox */}
        <Animated.View
          style={[
            styles.checkbox,
            isSelected && styles.checkboxSelected,
            disabled && styles.checkboxDisabled,
            { transform: [{ scale: checkAnim }] },
          ]}
        >
          {isSelected ? (
            <AppIcon name="Check" size={14} color="#FFFFFF" strokeWidth={2.5} />
          ) : null}
        </Animated.View>

        {/* Right Side (RTL Start): Capability Icon + Title & Description */}
        <View style={styles.itemContentRight}>
          <View style={styles.textContent}>
            <AppText
              variant="bodyMd"
              weight={isSelected ? "bold" : "medium"}
              color="primary"
              style={styles.rightAlign}
            >
              {permission.label}
            </AppText>
            <AppText variant="captionSm" color="secondary" style={styles.descText}>
              {permission.description}
            </AppText>
          </View>
          <View style={[styles.capabilityIconBox, { backgroundColor: iconBgColor }]}>
            <AppIcon name={capConfig.icon} size={16} color={iconColor} strokeWidth={2.2} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function PermissionChecklist({
  selected,
  onChange,
  disabled,
  readOnly = false,
  defaultExpandedAll = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const selectedSet = useMemo(() => {
    return new Set(selected.map((p) => String(p).trim().toUpperCase()));
  }, [selected]);

  // Collapsible state per group — all groups start expanded by default for easy scanning
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    PERMISSION_GROUPS_CONFIG.forEach((g) => {
      initial[g.id] = true;
    });
    return initial;
  });

  const toggleGroupCollapse = useCallback((groupId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }, []);

  const togglePermission = useCallback(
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
        const isExpanded = readOnly ? true : !!expandedGroups[group.id];

        return (
          <View
            key={group.id}
            style={[styles.groupCard, groupIdx > 0 && styles.groupSpacing]}
          >
            {/* Collapsible Category Header — Icon & Title only on Right, Count Badge & Chevron on Left */}
            <Pressable
              style={({ pressed }) => [
                styles.groupHeaderPressable,
                pressed && !readOnly && { opacity: 0.8 },
                isExpanded && styles.groupHeaderExpandedBorder,
              ]}
              onPress={() => !readOnly && toggleGroupCollapse(group.id)}
              accessibilityRole={readOnly ? "none" : "button"}
              accessibilityLabel={`${group.title}، ${toPersianDigits(selectedCountInGroup)} از ${toPersianDigits(group.permissions.length)} انتخاب شده`}
              accessibilityState={{ expanded: isExpanded }}
            >
              {/* Left Side (RTL End): Badge(s) + Chevron */}
              <View style={styles.groupHeaderLeft}>
                {!readOnly ? (
                  <AppIcon
                    name={isExpanded ? "ChevronUp" : "ChevronDown"}
                    size={18}
                    color={theme.colors.text.secondary}
                  />
                ) : null}

                {!readOnly ? (
                  <View
                    style={[
                      styles.countBadge,
                      selectedCountInGroup > 0 && styles.countBadgeActive,
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={selectedCountInGroup > 0 ? "bold" : "regular"}
                      color={selectedCountInGroup > 0 ? "primary" : "secondary"}
                    >
                      {toPersianDigits(selectedCountInGroup)} از {toPersianDigits(group.permissions.length)}
                    </AppText>
                  </View>
                ) : null}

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
              </View>

              {/* Right Side (RTL Start): Category Icon & Title */}
              <View style={styles.groupHeaderRight}>
                <AppText variant="headingSm" color="primary" style={styles.groupTitleText}>
                  {group.title}
                </AppText>
                <View style={styles.groupIconContainer}>
                  <AppIcon
                    name={group.icon}
                    size={18}
                    color={theme.colors.action.primary}
                  />
                </View>
              </View>
            </Pressable>

            {/* Collapsible Content: Permission Items */}
            {isExpanded ? (
              <View style={styles.itemsList}>
                {group.permissions.map((p, itemIdx) => (
                  <AnimatedPermissionRow
                    key={p.id}
                    permission={p}
                    isSelected={selectedSet.has(p.id)}
                    onToggle={() => togglePermission(p.id)}
                    disabled={disabled}
                    readOnly={readOnly}
                    isFirst={itemIdx === 0}
                  />
                ))}
              </View>
            ) : null}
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
      marginTop: theme.spacing.md,
    },
    groupHeaderPressable: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
    },
    groupHeaderExpandedBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    groupHeaderRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
      justifyContent: "flex-start",
    },
    groupIconContainer: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    groupTitleText: {
      textAlign: "right",
      flexShrink: 1,
    },
    groupHeaderLeft: {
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
      borderRadius: theme.radius.full,
    },
    sensitiveBadgeText: {
      fontSize: 11,
      fontWeight: "bold",
    },
    countBadge: {
      backgroundColor: theme.colors.background.main,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.full,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.secondary,
    },
    countBadgeActive: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    itemsList: {
      backgroundColor: theme.colors.background.surface,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: theme.spacing.md,
      gap: theme.spacing.md,
    },
    rowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    borderTop: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    itemContentRight: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      flex: 1,
      gap: theme.spacing.sm,
    },
    capabilityIconBox: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    textContent: {
      flex: 1,
    },
    rightAlign: {
      textAlign: "right",
    },
    descText: {
      textAlign: "right",
      lineHeight: 18,
      marginTop: 2,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 1.8,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    checkboxDisabled: {
      opacity: 0.5,
    },
  });
