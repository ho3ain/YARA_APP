import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface DayStatusPoint {
  dayKey: string; // YYYY-MM-DD
  dayLabel: string; // e.g. "ش", "ی", "د"
  fullDateLabel?: string;
  isToday: boolean;
  status: "taken" | "late" | "missed" | "skipped" | "pending" | "empty";
  takenCount?: number;
  totalDue?: number;
}

export interface MedicationWeeklyCardProps {
  id: string;
  name: string;
  dosageForm?: string | null;
  appearanceIcon?: string | null;
  appearanceColor?: string | null;
  displayMode?: "last_7_days" | "past_entries";
  days?: DayStatusPoint[];
  lastEntryDate?: string;
  lastEntryStatus?: "taken" | "missed" | "skipped" | "pending";
  onPress?: () => void;
  testID?: string;
}

export function MedicationWeeklyPerformanceCard({
  id,
  name,
  dosageForm,
  appearanceIcon,
  appearanceColor,
  displayMode = "last_7_days",
  days = [],
  lastEntryDate,
  lastEntryStatus = "taken",
  onPress,
  testID,
}: MedicationWeeklyCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // Resolve dosage form icon
  const iconName: IconName = useMemo(() => {
    if (appearanceIcon && appearanceIcon in ICONS_MAP) {
      return ICONS_MAP[appearanceIcon];
    }
    const form = (dosageForm ?? "").toLowerCase();
    const n = name.toLowerCase();
    if (
      form.includes("gel") ||
      form.includes("cream") ||
      form.includes("ointment") ||
      n.includes("gel") ||
      n.includes("cream") ||
      n.includes("ژل")
    ) {
      return "Sparkles";
    }
    if (form.includes("drop") || n.includes("drop") || form.includes("eye") || form.includes("قطره")) {
      return "Droplet";
    }
    if (form.includes("spray") || n.includes("spray") || form.includes("اسپری")) {
      return "Wind";
    }
    if (form.includes("inject") || form.includes("vial") || n.includes("آمپول") || n.includes("تزریق")) {
      return "Syringe";
    }
    return "Pill";
  }, [appearanceIcon, dosageForm, name]);

  const hasDays = days.length > 0;
  const isSevenDaysView = displayMode === "last_7_days" && hasDays;

  // Visual layout requirement:
  // Today is on the FAR LEFT, 7 days ago is on the FAR RIGHT.
  // With direction: 'ltr', array [Today, Day-1, Day-2, Day-3, Day-4, Day-5, Day-6]
  // renders Today at index 0 (far left) and Day-6 at index 6 (far right).
  const orderedDays = useMemo(() => {
    if (!days.length) return [];
    const todayIndex = days.findIndex((d) => d.isToday);
    if (todayIndex !== -1) {
      // If days array is [Day-6, Day-5, ..., Day-1, Today]
      // Reversing gives [Today, Day-1, ..., Day-6] -> Today on Left, 7 days ago on Right
      return [...days].reverse();
    }
    return days;
  }, [days]);

  return (
    <Card style={styles.card} testID={testID}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`گزارش داروی ${name}`}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
      >
        {/* Top Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.iconAndTitle}>
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: appearanceColor || theme.colors.action.primarySoft },
              ]}
            >
              <AppIcon
                name={iconName}
                size={theme.icons.sm}
                color={theme.colors.action.primary}
              />
            </View>
            <AppText variant="labelLg" weight="bold" numberOfLines={1} style={styles.title}>
              {name}
            </AppText>
          </View>

          <AppIcon
            name="ChevronLeft"
            size={theme.icons.sm}
            color={theme.colors.text.tertiary}
          />
        </View>

        {/* 7-Day Matrix with Today on FAR LEFT and 7 days ago on FAR RIGHT */}
        {isSevenDaysView ? (
          <View style={styles.daysContainer}>
            <View style={styles.daysRow}>
              {orderedDays.map((item) => (
                <View key={item.dayKey} style={styles.dayColumn}>
                  {/* Day Label with Today Highlight */}
                  <View style={[styles.dayLabelBadge, item.isToday && styles.todayBadge]}>
                    <AppText
                      variant="captionSm"
                      weight={item.isToday ? "bold" : "medium"}
                      style={[styles.dayLabelText, item.isToday && styles.todayLabelText]}
                    >
                      {item.isToday ? "امروز" : item.dayLabel}
                    </AppText>
                  </View>

                  {/* Prominent Large Status Indicator Circle */}
                  <View style={styles.dotContainer}>
                    {renderLargeStatusIndicator(item, theme, styles)}
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.pastEntryContainer}>
            {lastEntryDate ? (
              <AppText variant="captionMd" color="secondary" style={styles.pastEntryDate}>
                {lastEntryDate}
              </AppText>
            ) : null}

            <View
              style={[
                styles.largeCheckBadge,
                lastEntryStatus === "missed" && styles.largeMissedBadge,
              ]}
            >
              <AppIcon
                name={lastEntryStatus === "missed" ? "X" : "Check"}
                size={theme.icons.md}
                color="#FFFFFF"
              />
            </View>
          </View>
        )}
      </Pressable>
    </Card>
  );
}

function renderLargeStatusIndicator(
  item: DayStatusPoint,
  theme: AppTheme,
  styles: ReturnType<typeof makeStyles>,
) {
  if (item.status === "taken") {
    return (
      <View style={[styles.statusCircle, styles.circleTaken]}>
        <AppIcon name="Check" size={16} color="#FFFFFF" />
      </View>
    );
  }

  if (item.status === "missed") {
    return (
      <View style={[styles.statusCircle, styles.circleMissed]}>
        <AppIcon name="X" size={16} color="#FFFFFF" />
      </View>
    );
  }

  if (item.isToday) {
    return (
      <View style={[styles.statusCircle, styles.circleToday]}>
        <View style={styles.circleTodayInner} />
      </View>
    );
  }

  return <View style={[styles.statusCircle, styles.circleEmpty]} />;
}

const ICONS_MAP: Record<string, IconName> = {
  pill: "Pill",
  capsule: "Pill",
  tablet: "Pill",
  drop: "Droplet",
  spray: "Wind",
  gel: "Sparkles",
  cream: "Sparkles",
  injection: "Syringe",
  syrup: "FlaskConical",
};

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      padding: 0,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      marginBottom: theme.spacing.md,
      overflow: "hidden",
      ...theme.shadows.sm,
    },
    pressable: {
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    headerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    iconAndTitle: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    daysContainer: {
      marginTop: theme.spacing.xs,
    },
    daysRow: {
      direction: "ltr",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    dayColumn: {
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    dayLabelBadge: {
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: theme.radius.sm,
      minWidth: 28,
      alignItems: "center",
      justifyContent: "center",
    },
    todayBadge: {
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: 8,
    },
    dayLabelText: {
      color: theme.colors.text.secondary,
      fontSize: 12,
    },
    todayLabelText: {
      color: "#FFFFFF",
      fontWeight: "bold",
    },
    dotContainer: {
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    statusCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    circleEmpty: {
      borderWidth: 2,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.secondary,
    },
    circleTaken: {
      backgroundColor: theme.colors.status.success,
    },
    circleMissed: {
      backgroundColor: theme.colors.status.error,
    },
    circleToday: {
      borderWidth: 2.5,
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    circleTodayInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.action.primary,
    },
    pastEntryContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    pastEntryDate: {
      textAlign: "center",
      marginBottom: 2,
    },
    largeCheckBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.status.success,
      alignItems: "center",
      justifyContent: "center",
    },
    largeMissedBadge: {
      backgroundColor: theme.colors.status.error,
    },
  });
}
