import React, { useMemo } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useScrollToTop } from "@react-navigation/native";

import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import type {
  ProgressDayGroup,
  ProgressEvent,
} from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import type { AppTheme } from "@/src/theme/types";
import { ProgressDayHeader } from "./ProgressDayHeader";
import { ProgressEventCard } from "./ProgressEventCard";

type Row =
  | { type: "header"; key: string; dayKey: string }
  | { type: "event"; key: string; event: ProgressEvent; clippedFrom: number | null }
  | { type: "clipped"; key: string; hiddenCount: number };

type Props = {
  days: ProgressDayGroup[];
  /** Total events in the window (may exceed what `days` carries). */
  totalEvents: number;
  onEndReached?: () => void;
};

function toRows(days: ProgressDayGroup[]): Row[] {
  const rows: Row[] = [];
  for (const day of days) {
    rows.push({
      type: "header",
      key: `h-${day.day_key}`,
      dayKey: day.day_key,
    });
    for (const event of day.events) {
      rows.push({ type: "event", key: event.id, event, clippedFrom: null });
    }
    const hidden = day.event_count - day.events.length;
    if (hidden > 0) {
      rows.push({ type: "clipped", key: `c-${day.day_key}`, hiddenCount: hidden });
    }
  }
  return rows;
}

/**
 * Day-grouped list for the active tab.
 *
 * The backend clips `events` per day (`limit`) while `event_count` stays the
 * truth, so the clipped rows are announced instead of a silently truncated
 * day — a missing dose must never look like it did not exist.
 */
export function ProgressListView({ days, onEndReached }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const rows = useMemo(() => toRows(days), [days]);

  // §23/A — tapping the tab again scrolls back to the newest entry
  // (React Navigation's blessed wiring; native behavior, no custom code).
  const listRef = React.useRef<FlatList>(null);
  useScrollToTop(listRef);

  if (!rows.length) {
    return (
      <EmptyState
        title="داده‌ای در این بازه ثبت نشده است"
        message="با تغییر بازهٔ زمانی یا انتخاب فرد دیگر، نتایج دیگری را می‌بینید."
        illustration="noData"
      />
    );
  }

  // §23/A — day headers stick while their day scrolls past: the timeline keeps
  // its temporal anchor on screen (stickyHeaderIndices accepts the computed
  // positions; RN swaps them as each group scrolls out of view).
  const stickyIndexes = rows
    .map((row, index) => (row.type === "header" ? index : -1))
    .filter((index) => index >= 0);

  return (
    <FlatList
      testID="progress-list"
      ref={listRef}
      stickyHeaderIndices={stickyIndexes}
      data={rows}
      keyExtractor={(row) => row.key}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.4}
      accessibilityLabel="فهرست پیشرفت"
      renderItem={({ item }) => {
        if (item.type === "header") {
          return <ProgressDayHeader dayKey={item.dayKey} />;
        }
        if (item.type === "clipped") {
          return (
            <View style={styles.clipped}>
              <AppText variant="captionMd" color="tertiary" align="right">
                {`${toPersianDigits(item.hiddenCount)} مورد دیگر در همین روز ثبت شده است`}
              </AppText>
            </View>
          );
        }
        return <ProgressEventCard event={item.event} />;
      }}
    />
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    // FEAT-002 R-04: the records list is fully RTL — Persian text reads
    // right-aligned inside every box; the layout itself is unchanged.
    content: {
      direction: "rtl",
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.sm,
    },
    clipped: {
      direction: "rtl",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
  });
}
