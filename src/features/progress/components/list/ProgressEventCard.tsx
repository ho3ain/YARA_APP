import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import {
  medicationAppearanceColor,
  medicationAppearanceFill,
  medicationAppearanceFallbackInk,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import type { ProgressEvent } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";
import {
  formatPersianClock,
  formatPersianDoseFa,
  toneToStatusKey,
} from "../../utils/progressFormat";
import { toneColor } from "../../utils/progressPalette";

type Props = {
  event: ProgressEvent;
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

function statusIconFor(code: string | undefined): IconName {
  if (!code) return "Check";
  const normalized = code.toLowerCase();
  if (normalized === "taken" || normalized === "late" || normalized === "done") {
    return "Check";
  }
  return "X";
}

/**
 * One compact RTL row inside a day group.
 *
 * Right side (RTL start): category/medication icon, then the item texts
 * (name, Persian dose / injection amount). Left side: the consumed /
 * not-consumed status check/cross icon and the recorded clock time (no
 * «ساعت ثبت» label or clock icon). Scheduled times are never shown;
 * notes appear underneath only when written.
 */
export function ProgressEventCard({ event }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const toneKey = toneToStatusKey(event.status?.tone);
  const chipColor = toneColor(theme, toneKey);
  const isMedication = event.kind === "medication_dose";
  const recordedClock = formatPersianClock(event.recorded_time || event.time);
  const doseValue = formatPersianDoseFa(
    event.primary_value?.trim() || event.fields[0]?.value || null,
    event.dosage_form,
  );

  // Medication appearance follows the icon and color the user selected when
  // adding the drug, never the generic status tone.
  const appearanceBg = event.appearance_color
    ? medicationAppearanceColor(theme, event.appearance_color)
    : toneKey === "neutral"
      ? theme.colors.background.secondary
      : undefined;
  const appearanceInk = event.appearance_color
    ? medicationAppearanceInk(theme, event.appearance_color)
    : chipColor;
  const appearanceFill = event.appearance_color
    ? medicationAppearanceFill(theme, event.appearance_color)
    : undefined;
  const appearanceFallbackInk = event.appearance_color
    ? medicationAppearanceFallbackInk(theme, event.appearance_color)
    : appearanceInk;

  return (
    <Card padding="none" style={styles.card} testID={`progress-event-${event.id}`}>
      <View style={styles.row}>
        {/* Right side (RTL start): user-selected medication glyph or category icon */}
        <View
          style={[
            styles.iconBox,
            { backgroundColor: appearanceBg ?? theme.colors.background.secondary },
          ]}
        >
          {isMedication ? (
            <MedicationAppearanceGlyph
              icon={event.appearance_icon ?? null}
              dosageForm={event.dosage_form ?? null}
              size={20}
              color={appearanceInk}
              fill={appearanceFill}
              fallbackColor={appearanceFallbackInk}
            />
          ) : (
            <AppIcon name={iconFor(event)} size={theme.icons.sm} color={chipColor} />
          )}
        </View>

        {/* Right side (RTL start): item texts — icon above, name + dose here. */}
        <View style={styles.main}>
          <AppText variant="bodyMd" weight="bold" numberOfLines={1} style={styles.title}>
            {event.title}
          </AppText>
          {doseValue ? (
            <View style={styles.metaRow}>
              <AppText variant="captionMd" weight="semibold" align="right" style={styles.doseText}>
                {doseValue}
              </AppText>
            </View>
          ) : null}
        </View>

        {/* Left side: consumed/not-consumed status icon + recorded time. */}
        {event.status || recordedClock ? (
          <View
            style={styles.leftGroup}
            testID={`progress-event-side-${event.id}`}
          >
            {event.status ? (
              <View
                style={[styles.statusIcon, { backgroundColor: chipColor }]}
                testID={`progress-event-status-${event.id}`}
                accessibilityLabel={`وضعیت: ${event.status.label}`}
                accessibilityRole="image"
              >
                <AppIcon name={statusIconFor(event.status.code)} size={14} color="#FFFFFF" />
              </View>
            ) : null}
            {recordedClock ? (
              <AppText
                variant="captionMd"
                color="secondary"
                testID={`progress-event-time-${event.id}`}
              >
                {formatPersianDigitsClock(recordedClock)}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>

      {event.note ? (
        <View style={styles.note}>
          <AppText variant="captionMd" color="secondary" align="right">
            {`یادداشت: ${event.note}`}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

function formatPersianDigitsClock(clock: string): string {
  return toPersianDigits(clock);
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
      direction: "rtl",
    },
    row: {
      flexDirection: "row-reverse",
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
    main: { flex: 1, gap: 2 },
    title: { textAlign: "right" },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    doseText: { color: theme.colors.text.primary },
    leftGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    statusIcon: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    note: {
      direction: "rtl",
      marginTop: theme.spacing.xs,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
  });
}
