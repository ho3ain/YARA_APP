import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface DayStatusPoint {
  dayKey: string; // YYYY-MM-DD
  dayLabel: string; // "Wed", "Thu" or "ش", "ی"
  fullDateLabel?: string; // "Dec 03"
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
  lastEntryDate?: string; // e.g. "Dec 03"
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
    if (form.includes("gel") || form.includes("cream") || form.includes("ointment") || n.includes("gel") || n.includes("cream")) {
      return "Sparkles"; // or Tube-like icon
    }
    if (form.includes("drop") || n.includes("drop") || form.includes("eye") || form.includes("ear")) {
      return "Droplet";
    }
    if (form.includes("spray") || n.includes("spray") || form.includes("inhaler")) {
      return "Wind";
    }
    if (form.includes("inject") || form.includes("vial") || n.includes("ampoul") || n.includes("pen")) {
      return "Syringe";
    }
    return "Pill";
  }, [appearanceIcon, dosageForm, name]);

  const hasDays = days.length > 0;
  const isSevenDaysView = displayMode === "last_7_days" && hasDays;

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
            name="ChevronRight"
            size={theme.icons.sm}
            color={theme.colors.text.tertiary}
            style={styles.chevron}
          />
        </View>

        {/* Subtitle */}
        <AppText variant="captionMd" color="tertiary" style={styles.subtitle}>
          {isSevenDaysView ? "Last 7 days" : "Past entries"}
        </AppText>

        {/* Bottom Section: 7-Day Matrix OR Past Entry Checkmark */}
        {isSevenDaysView ? (
          <View style={styles.daysContainer}>
            <View style={styles.daysRow}>
              {days.map((item) => (
                <View key={item.dayKey} style={styles.dayColumn}>
                  {/* Day Label with Today Capsule */}
                  <View style={[styles.dayLabelBadge, item.isToday && styles.todayBadge]}>
                    <AppText
                      variant="captionSm"
                      weight={item.isToday ? "bold" : "medium"}
                      style={[styles.dayLabelText, item.isToday && styles.todayLabelText]}
                    >
                      {item.dayLabel}
                    </AppText>
                  </View>

                  {/* Status Indicator Dot / Checkmark */}
                  <View style={styles.dotContainer}>
                    {renderDayStatusDot(item, theme, styles)}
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
                size={theme.icons.sm}
                color="#FFFFFF"
              />
            </View>
          </View>
        )}
      </Pressable>
    </Card>
  );
}

function renderDayStatusDot(item: DayStatusPoint, theme: AppTheme, styles: ReturnType<typeof makeStyles>) {
  if (item.status === "taken") {
    return (
      <View style={[styles.statusDot, styles.dotTaken]}>
        <AppIcon name="Check" size={10} color="#FFFFFF" />
      </View>
    );
  }

  if (item.status === "missed") {
    return (
      <View style={[styles.statusDot, styles.dotMissed]}>
        <AppIcon name="X" size={10} color="#FFFFFF" />
      </View>
    );
  }

  if (item.isToday) {
    return (
      <View style={[styles.statusDot, styles.dotTodayOuter]}>
        <View style={styles.dotTodayInner} />
      </View>
    );
  }

  return <View style={[styles.statusDot, styles.dotEmpty]} />;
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
      gap: theme.spacing.sm,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    iconAndTitle: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    iconWrap: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      color: theme.colors.text.primary,
    },
    chevron: {
      transform: [{ scaleX: 1 }],
    },
    subtitle: {
      marginTop: -theme.spacing.xxs,
      marginBottom: theme.spacing.xs,
    },
    daysContainer: {
      marginTop: theme.spacing.xs,
    },
    daysRow: {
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
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.sm,
      minWidth: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    todayBadge: {
      backgroundColor: "#4A3B32", // Dark Espresso Capsule matching Screenshot 1
      borderRadius: theme.radius.sm,
    },
    dayLabelText: {
      color: theme.colors.text.secondary,
    },
    todayLabelText: {
      color: "#FFFFFF",
    },
    dotContainer: {
      height: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    statusDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      alignItems: "center",
      justifyContent: "center",
    },
    dotEmpty: {
      backgroundColor: theme.colors.border.secondary,
    },
    dotTaken: {
      backgroundColor: theme.colors.status.success,
    },
    dotMissed: {
      backgroundColor: theme.colors.status.error,
    },
    dotTodayOuter: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: "#4A3B32",
      backgroundColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
    },
    dotTodayInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: "#4A3B32",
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
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.status.success,
      alignItems: "center",
      justifyContent: "center",
    },
    largeMissedBadge: {
      backgroundColor: theme.colors.status.error,
    },
  });
}
