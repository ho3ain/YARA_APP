import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { ProgressChart, ProgressEvent } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { formatPersianClock, toneToStatusKey } from "../../utils/progressFormat";
import { toneColor, toneSoftColor } from "../../utils/progressPalette";

type Props = {
  event: ProgressEvent;
  /** Reference band of this record's chart, when the backend published one. */
  reference?: ProgressChart["axis"] | null;
};

const KIND_ICON: Record<string, IconName> = {
  medication_dose: "Pill",
  activity_log: "Activity",
  symptom_log: "HeartPulse",
  mood_log: "Smile",
};

function iconFor(event: ProgressEvent): IconName {
  if (event.kind.startsWith("measurement_")) return "Ruler";
  return KIND_ICON[event.kind] ?? "CircleDot";
}

/**
 * One record inside a day group.
 *
 * The card stays thin on purpose: title, typed icon, the status badge and the
 * `fields` the backend decided are worth showing (dose + scheduled time for a
 * medication, component values for a measurement, duration/distance/steps for an
 * activity, symptom + severity and mood for a symptom log). Nothing is derived
 * client-side — "۲۵ دقیقه تأخیر" arrives pre-formatted, so the screen and the
 * emailed PDF can never disagree.
 */
export function ProgressEventCard({ event, reference }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const toneKey = toneToStatusKey(event.status?.tone);
  const chipColor = toneColor(theme, toneKey);
  const chipSoft = toneSoftColor(theme, toneKey);
  const icon = iconFor(event);

  return (
    <Card padding="none" style={styles.card}>
      <View style={[styles.accent, { backgroundColor: event.status ? chipColor : theme.colors.border.primary }]} />

      <View style={styles.body}>
        <View style={styles.headRow}>
          <View style={[styles.iconBox, { backgroundColor: chipSoft }]}>
            <AppIcon name={icon} size={theme.icons.sm} color={chipColor} />
          </View>

          <View style={styles.titleBox}>
            <AppText variant="bodyMd" numberOfLines={2}>
              {event.title}
            </AppText>
            <View style={styles.metaRow}>
              <AppIcon name="Clock" size={12} color={theme.colors.text.tertiary} />
              <AppText variant="captionMd" color="tertiary">
                {formatPersianClock(event.time)}
              </AppText>
            </View>
          </View>

          {event.status ? (
            <View
              style={[styles.chip, { backgroundColor: chipSoft, borderColor: chipColor }]}
              accessibilityLabel={`وضعیت: ${event.status.label}`}
            >
              <AppText variant="captionMd" style={{ color: chipColor }}>
                {event.status.label}
              </AppText>
            </View>
          ) : null}
        </View>

        {event.fields.length ? (
          <View style={styles.fields}>
            {event.fields.map((field) => (
              <View key={field.key} style={styles.field}>
                <AppText variant="captionMd" color="tertiary">
                  {field.label}
                </AppText>
                <AppText
                  variant="labelMd"
                  style={
                    field.tone && field.tone !== "neutral"
                      ? { color: toneColor(theme, toneToStatusKey(field.tone)) }
                      : undefined
                  }
                >
                  {field.value}
                </AppText>
              </View>
            ))}
          </View>
        ) : (
          <AppText variant="captionMd" color="tertiary">
            بدون جزئیات ثبت‌شده
          </AppText>
        )}

        {event.note ? (
          <View style={styles.note}>
            <AppText variant="captionMd" color="secondary">
              {event.note}
            </AppText>
          </View>
        ) : null}

        {reference?.reference ? (
          <AppText variant="captionSm" color="tertiary">
            {`محدودهٔ مرجع: ${reference.reference.label}`}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      flexDirection: "row",
      overflow: "hidden",
      padding: 0,
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
    },
    accent: { width: 3, alignSelf: "stretch" },
    body: {
      flex: 1,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    headRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconBox: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    titleBox: { flex: 1, gap: 1 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs },
    chip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
    },
    fields: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    field: {
      minWidth: 72,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
      gap: 1,
    },
    note: {
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
  });
}
