import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type {
  ChartDirection,
  ChartViewModel,
} from "../../utils/progressChartModel";
import type { ProgressChart } from "@/src/lib/api/endpoints/progress";
import { formatSummaryValue } from "../../utils/progressFormat";
import {
  dataVizColor,
  seriesColors,
  seriesDashPattern,
  toneColor,
  toneSoftColor,
} from "../../utils/progressPalette";
import { toPersianDigits } from "@/src/utils/digits";

type RendererProps = {
  model: ChartViewModel;
  chart: ProgressChart;
  width: number;
  height?: number;
  direction: ChartDirection;
};

const PLOT = { top: 12, bottom: 22, start: 30, end: 10 };
const MIN_STROKE_HEIGHT = 2;

type Geometry = ReturnType<typeof geometry>;

function geometry(width: number, height: number) {
  const innerStart = PLOT.start;
  const innerEnd = Math.max(innerStart + 20, width - PLOT.end);
  const innerTop = PLOT.top;
  const innerBottom = Math.max(innerTop + 10, height - PLOT.bottom);
  return {
    innerStart,
    innerEnd,
    innerTop,
    innerBottom,
    plotWidth: innerEnd - innerStart,
    plotHeight: innerBottom - innerTop,
  };
}

function useScales(model: ChartViewModel, width: number, height: number) {
  return useMemo(() => {
    const geo = geometry(width, height);
    const span = model.drawMax - model.drawMin || 1;
    const count = Math.max(1, model.categories.length);
    const band = geo.plotWidth / count;
    return {
      geo,
      band,
      yFor: (value: number) => geo.innerBottom - ((value - model.drawMin) / span) * geo.plotHeight,
      xFor: (index: number) => geo.innerStart + band * (index + 0.5),
    };
  }, [model.drawMax, model.drawMin, model.categories.length, width, height]);
}

function formatAxisTick(value: number): string {
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return toPersianDigits(String(rounded));
}

