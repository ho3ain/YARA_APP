import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import type { ContentResolvedSlot, ContentSlotPosition } from "@/src/lib/api/endpoints/content";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ContentSlotIntent } from "../model/contentSlots";
import { ContentSlotCard } from "./ContentSlotCard";

/**
 * The slot renderer for one position.
 *
 * `slots` arrives as one flat, ordered list from the backend; this component filters by
 * the position the backend assigned and renders that subset **in the order it came**. No
 * sorting, no grouping by kind, no "promote the product to the top", no de-duplication by
 * title — any of those would be the mobile app deciding presentation in a way that looks
 * like personalisation from the outside. The order the engine produced is the order the
 * reader sees, and `max_active_slots` was already applied upstream.
 *
 * Slots for positions this screen does not host (a feed card has no article body to put a
 * MID_ARTICLE slot inside) are simply not rendered here — the article screen hosts them.
 */
export type ContentSlotRendererProps = {
  slots: ContentResolvedSlot[];
  position: ContentSlotPosition;
  onIntent: (intent: ContentSlotIntent, slot: ContentResolvedSlot) => void;
  ctaLabelFor?: (slot: ContentResolvedSlot) => string | undefined;
  /** Journey screens render their own CTA wording, so the button label is injectable. */
  testIDPrefix?: string;
};

export function ContentSlotRenderer({
  slots,
  position,
  onIntent,
  ctaLabelFor,
  testIDPrefix = "slot",
}: ContentSlotRendererProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const visible = useMemo(() => slots.filter((slot) => slot.position === position), [slots, position]);

  if (visible.length === 0) return null;

  return (
    <View style={styles.list} accessibilityRole="summary">
      {visible.map((slot, index) => (
        <View key={`${slot.slot_id ?? `${position}-${index}`}`}>
          <ContentSlotCard
            slot={slot}
            onIntent={onIntent}
            ctaLabelOverride={ctaLabelFor?.(slot)}
            testID={`${testIDPrefix}-${position}-${index}`}
          />
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    list: {
      gap: theme.spacing[12],
    },
  });
