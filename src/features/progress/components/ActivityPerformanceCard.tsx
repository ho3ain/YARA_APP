import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Line, Rect } from "react-native-svg";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface ActivityPerformanceCardProps {
  id: string;
  title: string;
  iconName?: IconName;
  timeframe?: string; // e.g. "سالانه", "۳۰ روز گذشته", "۷ روز گذشته"
  mainValue: string; // e.g. "۱۵ دقیقه", "۵ دقیقه", "۲۷۶ قدم"
  subCaption?: string; // e.g. "مجموع آبان ماه", "۲۶ روز پیش (مجموع)"
  isSyncedWithHealthApp?: boolean;
  chartType?: "12_months" | "30_days" | "7_days" | "boolean";
  activeMonthIndex?: number; // 0 to 11
  activeMonthValue?: number; // e.g. 15, 10
  onPress?: () => void;
  testID?: string;
}

// 12 Solar Hijri Months abbreviations: فر، ار، خر، تی، مر، شه، مه، آب، آذ، دی، به، اس
const PERSIAN_MONTH_ABBRS = [
  "فر",
  "ار",
  "خر",
  "تی",
  "مر",
  "شه",
  "مه",
  "آب",
  "آذ",
  "دی",
  "به",
  "اس",
];

export function ActivityPerformanceCard({
  id,
  title,
  iconName = "Flag",
  timeframe = "سالانه",
  mainValue,
  subCaption,
  isSyncedWithHealthApp = false,
  chartType = "12_months",
  activeMonthIndex = 7, // آبان
  activeMonthValue = 15,
  onPress,
  testID,
}: ActivityPerformanceCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // Resolve icon
  const resolvedIcon: IconName = useMemo(() => {
    const t = title.toLowerCase();
    if (t.includes("تنفس") || t.includes("breath")) return "Wind";
    if (t.includes("تغذیه") || t.includes("غذا") || t.includes("eat") || t.includes("meal")) return "Utensils";
    if (t.includes("ورزش") || t.includes("تمرین") || t.includes("fit") || t.includes("gym")) return "Dumbbell";
    if (t.includes("گام") || t.includes("قدم") || t.includes("پیاده") || t.includes("step") || t.includes("walk")) return "Footprints";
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
            <View style={styles.iconWrap}>
              <AppIcon
                name={resolvedIcon}
                size={theme.icons.sm}
                color={theme.colors.action.primary}
              />
            </View>
            <AppText variant="labelLg" weight="bold" numberOfLines={1} style={styles.title}>
              {title}
            </AppText>
          </View>

          <View style={styles.headerRight}>
            {isSyncedWithHealthApp ? (
              <View
                style={styles.syncBadge}
                accessibilityLabel="همگام با اپلیکیشن سلامت"
              >
                <AppIcon name="Heart" size={12} color="#FFFFFF" />
              </View>
            ) : null}
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
          </View>
        </View>

        {/* Subtitle / Timeframe */}
        <AppText variant="captionMd" color="tertiary" style={styles.subtitle}>
          بازه: {timeframe}
        </AppText>

        {/* Content Row: Values Right & Bar Chart Left in RTL */}
        <View style={styles.contentRow}>
          {/* Values Group (Right) */}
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

          {/* Right Side Bar Chart */}
          <View style={styles.chartArea}>
            {chartType === "12_months" ? (
              <TwelveMonthsBarChart
                activeMonthIndex={activeMonthIndex}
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
  activeMonthIndex,
  activeValue,
  theme,
}: {
  activeMonthIndex: number;
  activeValue: number;
  theme: AppTheme;
}) {
  return (
    <View style={chartStyles.container}>
      <Svg width="144" height="52" viewBox="0 0 144 52">
        {/* Baseline Dash */}
        <Line
          x1="0"
          y1="38"
          x2="144"
          y2="38"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />

        {/* Monthly Bars */}
        {PERSIAN_MONTH_ABBRS.map((_, idx) => {
          // RTL placement
          const x = (11 - idx) * 12 + 2;
          const isActive = idx === activeMonthIndex;
          const barHeight = isActive ? Math.min(Math.max(activeValue * 2.2, 18), 34) : 0;
          const y = 38 - barHeight;

          if (!isActive) return null;

          return (
            <Rect
              key={idx}
              x={x}
              y={y}
              width="8"
              height={barHeight}
              fill={theme.colors.action.primary}
              rx="2"
            />
          );
        })}
      </Svg>

      {/* Month Letters Label Row */}
      <View style={chartStyles.lettersRow}>
        {PERSIAN_MONTH_ABBRS.map((abbr, idx) => {
          const isCurrent = idx === 8; // e.g. آذر
          return (
            <AppText
              key={idx}
              variant="captionSm"
              weight={isCurrent ? "bold" : "regular"}
              style={[
                chartStyles.letterText,
                isCurrent && { color: theme.colors.status.warning },
              ]}
            >
              {abbr}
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
      <Svg width="144" height="52" viewBox="0 0 144 52">
        <Line
          x1="0"
          y1="38"
          x2="144"
          y2="38"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />
        <Rect x="110" y="6" width="4" height="32" fill={theme.colors.action.primary} rx="1" />
        <Rect x="118" y="14" width="3" height="24" fill={theme.colors.border.secondary} rx="1" />
      </Svg>
    </View>
  );
}

function SevenDaysBarChart({ theme }: { theme: AppTheme }) {
  const bars = [14, 22, 18, 28, 20, 24, 30];
  return (
    <View style={chartStyles.container}>
      <Svg width="144" height="52" viewBox="0 0 144 52">
        <Line
          x1="0"
          y1="38"
          x2="144"
          y2="38"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />
        {bars.map((h, i) => (
          <Rect
            key={i}
            x={i * 20 + 4}
            y={38 - h}
            width="8"
            height={h}
            fill={i === 6 ? theme.colors.action.primary : theme.colors.border.secondary}
            rx="2"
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
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 2,
    marginTop: -8,
  },
  letterText: {
    fontSize: 9,
    color: "#9CA3AF",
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
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    headerRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    syncBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.colors.status.info ?? "#3B82F6",
      alignItems: "center",
      justifyContent: "center",
    },
    subtitle: {
      textAlign: "right",
      marginTop: 2,
      marginBottom: theme.spacing.sm,
    },
    contentRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      justifyContent: "space-between",
      minHeight: 60,
    },
    valueGroup: {
      gap: 2,
      justifyContent: "flex-end",
      alignItems: "flex-start",
    },
    mainValueText: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    subCaptionText: {
      marginTop: 2,
      textAlign: "right",
    },
    chartArea: {
      alignItems: "flex-start",
      justifyContent: "center",
    },
  });
}
