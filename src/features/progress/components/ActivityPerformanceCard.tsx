import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Line, Rect } from "react-native-svg";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface MonthBarPoint {
  monthLetter: string; // "J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"
  value: number; // minutes or count
  isCurrentMonth?: boolean;
}

export interface ActivityPerformanceCardProps {
  id: string;
  title: string;
  iconName?: IconName;
  timeframe?: string; // e.g. "Year", "Last 30 days", "Last 7 days"
  mainValue: string; // e.g. "15 minute(s)", "5 minute(s)", "276 -"
  subCaption?: string; // e.g. "November (total)", "26 days ago (total)"
  isSyncedWithHealthApp?: boolean;
  chartType?: "12_months" | "30_days" | "7_days" | "boolean";
  activeMonthLetter?: string; // e.g. "N", "J"
  activeMonthValue?: number; // e.g. 15, 10
  onPress?: () => void;
  testID?: string;
}

const MONTH_LETTERS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export function ActivityPerformanceCard({
  id,
  title,
  iconName = "Flag",
  timeframe = "Year",
  mainValue,
  subCaption,
  isSyncedWithHealthApp = false,
  chartType = "12_months",
  activeMonthLetter = "N",
  activeMonthValue = 15,
  onPress,
  testID,
}: ActivityPerformanceCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // Resolve icon
  const resolvedIcon: IconName = useMemo(() => {
    const t = title.toLowerCase();
    if (t.includes("breath")) return "Wind";
    if (t.includes("eat") || t.includes("food") || t.includes("meal")) return "Utensils";
    if (t.includes("fit") || t.includes("gym") || t.includes("train")) return "Dumbbell";
    if (t.includes("step") || t.includes("walk")) return "Footprints";
    return iconName;
  }, [iconName, title]);

  return (
    <Card style={styles.card} testID={testID}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`گزارش فعالیت ${title}`}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
      >
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.iconAndTitle}>
            <AppIcon
              name={resolvedIcon}
              size={theme.icons.md}
              color={theme.colors.text.primary}
            />
            <AppText variant="labelLg" weight="bold" numberOfLines={1} style={styles.title}>
              {title}
            </AppText>
          </View>

          <View style={styles.headerRight}>
            {isSyncedWithHealthApp ? (
              <View style={styles.syncBadge}>
                <AppIcon name="Heart" size={12} color="#FFFFFF" />
              </View>
            ) : null}
            <AppIcon
              name="ChevronRight"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
          </View>
        </View>

        {/* Subtitle / Timeframe */}
        <AppText variant="captionMd" color="tertiary" style={styles.subtitle}>
          {timeframe}
        </AppText>

        {/* Content Row: Left Big Value & Right Bar Chart */}
        <View style={styles.contentRow}>
          {/* Left Side Value */}
          <View style={styles.valueGroup}>
            <AppText variant="headingLg" weight="bold" style={styles.mainValueText}>
              {mainValue}
            </AppText>

            {subCaption ? (
              <AppText variant="captionSm" color="tertiary" style={styles.subCaptionText}>
                {subCaption}
              </AppText>
            ) : null}
          </View>

          {/* Right Side Bar Chart matching Screenshot 2 */}
          <View style={styles.chartArea}>
            {chartType === "12_months" ? (
              <TwelveMonthsBarChart
                activeLetter={activeMonthLetter}
                activeValue={activeMonthValue}
                theme={theme}
              />
            ) : chartType === "30_days" ? (
              <ThirtyDaysSpikeChart theme={theme} />
            ) : chartType === "7_days" ? (
              <SevenDaysBarChart theme={theme} />
            ) : null}
          </View>
        </View>
      </Pressable>
    </Card>
  );
}

function TwelveMonthsBarChart({
  activeLetter,
  activeValue,
  theme,
}: {
  activeLetter: string;
  activeValue: number;
  theme: AppTheme;
}) {
  return (
    <View style={chartStyles.container}>
      <Svg width="144" height="60" viewBox="0 0 144 60">
        {/* Baseline Dash */}
        <Line
          x1="0"
          y1="42"
          x2="144"
          y2="42"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />

        {/* Monthly Bars */}
        {MONTH_LETTERS.map((letter, idx) => {
          const x = idx * 12 + 2;
          const isActive = letter === activeLetter;
          const barHeight = isActive ? Math.min(Math.max(activeValue * 2.2, 18), 38) : 0;
          const y = 42 - barHeight;

          if (!isActive) return null;

          return (
            <Rect
              key={idx}
              x={x}
              y={y}
              width="8"
              height={barHeight}
              fill="#4A3B32" // Espresso bar matching Screenshot 2
              rx="1.5"
            />
          );
        })}
      </Svg>

      {/* Month Letters Label Row */}
      <View style={chartStyles.lettersRow}>
        {MONTH_LETTERS.map((letter, idx) => {
          const isDec = idx === 11;
          return (
            <AppText
              key={idx}
              variant="captionSm"
              weight={isDec ? "bold" : "regular"}
              style={[
                chartStyles.letterText,
                isDec && chartStyles.currentMonthLetter,
              ]}
            >
              {letter}
            </AppText>
          );
        })}
      </View>
    </View>
  );
}

function ThirtyDaysSpikeChart({ theme }: { theme: AppTheme }) {
  return (
    <View style={chartStyles.container}>
      <Svg width="144" height="60" viewBox="0 0 144 60">
        <Line
          x1="0"
          y1="42"
          x2="144"
          y2="42"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />
        {/* Single spike representing activity 26 days ago */}
        <Rect x="20" y="8" width="4" height="34" fill="#4A3B32" rx="1" />
        <Rect x="15" y="16" width="3" height="26" fill="#D1D5DB" rx="1" />
      </Svg>
    </View>
  );
}

function SevenDaysBarChart({ theme }: { theme: AppTheme }) {
  const bars = [14, 22, 18, 28, 20, 24, 30];
  return (
    <View style={chartStyles.container}>
      <Svg width="144" height="60" viewBox="0 0 144 60">
        <Line
          x1="0"
          y1="42"
          x2="144"
          y2="42"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />
        {bars.map((h, i) => (
          <Rect
            key={i}
            x={i * 20 + 6}
            y={42 - h}
            width="8"
            height={h}
            fill="#D1D5DB"
            rx="1.5"
          />
        ))}
      </Svg>
    </View>
  );
}

const chartStyles = StyleSheet.create({
  container: {
    width: 144,
    alignItems: "center",
  },
  lettersRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 2,
    marginTop: -10,
  },
  letterText: {
    fontSize: 10,
    color: "#9CA3AF",
  },
  currentMonthLetter: {
    color: "#D2542E", // Orange/Coral highlight for Current Month 'D'
  },
});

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
      gap: theme.spacing.xxs,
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
    title: {
      flex: 1,
      color: theme.colors.text.primary,
    },
    headerRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    syncBadge: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#3B82F6",
      alignItems: "center",
      justifyContent: "center",
    },
    subtitle: {
      marginTop: 2,
      marginBottom: theme.spacing.sm,
    },
    contentRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      minHeight: 70,
    },
    valueGroup: {
      gap: 2,
      justifyContent: "flex-end",
    },
    mainValueText: {
      color: "#4A3B32", // Espresso brand tone matching Screenshot 2
    },
    subCaptionText: {
      marginTop: 2,
    },
    chartArea: {
      alignItems: "flex-end",
      justifyContent: "center",
    },
  });
}
