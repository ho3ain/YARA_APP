import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { IconButton } from "@/src/components/ui/IconButton";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { buildDayHeading, progressRangeLabel } from "../utils/progressFormat";
import { PersonSelectorBar } from "./PersonSelectorBar";

type RangeInfo = {
  range: string;
  from_day_key: string;
  to_day_key: string;
  days: number;
  timezone: string;
  month_key?: string;
};

type Props = {
  person: ProgressPerson | null;
  range?: RangeInfo;
  onOpenPersons: () => void;
  onExport: () => void;
  onViewOnline: () => void;
  /**
   * Leave the dashboard the way it was opened — from the Profile hub. Passed
   * only when there is somewhere to go back to, so the affordance never
   * promises a pop that the navigator cannot perform.
   */
  onBack?: () => void;
};

/**
 * Dashboard header: title, the window actually being shown, and the two flows
 * (export, share) as icon actions. The person chip floats under it because the
 * subject decides every number below — not a setting buried in a menu.
 */
export function ProgressScreenHeader({ person, range, onOpenPersons, onExport, onViewOnline, onBack }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const windowLabel = useMemo(() => {
    if (!range) return "";
    if (range.month_key) return progressRangeLabel("month");
    const from = buildDayHeading(range.from_day_key).date;
    const to = buildDayHeading(range.to_day_key).date;
    return `${from} تا ${to} · ${progressRangeLabel(range.range as never)}`;
  }, [range]);

  return (
    <View style={styles.container}>
      {/* RTL row: the way out first (right), the report actions last (left). */}
      <View style={styles.titleRow}>
        {onBack ? (
          <IconButton
            icon="X"
            variant="soft"
            onPress={onBack}
            accessibilityLabel="بازگشت به پروفایل"
            hitSlop={8}
          />
        ) : null}

        <View style={styles.titleBox}>
          <AppText variant="headingLg">پیشرفت سلامت</AppText>
          {windowLabel ? (
            <AppText variant="captionMd" color="secondary" numberOfLines={1}>
              {windowLabel}
            </AppText>
          ) : null}
        </View>

        <View style={styles.actions}>
          <IconButton
            icon="FileDown"
            variant="soft"
            onPress={onExport}
            accessibilityLabel="خروجی PDF"
            hitSlop={8}
          />
          <IconButton
            icon="Share2"
            variant="soft"
            onPress={onViewOnline}
            accessibilityLabel="مشاهده آنلاین"
            hitSlop={8}
          />
        </View>
      </View>

      <PersonSelectorBar
        person={person}
        loading={!person}
        onPress={onOpenPersons}
      />

      {range ? (
        <View style={styles.tzRow}>
          <AppIcon name="Globe" size={12} color={theme.colors.text.tertiary} />
          <AppText variant="captionSm" color="tertiary">
            {`منطقهٔ زمانی فرد: ${range.timezone}`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xs,
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.background.primary,
    },
    titleRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: theme.spacing.sm },
    titleBox: { flex: 1, gap: theme.spacing.xxs },
    actions: { flexDirection: "row", gap: theme.spacing.xs, marginTop: -2 },
    tzRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs, opacity: 0.9 },
  });
}
