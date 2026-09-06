import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ContentResolvedSlot } from "@/src/lib/api/endpoints/content";
import {
  resolveSlotIntent,
  slotDestination,
  slotFallbackLabel,
  slotHasAction,
  type ContentSlotIntent,
} from "../model/contentSlots";

/**
 * A slot, rendered at the position and in the order the backend put it.
 *
 * The important part of this file is what it does not do: it does not decide whether a
 * slot is *appropriate*. Eligibility, stock, display conditions, the maximum of three
 * per article, and the fallback choice are all computed server-side, and the resolved
 * slot already carries `fallback_used` and `fallback_reason` from that decision. The
 * component reads those and renders them.
 *
 * What it does decide is only whether the app has somewhere real to go:
 *  - `unreachable` (an unknown kind, or a target the reader's app cannot address) is
 *    rendered as information with no button — and skipped entirely when the kind itself
 *    is unknown, with one debug log, because a card for a feature this build does not
 *    have is noise;
 *  - a product the backend did not mark eligible gets its explanation, never a CTA;
 *  - a product CTA is wording about *adding to a plan*: there is no price, no discount,
 *    no stock counter and no purchase in this system, and inventing any of them would be
 *    a fake commerce flow on top of a medication catalogue.
 */
export type ContentSlotCardProps = {
  slot: ContentResolvedSlot;
  /** Where the tap should go; the screen owns the navigator, this component does not. */
  onIntent: (intent: ContentSlotIntent, slot: ContentResolvedSlot) => void;
  /** The label for the reader's own action, e.g. «شروع مسیر». */
  ctaLabelOverride?: string;
  compact?: boolean;
  testID?: string;
};

const CTA_LABELS: Record<string, string> = {
  "open-medication-catalog": "افزودن به برنامهٔ درمان",
  "start-reminder-flow": "افزودن یادآوری",
  "add-measurement": "ثبت اندازه‌گیری",
  "open-treatment-plan": "مشاهدهٔ برنامهٔ درمان",
  "open-profile": "تکمیل پروفایل سلامت",
  "open-journey": "مشاهدهٔ مسیر",
  "open-article": "خواندن",
};

export function ContentSlotCard({ slot, onIntent, ctaLabelOverride, compact = false, testID }: ContentSlotCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const intent = useMemo(() => resolveSlotIntent(slot), [slot]);

  // An unknown slot kind is a contract this build predates: log it once, render nothing.
  if (intent.type === "unreachable" && intent.reason === "unknown-kind") {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[content] slot kind not supported by this build: ${String(slot.kind)}`);
    }
    return null;
  }

  const actionable = slotHasAction(intent);
  const productBlocked = slot.kind === "PRODUCT" && !slot.target?.eligible;
  const fallbackLabel = slotFallbackLabel(slot);
  const showCta = actionable && !productBlocked;
  const ctaLabel = ctaLabelOverride ?? CTA_LABELS[intent.type] ?? "ادامه";
  const destination = showCta ? slotDestination(intent) : null;

  return (
    <Card
      variant={compact ? "outlined" : "default"}
      padding={compact ? "sm" : "md"}
      style={styles.card}
      testID={testID}
      accessibilityRole="summary"
    >
      <View style={styles.head}>
        <AppText variant="labelLg" color="primary" align="right" style={styles.title}>
          {slot.title}
        </AppText>
      </View>

      {slot.description ? (
        <AppText variant="bodySm" color="secondary" align="right" style={styles.description}>
          {slot.description}
        </AppText>
      ) : null}

      {productBlocked ? (
        <AppText variant="captionSm" color="tertiary" align="right" style={styles.note}>
          {"این دارو در حال حاضر قابل تهیه نیست، بنابراین پیشنهادی برای خرید یا سفارش داده نمی‌شود."}
        </AppText>
      ) : null}

      {fallbackLabel ? (
        <AppText variant="captionSm" color="tertiary" align="right" style={styles.note}>
          {fallbackLabel}
        </AppText>
      ) : null}

      {destination ? (
        <Button
          title={ctaLabel}
          variant="primary"
          size="sm"
          style={styles.cta}
          // The route is resolved from the slot, so a press can only ever land on a
          // screen the app actually has.
          onPress={() => onIntent(intent, slot)}
          accessibilityLabel={ctaLabel}
        />
      ) : null}
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    card: {
      borderRadius: theme.radius.lg,
      gap: theme.spacing[8],
    },
    head: {
      flexDirection: "column",
      gap: theme.spacing[4],
    },
    title: {
      textAlign: "right",
    },
    description: {
      textAlign: "right",
      lineHeight: 21,
    },
    note: {
      textAlign: "right",
      lineHeight: 19,
    },
    cta: {
      alignSelf: "stretch",
      marginTop: theme.spacing[4],
    },
  });
