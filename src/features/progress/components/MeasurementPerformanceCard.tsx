import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface MeasurementTrendPoint {
  x: number;
  y: number;
}

export interface MeasurementCardValue {
  label: string; // e.g. "۱۲۰ سیستولیک", "۷۰ دیاستولیک"
}

export interface MeasurementPerformanceCardProps {
  id: string;
  title: string;
  iconName?: IconName;
  timeframe?: string; // e.g. "سالانه", "ماهانه", "هفتگی"
  values: MeasurementCardValue[];
  dateLabel: string; // e.g. "۳۱ خرداد ۱۴۰۵"
  isSyncedWithHealthApp?: boolean;
  trendPoints?: MeasurementTrendPoint[];
  onPress?: () => void;
  testID?: string;
}

export function MeasurementPerformanceCard({
  id,
  title,
  iconName = "Activity",
  timeframe = "سالانه",
  values = [],
  dateLabel,
  isSyncedWithHealthApp = false,
  trendPoints = [],
  onPress,
  testID,
}: MeasurementPerformanceCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // Resolve icon
  const resolvedIcon: IconName = useMemo(() => {
    const t = title.toLowerCase();
    if (t.includes("فشار") || t.includes("blood pressure") || t.includes("pressure")) return "Activity";
    if (t.includes("قند") || t.includes("sugar") || t.includes("glucose")) return "Droplet";
    if (t.includes("ضربان") || t.includes("heart") || t.includes("pulse")) return "Heart";
    if (t.includes("وزن") || t.includes("weight") || t.includes("bmi")) return "Scale";
    if (t.includes("اکسیژن") || t.includes("oxygen") || t.includes("spo2")) return "Wind";
    if (t.includes("دما") || t.includes("تب") || t.includes("temperature")) return "Thermometer";
    return iconName;
  }, [iconName, title]);

  return (
    <Card style={styles.card} testID={testID}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`گزارش اندازه‌گیری ${title}`}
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

        {/* Subtitle / Timeframe in Persian */}
        <AppText variant="captionMd" color="tertiary" style={styles.subtitle}>
          بازه: {timeframe}
        </AppText>

        {/* Content Row: Left Trendline Chart & Right Value */}
        <View style={styles.contentRow}>
          {/* Values Column (Right side in RTL) */}
          <View style={styles.valuesGroup}>
            {values.map((v, index) => (
              <AppText
                key={index}
                variant={index === 0 ? "headingLg" : "labelLg"}
                weight="bold"
                style={styles.valueText}
              >
                {v.label}
              </AppText>
            ))}

            {dateLabel ? (
              <AppText variant="captionSm" color="tertiary" style={styles.dateText}>
                {dateLabel}
              </AppText>
            ) : null}
          </View>

          {/* Trendline Chart Area (Left side in RTL) */}
          <View style={styles.chartArea}>
            <MeasurementMiniTrendChart points={trendPoints} theme={theme} />
          </View>
        </View>
      </Pressable>
    </Card>
  );
}

function MeasurementMiniTrendChart({
  points,
  theme,
}: {
  points: MeasurementTrendPoint[];
  theme: AppTheme;
}) {
  const chartPoints = useMemo(
    () => (points && points.length > 0 ? points : []),
    [points],
  );

  const pathD = useMemo(() => {
    if (chartPoints.length < 2) return "";
    return chartPoints.reduce((acc, pt, i) => {
      return i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
    }, "");
  }, [chartPoints]);

  // No real readings → no fabricated trend line. The baseline stays to keep
  // the card's visual rhythm honest.
  if (chartPoints.length < 2) {
    return (
      <View style={chartStyles.container}>
        <Svg width="120" height="50" viewBox="0 0 100 50">
          <Line
            x1="0"
            y1="46"
            x2="100"
            y2="46"
            stroke={theme.colors.border.secondary}
            strokeDasharray="2,2"
            strokeWidth="1"
          />
        </Svg>
      </View>
    );
  }

  return (
    <View style={chartStyles.container}>
      <Svg width="120" height="50" viewBox="0 0 100 50">
        {/* Baseline Dash */}
        <Line
          x1="0"
          y1="46"
          x2="100"
          y2="46"
          stroke={theme.colors.border.secondary}
          strokeDasharray="2,2"
          strokeWidth="1"
        />

        {/* Connected Trend Line */}
        {pathD ? (
          <Path
            d={pathD}
            fill="none"
            stroke={theme.colors.action.primary}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Trend Dots */}
        {chartPoints.map((pt, idx) => (
          <Circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r="3.5"
            fill={theme.colors.action.primary}
          />
        ))}
      </Svg>
    </View>
  );
}

const chartStyles = StyleSheet.create({
  container: {
    width: 120,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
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
    valuesGroup: {
      gap: 2,
      justifyContent: "flex-end",
      alignItems: "flex-start",
    },
    valueText: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    dateText: {
      marginTop: 2,
      textAlign: "right",
    },
    chartArea: {
      alignItems: "flex-start",
      justifyContent: "center",
    },
  });
}
