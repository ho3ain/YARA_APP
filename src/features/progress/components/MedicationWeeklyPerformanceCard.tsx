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

  // Dynamic user-customized appearance color & ink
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
            {/* Custom User-Selected Appearance Glyph */}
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

            {/* Larger Medication Name */}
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

                  {/* Solid Filled Circle Indicator (دایره توپر) */}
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

function renderSolidCircleIndicator(
  item: DayStatusPoint,
  theme: AppTheme,
  styles: ReturnType<typeof makeStyles>,
) {
  if (item.status === "taken") {
    // Solid Green Filled Circle with White Check
    return (
      <View style={[styles.solidCircle, styles.solidTaken]}>
        <AppIcon name="Check" size={16} color="#FFFFFF" />
      </View>
    );
  }

  if (item.status === "missed") {
    // Solid Red Filled Circle with White X
    return (
      <View style={[styles.solidCircle, styles.solidMissed]}>
        <AppIcon name="X" size={16} color="#FFFFFF" />
      </View>
    );
  }

  if (item.isToday) {
    // Solid Primary Filled Circle for Today
    return (
      <View style={[styles.solidCircle, styles.solidToday]}>
        <View style={styles.todayInnerDot} />
      </View>
    );
  }

  // Solid Soft Circle for empty / unrecorded days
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
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    solidEmpty: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
    },
    solidTaken: {
      backgroundColor: theme.colors.status.success,
    },
    solidMissed: {
      backgroundColor: theme.colors.status.error,
    },
    solidToday: {
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 2.5,
      borderColor: theme.colors.action.primary,
    },
    todayInnerDot: {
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