function GridLines({
  geo,
  yFor,
  model,
  theme,
}: {
  geo: Geometry;
  yFor: (value: number) => number;
  model: ChartViewModel;
  theme: AppTheme;
}) {
  const lines = [model.drawMax, (model.drawMin + model.drawMax) / 2, model.drawMin];
  return (
    <G>
      {lines.map((value, index) => {
        const y = yFor(value);
        return (
          <G key={`grid-${index}`}>
            <Line
              x1={geo.innerStart}
              x2={geo.innerEnd}
              y1={y}
              y2={y}
              stroke={theme.colors.border.secondary}
              strokeWidth={1}
              strokeDasharray={index === 2 ? undefined : "3 4"}
            />
            <SvgText
              x={geo.innerStart - 5}
              y={y + 3}
              fontSize={9}
              fill={theme.colors.text.tertiary}
              textAnchor="end"
            >
              {formatAxisTick(value)}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
}

/**
 * X labels are taken straight from the model's tick list, which is already
 * mirrored for RTL — mirroring again here would put the newest day back on the
 * right edge.
 */
function XAxis({ model, geo, xFor }: { model: ChartViewModel; geo: Geometry; xFor: (i: number) => number }) {
  const theme = useAppTheme();
  if (!model.axisTicks.length) return null;
  return (
    <G>
      {model.axisTicks.map((tick) => (
        <SvgText
          key={`x-${tick.index}`}
          x={xFor(tick.index)}
          y={geo.innerBottom + 13}
          fontSize={9}
          fill={theme.colors.text.tertiary}
          textAnchor="middle"
        >
          {tick.label}
        </SvgText>
      ))}
    </G>
  );
}

/** Normal band, drawn from the backend's axis reference (never invented). */
function ReferenceBand({
  model,
  geo,
  yFor,
  theme,
}: {
  model: ChartViewModel;
  geo: Geometry;
  yFor: (value: number) => number;
  theme: AppTheme;
}) {
  if (!model.reference) return null;
  const top = yFor(Math.min(model.drawMax, model.reference.max));
  const bottom = yFor(Math.max(model.drawMin, model.reference.min));
  const height = Math.max(1, bottom - top);
  const color = dataVizColor(theme, "success");
  return (
    <G>
      <Rect
        x={geo.innerStart}
        y={top}
        width={geo.plotWidth}
        height={height}
        fill={color}
        opacity={0.1}
      />
      <SvgText x={geo.innerEnd - 2} y={top + 9} fontSize={8} fill={color} textAnchor="end">
        {model.reference.label}
      </SvgText>
    </G>
  );
}

function buildPath(values: Array<number | null>, xFor: (i: number) => number, yFor: (v: number) => number) {
  const segments: string[] = [];
  let penDown = false;
  values.forEach((value, index) => {
    if (typeof value !== "number") {
      penDown = false;
      return;
    }
    segments.push(`${penDown ? "L" : "M"}${xFor(index).toFixed(1)},${yFor(value).toFixed(1)}`);
    penDown = true;
  });
  return segments.join(" ");
}

/** Persian value text for the touch readout (same rounding as the axis). */
function readoutValue(value: number): string {
  return toPersianDigits(String(Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10));
}

/** Multiple series (e.g. systolic + diastolic) as lines. */
export function LineRenderer({ model, width, height = 150 }: RendererProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const { geo, yFor, xFor } = useScales(model, width, height);
  const colors = seriesColors(theme, model.series.length);
  const showDots = model.categories.length <= 45;
  // §42/A — the touch readout: one tap pins the nearest day; a second tap on
  // the same column releases it. The series stay named in TEXT in the readout,
  // so the values never depend on telling colors apart.
  const [selected, setSelected] = useState<number | null>(null);

  const selectFromPress = (locationX: number) => {
    const bandCount = Math.max(1, model.categories.length);
    const index = Math.floor((locationX - geo.innerStart) / (geo.plotWidth / bandCount));
    const clamped = Math.min(bandCount - 1, Math.max(0, index));
    setSelected((current) => (current === clamped ? null : clamped));
  };

  const selectedX = selected != null ? xFor(selected) : null;

  return (
    <View>
      {selected != null ? (
        <View
          style={styles.readout}
          accessibilityLiveRegion="polite"
          accessibilityLabel={`مقادیر در ${model.categories[selected]}: ${model.series
            .map((series) => {
              const value = series.values[selected];
              return `${series.label} ${typeof value === "number" ? readoutValue(value) : "بدون داده"}`;
            })
            .join("، ")}`}
        >
          {model.series.map((series) => {
            const value = series.values[selected];
            const stroke = colors[model.series.indexOf(series) % colors.length];
            return (
              <View key={series.id} style={styles.readoutItem}>
                <View style={[styles.readoutDot, { backgroundColor: stroke }]} />
                <AppText variant="captionSm" color="secondary">
                  {series.label}{" "}
                  <AppText variant="captionSm" weight="semibold">
                    {typeof value === "number" ? readoutValue(value) : "—"}
                  </AppText>
                  {model.unit ? ` ${model.unit}` : ""}
                </AppText>
              </View>
            );
          })}
          <AppText variant="captionSm" color="tertiary">
            {model.categories[selected]}
          </AppText>
        </View>
      ) : null}
      <Pressable
        accessibilityLabel="نمودار؛ برای دیدن مقادیر هر روز، روی آن بزنید"
        accessibilityRole="imagebutton"
        onPress={(event) => selectFromPress(event.nativeEvent.locationX)}
        style={{ width, height }}
      >
        <Svg width={width} height={height}>
          <GridLines geo={geo} yFor={yFor} model={model} theme={theme} />
          <ReferenceBand model={model} geo={geo} yFor={yFor} theme={theme} />
          {selectedX != null ? (
            <Line
              x1={selectedX}
              y1={geo.innerTop}
              x2={selectedX}
              y2={geo.innerBottom}
              stroke={theme.colors.border.strong}
              strokeWidth={1}
              strokeDasharray="2 3"
            />
          ) : null}
          {model.series.map((series, seriesIndex) => {
            const stroke = colors[seriesIndex % colors.length];
            const dash = seriesDashPattern(seriesIndex);
            const dots = series.values
              .map((value, index) => ({ value, index }))
              .filter((entry): entry is { value: number; index: number } => typeof entry.value === "number");
            const pinned = selected != null && typeof series.values[selected] === "number"
              ? { cx: xFor(selected), cy: yFor(series.values[selected] as number) }
              : null;
            return (
              <G key={series.id}>
                <Path
                  d={buildPath(series.values, xFor, yFor)}
                  stroke={stroke}
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={dash}
                />
                {showDots
                  ? dots.map((dot) => (
                      <Circle
                        key={`${series.id}-${dot.index}`}
                        cx={xFor(dot.index)}
                        cy={yFor(dot.value)}
                        r={model.categories.length > 20 ? 2 : 3}
                        fill={stroke}
                        stroke={theme.colors.background.surface}
                        strokeWidth={1.5}
                      />
                    ))
                  : null}
                {pinned ? (
                  <Circle
                    cx={pinned.cx}
                    cy={pinned.cy}
                    r={4.5}
                    fill={stroke}
                    stroke={theme.colors.background.surface}
                    strokeWidth={2}
                  />
                ) : null}
              </G>
            );
          })}
          <XAxis model={model} geo={geo} xFor={xFor} />
        </Svg>
      </Pressable>
    </View>
  );
}

/** Single-series trend with a filled area (weight, glucose, …). */
export function AreaRenderer({ model, width, height = 150 }: RendererProps) {
  const theme = useAppTheme();
  const { geo, yFor, xFor } = useScales(model, width, height);
  const series = model.series[0];
  const stroke = series?.colorIndex === undefined ? dataVizColor(theme, "primary") : dataVizColor(theme, "primary");
  const gradientId = `progress-area-${model.unit ? model.unit.replace(/\W/g, "") : "x"}`;

  if (!series) return null;

  const points = series.values
    .map((value, index) => ({ value, index }))
    .filter((entry): entry is { value: number; index: number } => typeof entry.value === "number");
  if (!points.length) return null;

  const line = buildPath(series.values, xFor, yFor);
  const firstX = xFor(points[0].index).toFixed(1);
  const lastX = xFor(points[points.length - 1].index).toFixed(1);
  const bottom = geo.innerBottom.toFixed(1);
  const area = `${line} L${lastX},${bottom} L${firstX},${bottom} Z`;

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={stroke} stopOpacity={0.28} />
          <Stop offset="1" stopColor={stroke} stopOpacity={0.02} />
        </LinearGradient>
      </Defs>
      <GridLines geo={geo} yFor={yFor} model={model} theme={theme} />
      <ReferenceBand model={model} geo={geo} yFor={yFor} theme={theme} />
      <Path d={area} fill={`url(#${gradientId})`} />
      <Path d={line} stroke={stroke} strokeWidth={2} fill="none" strokeLinecap="round" />
      {points.length <= 31
        ? points.map((point) => (
            <Circle
              key={`dot-${point.index}`}
              cx={xFor(point.index)}
              cy={yFor(point.value)}
              r={2.5}
              fill={stroke}
              stroke={theme.colors.background.surface}
              strokeWidth={1.5}
            />
          ))
        : null}
      <XAxis model={model} geo={geo} xFor={xFor} />
    </Svg>
  );
}

/** Counts per day, one bar per series (e.g. taken vs missed doses). */
export function BarRenderer({ model, width, height = 150 }: RendererProps) {
  const theme = useAppTheme();
  const { geo, band, yFor, xFor } = useScales(model, width, height);
  const colors = seriesColors(theme, model.series.length);
  const groupWidth = Math.min(band * 0.72, 26 * model.series.length);
  const barWidth = Math.max(3, groupWidth / Math.max(1, model.series.length) - 2);
  const baseline = yFor(Math.max(model.drawMin, 0));

  return (
    <Svg width={width} height={height}>
      <GridLines geo={geo} yFor={yFor} model={model} theme={theme} />
      {model.categories.map((_, index) => {
        const center = xFor(index);
        const startX = center - groupWidth / 2;
        return (
          <G key={`bar-${index}`}>
            {model.series.map((series, seriesIndex) => {
              const value = series.values[index];
              if (typeof value !== "number") return null;
              const y = yFor(value);
              return (
                <Rect
                  key={`${series.id}-${index}`}
                  x={startX + seriesIndex * (barWidth + 2)}
                  y={Math.min(y, baseline)}
                  width={barWidth}
                  height={Math.max(MIN_STROKE_HEIGHT, Math.abs(baseline - y))}
                  rx={3}
                  fill={colors[seriesIndex % colors.length]}
                />
              );
            })}
          </G>
        );
      })}
      <XAxis model={model} geo={geo} xFor={xFor} />
    </Svg>
  );
}

/** Status breakdown per day (taken / late / missed stacked). */
export function StackedBarRenderer({ model, width, height = 150 }: RendererProps) {
  const theme = useAppTheme();
  const { geo, band, yFor, xFor } = useScales(model, width, height);
  const colors = seriesColors(theme, model.series.length);
  const barWidth = Math.min(band * 0.7, 22);

  return (
    <Svg width={width} height={height}>
      <GridLines geo={geo} yFor={yFor} model={model} theme={theme} />
      {model.categories.map((_, index) => {
        const center = xFor(index);
        // Stack from the baseline upward; each segment's height is the share of
        // the day's total, so the column always reads as one day.
        const dayTotal = model.series.reduce((sum, s) => sum + (s.values[index] ?? 0), 0);
        let cursor = geo.innerBottom;
        return (
          <G key={`stack-${index}`}>
            {dayTotal > 0 ? (
              <Rect
                x={center - barWidth / 2}
                y={yFor(dayTotal)}
                width={barWidth}
                height={Math.max(1, geo.innerBottom - yFor(dayTotal))}
                fill={theme.colors.background.secondary}
                rx={2}
              />
            ) : null}
            {model.series.map((series, seriesIndex) => {
              const value = series.values[index] ?? 0;
              if (value <= 0) return null;
              const segHeight = Math.max(1.5, (value / (dayTotal || 1)) * Math.max(1, geo.innerBottom - yFor(dayTotal)));
              cursor -= segHeight;
              return (
                <Rect
                  key={`${series.id}-${index}`}
                  x={center - barWidth / 2}
                  y={cursor}
                  width={barWidth}
                  height={segHeight}
                  fill={colors[seriesIndex % colors.length]}
                  rx={2}
                />
              );
            })}
          </G>
        );
      })}
      <XAxis model={model} geo={geo} xFor={xFor} />
    </Svg>
  );
}

/** Categorical data (activity types, symptom frequency) as a ranked list. */
export function DistributionRenderer({ model, chart }: RendererProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const colors = seriesColors(theme, model.values.length);
  const max = Math.max(1, ...model.values.map((item) => item.value));

  return (
    <View style={styles.distribution}>
      {model.values.map((item, index) => (
        <View
          key={item.key}
          style={styles.distributionRow}
          accessibilityLabel={`${item.label}: ${formatSummaryValue(item.value, chart.summary?.unit)}`}
        >
          <AppText variant="bodySm" numberOfLines={1} style={styles.distributionLabel}>
            {item.label}
          </AppText>
          <View style={[styles.distributionTrack, { backgroundColor: theme.colors.background.secondary }]}>
            <View
              style={[
                styles.distributionFill,
                {
                  width: `${Math.max(4, Math.round((item.value / max) * 100))}%`,
                  backgroundColor: item.tone && item.tone !== "neutral"
                    ? toneColor(theme, item.tone === "positive" ? "success" : item.tone === "danger" ? "error" : item.tone)
                    : colors[index % colors.length],
                },
              ]}
            />
          </View>
          <AppText variant="labelMd" style={styles.distributionValue}>
            {formatSummaryValue(item.value, chart.summary?.unit)}
          </AppText>
          <AppText variant="captionSm" color="tertiary" style={styles.distributionPercent}>
            {`${toPersianDigits(item.percent)}٪`}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** Percentage card (adherence): a gauge plus the exact value. */
export function GaugeRenderer({ model, width, chart }: RendererProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const percent = model.percent ?? 0;
  const size = Math.max(120, Math.min(width, 168));
  const radius = size / 2 - 12;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.max(0, Math.min(100, percent)) / 100) * circumference;
  const tone = chart.summary?.tone;
  const color =
    tone && tone !== "neutral"
      ? toneColor(theme, tone === "positive" ? "success" : tone === "danger" ? "error" : tone)
      : dataVizColor(theme, "primary");

  return (
    <View style={[styles.gaugeWrapper, { borderColor: "transparent" }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={toneSoftColor(theme, "neutral")}
          strokeWidth={11}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={11}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${dash.toFixed(1)} ${circumference.toFixed(1)}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.gaugeCenter}>
        <AppText variant="headingLg" style={{ color }}>
          {`${toPersianDigits(Math.round(percent))}٪`}
        </AppText>
        <AppText variant="captionSm" color="tertiary">
          {chart.summary?.label ?? ""}
        </AppText>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    distribution: { gap: 10, paddingVertical: theme.spacing.xs },
    distributionRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    distributionLabel: { minWidth: 72, maxWidth: 128 },
    distributionTrack: { flex: 1, height: 10, borderRadius: theme.radius.pill, overflow: "hidden" },
    distributionFill: { height: 10, borderRadius: theme.radius.pill },
    distributionValue: { minWidth: 52, textAlign: "center" },
    distributionPercent: { minWidth: 34 },
    gaugeWrapper: { alignItems: "center", justifyContent: "center", paddingVertical: theme.spacing.xs },
    gaugeCenter: { position: "absolute", alignItems: "center", justifyContent: "center" },
    // §42/A — the touch readout row: named values in text, above the plot.
    readout: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
    },
    readoutItem: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing[4] },
    readoutDot: { width: 8, height: 8, borderRadius: theme.radius.pill },
  });
