import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { ProgressChart, ProgressEvent } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";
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

function valueWithPersianDigits(value: string): string {
  return toPersianDigits(value);
}

/**
 * One recorded item inside a day group.
 *
 * Always shows the five facts the user asked for: icon, item name, recorded
 * clock time («ساعت ثبت»), outcome badge («مصرف شد» / «مصرف نشد» / «انجام شد»),
 * the recorded amount («2 قرص» / «5 دقیقه» / «120 / 80 mmHg»), plus the note
 * when the patient wrote one for that dose/record. Nothing is fabricated
 * client-side: every string comes from the backend read model.
 */
export function ProgressEventCard({ event, reference }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const toneKey = toneToStatusKey(event.status?.tone);
  const chipColor = toneColor(theme, toneKey);
  const chipSoft = toneSoftColor(theme, toneKey);
  const icon = iconFor(event);
  const recordedClock = formatPersianClock(event.recorded_time || event.time);
  const primaryValue = event.primary_value?.trim() || event.fields[0]?.value || null;
  const otherFields = event.fields.filter(
    (field) => field.value !== primaryValue,
  );

  return (
    <Card padding="none" style={styles.card} testID={`progress-event-${event.id}`}>
      <View
        style={[
          styles.accent,
          { backgroundColor: event.status ? chipColor : theme.colors.border.primary },
        ]}
      />

      <View style={styles.body}>
        <View style={styles.headRow}>
          <View style={[styles.iconBox, { backgroundColor: chipSoft }]}>
            <AppIcon name={icon} size={theme.icons.sm} color={chipColor} />
          </View>

          <View style={styles.titleBox}>
            <AppText variant="bodyMd" weight="bold" numberOfLines={2}>
              {event.title}
            </AppText>
            <View style={styles.metaRow}>
              <AppIcon name="Clock" size={12} color={theme.colors.text.tertiary} />
              <AppText variant="captionMd" color="tertiary">
                {`ساعت ثبت: ${recordedClock}`}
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

        <View style={styles.detailsRow}>
          {primaryValue ? (
            <View style={styles.valuePill} accessibilityLabel={`مقدار: ${valueWithPersianDigits(primaryValue)}`}>
              <AppText variant="labelMd" style={{ color: chipColor }}>
                {valueWithPersianDigits(primaryValue)}
              </AppText>
            </View>
          ) : null}

          {otherFields.map((field) => (
            <View key={field.key} style={styles.field}>
              <AppText variant="captionSm" color="tertiary">
                {field.label}
              </AppText>
              <AppText
                variant="captionMd"
                style={
                  field.tone && field.tone !== "neutral"
                    ? { color: toneColor(theme, toneToStatusKey(field.tone)) }
                    : undefined
                }
              >
                {valueWithPersianDigits(field.value)}
              </AppText>
            </View>
          ))}
        </View>

        {event.note ? (
          <View style={styles.note}>
            <AppText variant="captionMd" color="secondary">
              {`یادداشت: ${event.note}`}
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
    titleBox: { flex: 1, gap: 2 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs },
    chip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
    },
    detailsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    valuePill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
    field: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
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
