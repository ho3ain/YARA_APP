import React, { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { CalendarPickerModal } from "@/src/features/reminder/components/calendar/CalendarPickerModal";
import {
  CHART_CARD_RANGES,
  type ProgressTimeRange,
} from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { calendarDateToIsoDate, isoDateToCalendarDate } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { PROGRESS_RANGE_LABELS } from "../utils/progressFormat";

type Props = {
  visible: boolean;
  title: string;
  /** Currently stored range of the card (highlighted). */
  range: ProgressTimeRange | string;
  customFrom?: string | null;
  customTo?: string | null;
  /** "Hide this card" action, from the chart card's three-dot menu. */
  hideLabel?: string;
  onHide?: () => void;
  onSelectRange: (range: ProgressTimeRange, window?: { from: string; to: string }) => void;
  onClose: () => void;
};

/**
 * Per-card menu: hide/show + time range.
 *
 * One component serves both the chart card (three-dot menu) and the customize
 * list, so the two entry points cannot drift apart. Ranges are exactly the
 * backend's `CHART_CARD_RANGES`; "custom" asks for a start and an end date and
 * sends them as gregorian day keys (`YYYY-MM-DD`) — the format the section patch
 * DTO validates.
 */
export function RangePickerSheet({
  visible,
  title,
  range,
  customFrom,
  customTo,
  hideLabel,
  onHide,
  onSelectRange,
  onClose,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const [picking, setPicking] = useState<null | "from" | "to">(null);
  const [draftFrom, setDraftFrom] = useState<string | null>(customFrom ?? null);
  const [draftTo, setDraftTo] = useState<string | null>(customTo ?? null);

  const finishCustom = (from: string, to: string) => {
    const [start, end] = from <= to ? [from, to] : [to, from];
    onSelectRange("custom", { from: start, to: end });
    setPicking(null);
    onClose();
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button">
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <AppText variant="labelLg" numberOfLines={1}>
              {title}
            </AppText>

            {onHide && hideLabel ? (
              <Pressable
                onPress={() => {
                  onHide();
                  onClose();
                }}
                accessibilityRole="menuitem"
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <AppIcon name="EyeOff" size={theme.icons.md} color={theme.colors.text.primary} />
                <AppText variant="bodyMd" style={styles.rowLabel}>
                  {hideLabel}
                </AppText>
              </Pressable>
            ) : null}

            <View style={styles.sectionLabel}>
              <AppText variant="captionMd" color="tertiary">
                بازهٔ زمانی این کارت
              </AppText>
            </View>

            {CHART_CARD_RANGES.map((value) => {
              const selected = value === range;
              const icon: IconName = value === "custom" ? "SlidersHorizontal" : "CalendarDays";
              return (
                <Pressable
                  key={value}
                  onPress={() => {
                    if (value === "custom") {
                      setPicking("from");
                      return;
                    }
                    onSelectRange(value);
                    onClose();
                  }}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.row,
                    selected && styles.rowSelected,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <AppIcon
                    name={icon}
                    size={theme.icons.md}
                    color={selected ? theme.colors.action.primary : theme.colors.text.secondary}
                  />
                  <AppText variant="bodyMd" style={styles.rowLabel}>
                    {PROGRESS_RANGE_LABELS[value]}
                  </AppText>
                  {selected ? (
                    <AppIcon name="Check" size={theme.icons.sm} color={theme.colors.action.primary} />
                  ) : null}
                </Pressable>
              );
            })}

            {range === "custom" && customFrom && customTo ? (
              <AppText variant="captionSm" color="tertiary" align="center">
                {`بازهٔ فعلی: ${toPersianDigits(customFrom)} تا ${toPersianDigits(customTo)}`}
              </AppText>
            ) : null}
          </View>
        </Pressable>
      </Modal>

      <CalendarPickerModal
        visible={picking !== null}
        value={isoDateToCalendarDate(
          (picking === "to" ? draftTo : draftFrom) ?? new Date().toISOString().slice(0, 10),
        )}
        onCancel={() => setPicking(null)}
        onConfirm={(date) => {
          const iso = calendarDateToIsoDate(date);
          if (picking === "from") {
            setDraftFrom(iso);
            setPicking("to");
            return;
          }
          if (draftFrom) finishCustom(draftFrom, iso);
          else setPicking(null);
        }}
      />
    </>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
    sheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopStartRadius: theme.radius["2xl"],
      borderTopEndRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.xs,
    },
    sectionLabel: { marginTop: theme.spacing.sm, paddingHorizontal: theme.spacing.xs },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      minHeight: 48,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
    },
    rowLabel: { flex: 1 },
    rowSelected: { backgroundColor: theme.colors.action.primarySoft },
    rowPressed: { opacity: theme.motion.pressed.opacity },
  });
}
