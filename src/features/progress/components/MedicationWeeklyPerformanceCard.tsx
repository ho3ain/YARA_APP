import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import {
  medicationAppearanceColor,
  medicationAppearanceFill,
  medicationAppearanceInk,
  medicationAppearanceFallbackInk,
} from "@/src/features/treatment/utils/medicationAppearance";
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
  /** Explicit recorded outcome, e.g. «مصرف کردم» / «مصرف نکردم». */
  lastEntryLabel?: string;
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
  lastEntryLabel,
  onPress,
  testID,
}: MedicationWeeklyCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const hasDays = days.length > 0;
  const isSevenDaysView = displayMode === "last_7_days" && hasDays;

  // Visual layout: Today is on FAR LEFT, 7 days ago on FAR RIGHT.
  const orderedDays = useMemo(() => {
    if (!days.length) return [];
    const todayIndex = days.findIndex((d) => d.isToday);
    if (todayIndex !== -1) {
      return [...days].reverse();
    }
    return days;
  }, [days]);

  // Dynamic user-customized appearance color & ink from Database
  const iconBoxBg = useMemo(() => {
    if (appearanceColor) {
      return medicationAppearanceColor(theme, appearanceColor);
    }
    return theme.colors.action.primarySoft;
  }, [appearanceColor, theme]);

  const iconInk = useMemo(() => {
    if (appearanceColor) {
      return medicationAppearanceInk(theme, appearanceColor);
    }
    return theme.colors.action.primary;
  }, [appearanceColor, theme]);

  const iconFill = useMemo(() => {
    if (appearanceColor) {
      return medicationAppearanceFill(theme, appearanceColor);
    }
    return undefined;
  }, [appearanceColor, theme]);

  const iconFallbackInk = useMemo(() => {
    if (appearanceColor) {
      return medicationAppearanceFallbackInk(theme, appearanceColor);
    }
    return theme.colors.action.primary;
  }, [appearanceColor, theme]);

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
            {/* Custom User-Selected Appearance Glyph from Database */}
            <View style={[styles.iconWrap, { backgroundColor: iconBoxBg }]}>
              <MedicationAppearanceGlyph
                icon={appearanceIcon}
                dosageForm={dosageForm}
                size={22}
                color={iconInk}
                fill={iconFill}
                fallbackColor={iconFallbackInk}
              />
            </View>

            {/* Prominent Large Medication Name */}
            <AppText
              variant="headingSm"
              weight="bold"
              numberOfLines={2}
              style={styles.title}
            >
              {name}
            </AppText>
          </View>

          <AppIcon
            name="ChevronLeft"
            size={theme.icons.sm}
            color={theme.colors.text.tertiary}
          />
        </View>

        {/* 7-Day Solid Filled Indicator Matrix */}
        {isSevenDaysView ? (
          <View style={styles.daysContainer}>
            <View style={styles.daysRow}>
              {orderedDays.map((item) => (
                <View key={item.dayKey} style={styles.dayColumn}>
                  {/* Day Label */}
                  <View style={[styles.dayLabelBadge, item.isToday && styles.todayBadge]}>
                    <AppText
                      variant="captionSm"
                      weight={item.isToday ? "bold" : "medium"}
                      style={[styles.dayLabelText, item.isToday && styles.todayLabelText]}
                    >
                      {item.isToday ? "امروز" : item.dayLabel}
                    </AppText>
                  </View>

                  {/* Solid Filled Circle Indicator */}
                  <View style={styles.dotContainer}>
                    {renderSolidCircleIndicator(item, theme, styles)}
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

            <View style={styles.pastEntryStatusRow}>
              <View
                style={[
                  styles.largeCheckBadge,
                  (lastEntryStatus === "missed" || lastEntryStatus === "skipped") &&
                    styles.largeMissedBadge,
                ]}
              >
                <AppIcon
                  name={
                    lastEntryStatus === "missed" || lastEntryStatus === "skipped"
                      ? "X"
                      : "Check"
                  }
                  size={theme.icons.md}
                  color="#FFFFFF"
                />
              </View>
              <AppText
                variant="labelMd"
                weight="bold"
                style={[
                  styles.pastEntryStatusLabel,
                  {
                    color:
                      lastEntryStatus === "missed" || lastEntryStatus === "skipped"
                        ? "#F87171"
                        : theme.colors.status.success,
                  },
                ]}
              >
                {lastEntryLabel ??
                  (lastEntryStatus === "missed" || lastEntryStatus === "skipped"
                    ? "مصرف نکردم"
                    : "مصرف کردم")}
              </AppText>
            </View>
          </View>
        )}
      </Pressable>
    </Card>
  );
}

function renderSolidCircleIndicator(
  item: DayStatusPoint,
  theme: AppTheme,
  styles: ReturnType<typeof makeStyles>,
) {
  // 1. If TAKEN: Solid Rich Green with White Checkmark (for any day, including today)
  if (item.status === "taken") {
    return (
      <View style={[styles.solidCircle, styles.solidTaken]}>
        <AppIcon name="Check" size={16} color="#FFFFFF" />
      </View>
    );
  }

  // 2. If MISSED (unconsumed): Softer Lighter Red with White X
  if (item.status === "missed") {
    return (
      <View style={[styles.solidCircle, styles.solidMissed]}>
        <AppIcon name="X" size={14} color="#FFFFFF" />
      </View>
    );
  }

  // 3. If TODAY (pending/unconsumed): Clean White Circle with Primary Ring (never green by default!)
  if (item.isToday) {
    return (
      <View style={[styles.solidCircle, styles.solidTodayPending]}>
        <View style={styles.todayInnerDot} />
      </View>
    );
  }

  // 4. Default empty / unrecorded past day: Solid neutral soft circle
  return <View style={[styles.solidCircle, styles.solidEmpty]} />;
}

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
      width: 42,
      height: 42,
      borderRadius: theme.radius.lg,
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
    solidCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    solidEmpty: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
    },
    solidTaken: {
      backgroundColor: theme.colors.status.success, // Solid green
    },
    solidMissed: {
      backgroundColor: "#F87171", // Softer lighter red matching user direction
    },
    solidTodayPending: {
      backgroundColor: "#FFFFFF", // Clean white circle for today when pending
      borderWidth: 2,
      borderColor: theme.colors.action.primary,
    },
    todayInnerDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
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
    },
    pastEntryStatusRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
    },
    pastEntryStatusLabel: {
      textAlign: "right",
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
      backgroundColor: "#F87171",
    },
  });
}
