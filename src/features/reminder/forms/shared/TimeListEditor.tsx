import { Button } from "@/src/components/ui/Button";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { toPersianDigits } from "@/src/utils/digits";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { TimePickerField } from "../ui/fields/TimePickerField";
import { addTime, removeTime } from "../utils/timeList.helpers";
import { nextDefaultTime } from "../utils/timeAdapter";

type Props = {
  times: string[];
  /** The editor owns editing, adding and removing; the parent just stores it. */
  onChange: (times: string[]) => void;
  maxTimes?: number;
  label?: string;
  itemLabel?: string;
};

/**
 * Editable list of daily times.
 *
 * Rows are tappable (each opens the shared time dialog and writes back in place)
 * and removable — previously `onRemove` was accepted and never rendered, and
 * `onEdit` was wired to a no-op, so a wrong time could only be fixed by
 * deleting the whole schedule.
 */
export function TimeListEditor({ times, onChange, maxTimes = 6, label = "ساعت‌های مصرف", itemLabel = "ساعت مصرف" }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const add = () => {
    const candidate = nextDefaultTime(times);
    const next = addTime(times, candidate);
    // `addTime` de-duplicates, so a colliding default must still create a row.
    onChange(next.length === times.length ? [...times, candidate] : next);
  };

  return (
    <View style={styles.container}>
      <AppText variant="labelMd">{label}</AppText>

      {times.length === 0 ? (
        <View style={styles.empty}>
          <AppText variant="bodySm" color="tertiary" align="center">
            هنوز ساعتی انتخاب نشده است. حداقل یک ساعت لازم است.
          </AppText>
        </View>
      ) : (
        times.map((time, index) => (
          <View key={`${index}-${time}`} style={styles.row}>
            <View style={styles.rowField}>
              <TimePickerField
                value={time}
                label={times.length > 1 ? `${itemLabel} ${toPersianDigits(index + 1)}` : undefined}
                onChange={(next) => {
                  const updated = [...times];
                  updated[index] = next;
                  onChange(updated);
                }}
              />
            </View>

            <Button
              title="حذف"
              variant="ghost"
              size="sm"
              onPress={() => onChange(removeTime(times, time))}
              accessibilityLabel={`حذف ساعت ${toPersianDigits(index + 1)}`}
            />
          </View>
        ))
      )}

      <Button
        title="افزودن ساعت"
        variant="outline"
        onPress={add}
        disabled={times.length >= maxTimes}
      />
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { gap: theme.spacing.sm },

    row: { flexDirection: "row", alignItems: "flex-end", gap: theme.spacing.sm },

    rowField: { flex: 1 },

    empty: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.primary,
    },
  });
