import React, { useMemo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";
import { PROGRESS_TAB_LABELS_FA } from "./progressTabLabels";
import type { ProgressTab } from "@/src/lib/api/endpoints/progress";
import type { MonthOption } from "../utils/progressFormat";

type Props = {
  visible: boolean;
  months: MonthOption[];
  selected?: string | null;
  onSelect: (monthKey: string) => void;
  onClose: () => void;
};

/**
 * Month picker for the PDF export.
 *
 * The options are the backend's `available_months` and nothing else: a month
 * without data is either absent or rendered unselectable, because an empty
 * report is worse than a disabled row (the server answers 400
 * `PROGRESS_MONTH_EMPTY` for exactly that case).
 */
export function MonthPickerSheet({ visible, months, selected, onSelect, onClose }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button">
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <AppText variant="headingSm">انتخاب ماه</AppText>
          <AppText variant="captionMd" color="secondary">
            فقط ماه‌هایی قابل انتخاب‌اند که دادهٔ ثبت‌شده دارند.
          </AppText>

          {months.length === 0 ? (
            <EmptyState
              title="ماهی با داده یافت نشد"
              message="برای این فرد هنوز ماه کاملی با سابقهٔ ثبت‌شده وجود ندارد."
              icon="CalendarX"
            />
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {months.map((month) => (
                <Pressable
                  key={month.month_key}
                  disabled={!month.selectable}
                  onPress={() => {
                    onSelect(month.month_key);
                    onClose();
                  }}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: month.month_key === selected, disabled: !month.selectable }}
                  accessibilityLabel={`${month.label}، ${toPersianDigits(month.event_count)} رویداد${
                    month.selectable ? "" : `، ${month.disabledReason ?? "غیرقابل انتخاب"}`
                  }`}
                  style={({ pressed }) => [
                    styles.row,
                    { borderColor: theme.colors.border.secondary },
                    month.month_key === selected && styles.rowSelected,
                    !month.selectable && styles.rowDisabled,
                    pressed && month.selectable && styles.rowPressed,
                  ]}
                >
                  <View style={styles.rowText}>
                    <AppText variant="bodyMd">{month.label}</AppText>
                    <View style={styles.counts}>
                      <AppText variant="captionSm" color="tertiary">
                        {`${toPersianDigits(month.event_count)} رویداد`}
                      </AppText>
                      {month.byTabLine ? (
                        <AppText variant="captionSm" color="tertiary">
                          {month.byTabLine}
                        </AppText>
                      ) : null}
                    </View>
                    {!month.selectable ? (
                      <AppText variant="captionSm" color="warning">
                        {month.disabledReason ?? "غیرقابل انتخاب"}
                      </AppText>
                    ) : null}
                  </View>
                  <AppIcon
                    name={month.selectable ? "FileDown" : "Lock"}
                    size={theme.icons.sm}
                    color={
                      month.month_key === selected
                        ? theme.colors.action.primary
                        : theme.colors.text.tertiary
                    }
                  />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </Pressable>
    </Modal>
  );
}

export function monthByTabLine(byTab: Record<string, number>): string {
  return Object.entries(byTab)
    .map(([tab, count]) => `${PROGRESS_TAB_LABELS_FA[tab as ProgressTab] ?? tab}: ${toPersianDigits(count)}`)
    .join(" · ");
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
    sheet: {
      maxHeight: "82%",
      backgroundColor: theme.colors.background.surface,
      borderTopStartRadius: theme.radius["2xl"],
      borderTopEndRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.sm,
    },
    list: { marginTop: theme.spacing.xs },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      minHeight: 64,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      marginBottom: theme.spacing.sm,
      backgroundColor: theme.colors.background.primary,
    },
    rowSelected: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.action.primarySoft },
    rowDisabled: { opacity: 0.45 },
    rowPressed: { opacity: theme.motion.pressed.opacity },
    rowText: { flex: 1, gap: 2 },
    counts: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
  });
}
