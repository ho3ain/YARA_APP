import { Spinner } from "@/src/components/ui/Spinner";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { Card } from "@/src/components/ui/Card";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import type {
  ProgressChart,
  ProgressTimeRange,
} from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  buildChartViewModel,
  chartSummaryDisplay,
  legendEntries,
  resolveChartRenderer,
  type ChartDirection,
} from "../../utils/progressChartModel";
import { useMeasurementUnits } from "@/src/lib/settings/useMeasurementUnits";
import {
  buildWindowLabel,
  chartIsDrawable,
  formatSummaryValue,
  progressRangeLabel,
  toneToStatusKey,
} from "../../utils/progressFormat";
import { seriesColors, toneColor } from "../../utils/progressPalette";
import {
  buildChartInsight,
  chartAccessibilitySummary,
  missingDaysLabel,
} from "../../utils/progressChartInsights";
import { RangePickerSheet } from "../RangePickerSheet";
import {
  AreaRenderer,
  BarRenderer,
  DistributionRenderer,
  GaugeRenderer,
  LineRenderer,
  StackedBarRenderer,
} from "./renderers";

type Props = {
  chart: ProgressChart;
  /** The window this card is actually showing (may differ per card). */
  range: ProgressTimeRange | string;
  direction: ChartDirection;
  /** Extra window is still loading / its fetch failed. */
  pending?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  /** Three-dot menu actions — both are persisted through the view-config API. */
  onRequestHide: () => void;
  onRequestRangeChange: (range: ProgressTimeRange, window?: { from: string; to: string }) => void;
  /** Stored override for this card (pre-selects the menu, shows custom window). */
  setting?: { hidden: boolean; range: ProgressTimeRange; from?: string | null; to?: string | null };
  /** No menu in a granted view: layout edits belong to the owner, not the reader. */
  readOnly?: boolean;
  openMenu: boolean;
  onMenuOpened: () => void;
  onMenuClosed: () => void;
};

/**
 * One visualisable datum = one card.
 *
 * The backend describes the chart (`type`, series, summary, axis, unit) and the
 * card picks the renderer; a chart that cannot be drawn — or a metric where a
 * chart is meaningless — shows its summary block instead of an empty frame.
 */
