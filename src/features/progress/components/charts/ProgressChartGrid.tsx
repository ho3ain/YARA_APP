import React, { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import type { ProgressChart, ProgressTimeRange } from "@/src/lib/api/endpoints/progress";
import { PROGRESS_FILTER_LABELS_FA, progressTabLabel } from "../progressTabLabels";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { ChartDirection } from "../../utils/progressChartModel";
import type { ProgressCardState } from "../../hooks/useProgress";
import { ProgressChartCard } from "./ProgressChartCard";

/** Persian digits, like every other number the user reads. */
function toFa(value: number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

type Props = {
  cards: ProgressCardState[];
  tab: import("../ProgressFilterButton").ProgressFilter;
  direction: ChartDirection;
  hiddenCount: number;
  patchPending: boolean;
  onOpenCustomize: () => void;
  onRequestHide: (sectionId: string) => void;
  onRequestRangeChange: (
    sectionId: string,
    range: ProgressTimeRange,
    window?: { from: string; to: string },
  ) => void;
  /** Granted (share-code) views must not offer layout edits. */
  readOnly?: boolean;
  /**
   * Render without the grid's own ScrollView (plain stacked cards), for
   * screens that own a single outer scroll container with several sections.
   */
  bare?: boolean;
  openMenuSection: string | null;
  setOpenMenuSection: (sectionId: string | null) => void;
  onRetry: () => void;
};

/**
 * Chart cards for the active tab, in the order the backend saved.
 *
 * Hidden cards are already absent (the read model applies the layout), so this
 * only adds the "N cards are hidden" affordance that leads to Customize — the
 * restore path has to exist, otherwise hiding a card is a dead end.
 */
export function ProgressChartGrid({
  cards,
  tab,
  direction,
  hiddenCount,
  patchPending,
  onOpenCustomize,
  onRequestHide,
  onRequestRangeChange,
  readOnly,
  bare = false,
  openMenuSection,
  setOpenMenuSection,
  onRetry,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  if (!cards.length) {
    return (
      <View style={styles.center}>
        <EmptyState
          title="کارتی برای نمایش باقی نمانده است"
          message={
            hiddenCount
              ? `${toFa(hiddenCount)} کارت پنهان است؛ از شخصی‌سازی نمایش می‌توانید دوباره نمایششان دهید.`
              : `در این بازه برای «${PROGRESS_FILTER_LABELS_FA[tab]}» شاخص قابل‌نموداری محاسبه نشده است.`
          }
          icon="ChartNoAxesCombined"
          actionLabel={hiddenCount ? "بازگرداندن کارت‌ها" : undefined}
          onAction={hiddenCount ? onOpenCustomize : undefined}
        />
      </View>
    );
  }

  const inner = (
    <>
      {hiddenCount ? (
        <View style={[styles.hiddenNote, { backgroundColor: theme.colors.background.secondary }]}>
          <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
            {`${toFa(hiddenCount)} کارت در این تب پنهان است.`}
          </AppText>
          <AppText
            variant="labelMd"
            color="info"
            onPress={onOpenCustomize}
            accessibilityRole="button"
            accessibilityLabel="بازگرداندن کارت‌های پنهان"
          >
            شخصی‌سازی
          </AppText>
        </View>
      ) : null}

      {cards.map((card) => (
        <ProgressChartCard
          key={card.sectionId}
          chart={card.chart}
          range={card.range}
          direction={direction}
          pending={card.pending || patchPending}
          failed={card.failed}
          onRetry={onRetry}
          onRequestHide={() => onRequestHide(card.sectionId)}
          onRequestRangeChange={(range, window) => onRequestRangeChange(card.sectionId, range, window)}
          setting={card.setting}
          readOnly={readOnly}
          openMenu={openMenuSection === card.sectionId}
          onMenuOpened={() => setOpenMenuSection(card.sectionId)}
          onMenuClosed={() => setOpenMenuSection(null)}
        />
      ))}
    </>
  );

  if (bare) {
    return <View style={styles.bareContent}>{inner}</View>;
  }
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {inner}
    </ScrollView>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    bareContent: {
      gap: theme.spacing.md,
    },
    content: {
      padding: theme.spacing.md,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.md,
    },
    center: { flex: 1, justifyContent: "center" },
    hiddenNote: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
    },
  });
}
