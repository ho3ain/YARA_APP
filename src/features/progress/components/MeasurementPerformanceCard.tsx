import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface MeasurementTrendPoint {
  x: number; // 0 to 100 percentage across timeline
  y: number; // 0 to 100 percentage height (inverted in SVG)
}

export interface MeasurementCardValue {
  label: string; // e.g. "120 sys", "70 dia", "65 bpm"
  isPrimary?: boolean;
}

export interface MeasurementPerformanceCardProps {
  id: string;
  title: string;
  iconName?: IconName;
  timeframe?: string; // e.g. "Year", "Last 30 days"
  values: MeasurementCardValue[];
  dateLabel?: string; // e.g. "6/21/26"
  isSyncedWithHealthApp?: boolean;
  trendPoints?: MeasurementTrendPoint[];
  onPress?: () => void;
  testID?: string;
}

export function MeasurementPerformanceCard({
  id,
  title,
  iconName = "Activity",
  timeframe = "Year",
  values,
  dateLabel,
  isSyncedWithHealthApp = false,
  trendPoints = [],
  onPress,
  testID,
}: MeasurementPerformanceCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // Generate SVG polyline string if points provided
  const pointsString = useMemo(() => {
    if (trendPoints.length < 2) return "";
    return trendPoints
      .map((p) => `${p.x * 1.2},${100 - p.y * 0.8}`)
      .join(" ");
  }, [trendPoints]);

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
            <AppIcon
              name={iconName}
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

        {/* Content Row: Left Values & Right Trend Chart */}
        <View style={styles.contentRow}>
          {/* Left Values List */}
          <View style={styles.valuesList}>
            {values.map((v, idx) => (
              <AppText
                key={idx}
                variant={v.isPrimary !== false ? "headingMd" : "bodyMd"}
                weight="bold"
                style={styles.valueText}
              >
                {v.label}
              </AppText>
            ))}

            {dateLabel ? (
              <AppText variant="captionSm" color="tertiary" style={styles.dateLabel}>
                {dateLabel}
              </AppText>
            ) : null}
          </View>

          {/* Right Trend Chart / Dots matching Screenshot 1 */}
          <View style={styles.chartContainer}>
            <Svg width="120" height="90" viewBox="0 0 120 90">
              {/* Optional Subtle Grid Line */}
              <Line
                x1="0"
                y1="80"
                x2="120"
                y2="80"
                stroke={theme.colors.border.secondary}
                strokeDasharray="3,3"
                strokeWidth="1"
              />

              {/* Connecting Line if points exist */}
              {pointsString ? (
                <Polyline
                  points={pointsString}
                  fill="none"
                  stroke="#4A3B32"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}

              {/* Trend Dots */}
              {trendPoints.length > 0 ? (
                trendPoints.map((p, idx) => (
                  <Circle
                    key={idx}
                    cx={p.x * 1.1 + 5}
                    cy={80 - p.y * 0.7}
                    r="4"
                    fill="#4A3B32"
                  />
                ))
              ) : (
                <>
                  <Circle cx="85" cy="28" r="3.5" fill="#4A3B32" />
                  <Circle cx="85" cy="48" r="3.5" fill="#4A3B32" />
                  <Circle cx="85" cy="74" r="3.5" fill="#4A3B32" />
                </>
              )}
            </Svg>
          </View>
        </View>
      </Pressable>
    </Card>
  );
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
      backgroundColor: "#3B82F6", // Blue Health sync badge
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
      minHeight: 80,
    },
    valuesList: {
      gap: 2,
      justifyContent: "flex-end",
    },
    valueText: {
      color: "#4A3B32", // Espresso brand tone matching Screenshot 1
    },
    dateLabel: {
      marginTop: 4,
    },
    chartContainer: {
      width: 120,
      height: 90,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