export function ProgressChartCard({
  chart,
  range,
  direction,
  pending,
  failed,
  onRetry,
  onRequestHide,
  onRequestRangeChange,
  openMenu,
  onMenuOpened,
  onMenuClosed,
  setting,
  readOnly,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [width, setWidth] = useState(0);

  const onLayout = useCallback(
    (event: { nativeEvent: { layout: { width: number } } }) => {
      const next = Math.floor(event.nativeEvent.layout.width);
      // Only react to a real change: re-measuring on every keystroke of a modal
      // behind this card would rebuild the whole SVG tree.
      setWidth((prev) => (Math.abs(prev - next) > 8 ? next : prev));
    },
    [],
  );

  const units = useMeasurementUnits();
  // The unit the account chose is applied to the summary and the drawing at the
  // same time, so the number under the title is the number the line is drawn in.
  const model = useMemo(
    () => buildChartViewModel(chart, { direction, display: units }),
    [chart, direction, units],
  );
  const summary = useMemo(() => chartSummaryDisplay(chart, units), [chart, units]);
  const renderer = resolveChartRenderer(model);
  const drawable = chartIsDrawable(chart);
  const colors = seriesColors(theme, model.series.length);
  const legend = legendEntries(model);

  const summaryColor = toneColor(theme, toneToStatusKey(chart.summary?.tone));
  const windowLabel = buildWindowLabel(chart);

  // The ONE interpretation both the eye and the screen reader read (§19):
  // missing days, record counts and the values' direction, restated from the
  // same view-model the renderers draw — never a separate summary logic.
  const insight = useMemo(() => buildChartInsight(model), [model]);
  const missingNote = missingDaysLabel(insight);
  const plotA11yLabel = useMemo(
    () =>
      chartAccessibilitySummary(model, insight, {
        title: chart.title,
        periodLabel: windowLabel || progressRangeLabel(range as ProgressTimeRange),
      }),
    [model, insight, chart.title, windowLabel, range],
  );

  return (
    <Card padding="none" style={styles.card}>
      <View style={styles.header} onLayout={onLayout}>
        <View style={styles.titleBox}>
          <AppText variant="labelLg" numberOfLines={2}>
            {chart.title}
          </AppText>
          {chart.subtitle ? (
            <AppText variant="captionSm" color="tertiary" numberOfLines={2}>
              {chart.subtitle}
            </AppText>
          ) : null}
        </View>

        <View style={styles.actions}>
          {pending ? (
            <Spinner />
          ) : (
            <AppText variant="headingMd" style={{ color: summaryColor }} numberOfLines={1}>
              {formatSummaryValue(summary.value, summary.unit)}
            </AppText>
          )}
          <AppText variant="captionSm" color="tertiary" numberOfLines={1} align="right">
            {chart.summary?.label ?? ""}
          </AppText>
          {readOnly ? null : (
            <Pressable
              onPress={onMenuOpened}
              accessibilityRole="button"
              accessibilityLabel={`گزینه‌های کارت ${chart.title}`}
              hitSlop={10}
              style={({ pressed }) => [styles.menuButton, pressed && styles.menuPressed]}
            >
              <AppIcon name="EllipsisVertical" size={theme.icons.md} color={theme.colors.text.secondary} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.body}>
        {failed ? (
          <View style={styles.inlineError}>
            <AppText variant="captionMd" color="error" style={{ flex: 1 }}>
              دریافت بازهٔ زمانی این کارت ناموفق بود.
            </AppText>
            {onRetry ? (
              <AppText
                variant="labelMd"
                color="info"
                onPress={onRetry}
                accessibilityRole="button"
              >
                تلاش دوباره
              </AppText>
            ) : null}
          </View>
        ) : null}

        {!drawable && !failed ? (
          <View style={styles.summaryOnly}>
            <AppText variant="bodyMd" style={{ color: summaryColor }}>
              {formatSummaryValue(summary.value, summary.unit)}
            </AppText>
            <AppText variant="captionMd" color="secondary">
              {chart.summary?.label ?? "بدون داده کافی برای رسم نمودار"}
            </AppText>
          </View>
        ) : null}

        {drawable && !failed && width > 0 ? (
          <AnimatedView enter="fade" style={styles.plot}>
          <View
            accessible={true}
            accessibilityRole="image"
            accessibilityLabel={plotA11yLabel}
          >
            {renderer === "line" ? (
              <LineRenderer model={model} chart={chart} width={width} direction={direction} />
            ) : null}
            {renderer === "area" ? (
              <AreaRenderer model={model} chart={chart} width={width} direction={direction} />
            ) : null}
            {renderer === "bar" ? (
              <BarRenderer model={model} chart={chart} width={width} direction={direction} />
            ) : null}
            {renderer === "stackedBar" ? (
              <StackedBarRenderer model={model} chart={chart} width={width} direction={direction} />
            ) : null}
            {renderer === "distribution" ? (
              <DistributionRenderer model={model} chart={chart} width={width} direction={direction} />
            ) : null}
            {renderer === "gauge" ? (
              <GaugeRenderer model={model} chart={chart} width={width} direction={direction} />
            ) : null}
            {renderer === "summary" ? (
              <EmptyState
                title="برای این شاخص نموداری مناسب نیست"
                message={chart.summary?.label ?? "مقدار خلاصه در بالا نمایش داده شده است."}
                icon="ChartNoAxesCombined"
              />
            ) : null}
          </View>
          </AnimatedView>
        ) : null}

        {drawable && !failed && missingNote ? (
          <View style={styles.missingNote}>
            <AppIcon
              name="CircleDashed"
              size={12}
              color={theme.colors.text.tertiary}
            />
            <AppText variant="captionSm" color="tertiary">
              {missingNote}
            </AppText>
          </View>
        ) : null}

        {legend.length > 1 ? (
          <View style={styles.legend}>
            {legend.map((entry, index) => (
              <View key={entry.label} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendSwatch,
                    { backgroundColor: colors[entry.colorIndex % colors.length] },
                  ]}
                />
                <AppText variant="captionMd" color="secondary" numberOfLines={1}>
                  {entry.label}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <AppText variant="captionSm" color="tertiary">
          {windowLabel || progressRangeLabel(range as ProgressTimeRange)}
        </AppText>
        <View style={styles.footerRange}>
          <AppIcon name="CalendarDays" size={12} color={theme.colors.text.tertiary} />
          <AppText variant="captionSm" color="tertiary">
            {progressRangeLabel(range as ProgressTimeRange)}
          </AppText>
        </View>
      </View>

      <RangePickerSheet
        visible={openMenu && !readOnly}
        title={chart.title}
        range={range as ProgressTimeRange}
        customFrom={setting?.from}
        customTo={setting?.to}
        hideLabel="پنهان کردن این کارت"
        onHide={onRequestHide}
        onSelectRange={onRequestRangeChange}
        onClose={onMenuClosed}
      />
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      padding: 0,
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
      gap: 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
    },
    titleBox: { flex: 1, gap: theme.spacing.xxs },
    actions: { width: 116, alignItems: "flex-end", gap: theme.spacing.xxs },
    menuButton: { padding: theme.spacing.xxs, minHeight: 28, alignItems: "center", justifyContent: "center" },
    menuPressed: { opacity: theme.motion.pressed.opacity },
    body: { paddingHorizontal: theme.spacing.md, gap: theme.spacing.sm },
    plot: { minHeight: 120 },
    summaryOnly: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
    inlineError: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.status.error,
      backgroundColor: theme.colors.status.errorSoft,
    },
    missingNote: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    legend: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md },
    legendItem: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs },
    legendSwatch: { width: 10, height: 10, borderRadius: theme.radius.xs },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    footerRange: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs },
  });
}
