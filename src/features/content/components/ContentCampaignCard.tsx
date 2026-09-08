import { useCallback, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ContentCampaignReaderView } from "@/src/lib/api/endpoints/content";
import { useCampaignSignals } from "../hooks/useContentSignals";
import { contentReasonLabel } from "../model/contentReason";
import { resolveSlotIntent, slotHasAction, type ContentSlotIntent } from "../model/contentSlots";

/**
 * A campaign, as the backend resolved it for this reader.
 *
 * The card carries three honest affordances and nothing else: it says what it is (a
 * «برنامهٔ حمایتی», not an article pretending to be editorial), it can be dismissed —
 * which is a real server-side state, so a dismissed campaign does not come back — and it
 * links to the article the campaign points at, or to the CTA the backend resolved.
 *
 * There is deliberately no counter, no "only 2 days left" urgency band, no bright
 * gradient, and no reward animation. `metadata.ends_at` exists, and it is not shown as a
 * countdown: urgency devices are exactly what a health surface must not use.
 *
 * Nothing here decides whether the campaign applies — `GET /content/campaigns/for-me`
 * already applied the same audience rules and the same daily cap as the feed, and a
 * campaign with no article (`content: null`) is shown as what it is, without inventing one.
 */
export type ContentCampaignCardProps = {
  campaign: ContentCampaignReaderView;
  onOpenArticle: (articleId: string) => void;
  onIntent?: (intent: ContentSlotIntent, campaign: ContentCampaignReaderView) => void;
  /** Fired after a dismiss is accepted, so Today can drop the card from view. */
  onDismissed?: (campaignId: string) => void;
};

export function ContentCampaignCard({ campaign, onOpenArticle, onIntent, onDismissed }: ContentCampaignCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const signals = useCampaignSignals();

  // Shown, once per day, when the card is really mounted — not when the response arrived.
  useMemo(() => {
    signals.recordShownOnce(campaign.campaign_id);
    // The ref inside the hook makes repeat calls free, so this needs no dependency list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.campaign_id]);

  const ctaIntent = campaign.cta ? resolveSlotIntent(campaign.cta) : null;
  const ctaUsable = ctaIntent ? slotHasAction(ctaIntent) : false;
  const reason = campaign.reason_codes.map(contentReasonLabel).find((label): label is string => Boolean(label));

  const dismiss = useCallback(() => {
    signals.recordDismiss(campaign.campaign_id);
    onDismissed?.(campaign.campaign_id);
  }, [campaign.campaign_id, onDismissed, signals]);

  const open = useCallback(() => {
    if (campaign.content) {
      signals.recordClick(campaign.campaign_id);
      onOpenArticle(campaign.content.article_id);
      return;
    }
    if (ctaIntent && ctaUsable) {
      signals.recordClick(campaign.campaign_id);
      onIntent?.(ctaIntent, campaign);
    }
  }, [campaign, ctaIntent, ctaUsable, onIntent, onOpenArticle, signals]);

  return (
    <Card padding="md" style={styles.card} testID="content-campaign-card">
      <View style={styles.head}>
        <AppText variant="captionMd" color="tertiary" align="right" style={styles.kind}>
          برنامهٔ حمایتی
        </AppText>
        <Pressable onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="بستن این برنامه">
          <AppIcon name="X" size={18} color={theme.colors.text.tertiary} />
        </Pressable>
      </View>

      <Pressable onPress={open} accessibilityRole="button" style={({ pressed }) => [styles.body, pressed ? { opacity: theme.motion.pressed.opacity } : null]}>
        <AppText variant="headingSm" color="primary" align="right">
          {campaign.content?.title ?? campaign.name}
        </AppText>
        {campaign.content?.summary ? (
          <AppText variant="bodySm" color="secondary" align="right" numberOfLines={3} style={styles.summary}>
            {campaign.content.summary}
          </AppText>
        ) : null}
        {reason ? (
          <AppText variant="captionSm" color="tertiary" align="right" style={styles.reason}>
            {reason}
          </AppText>
        ) : null}

        {ctaUsable && campaign.cta ? (
          <AppText variant="labelMd" color="primary" align="right" style={styles.cta}>
            {campaign.cta.title}
          </AppText>
        ) : null}
      </Pressable>
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing[8],
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.primary,
    },
    head: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    kind: {
      flex: 1,
      textAlign: "right",
    },
    body: {
      gap: theme.spacing[8],
    },
    summary: {
      textAlign: "right",
      lineHeight: 22,
    },
    reason: {
      textAlign: "right",
    },
    cta: {
      textAlign: "right",
      color: theme.colors.action.primary,
    },
  });
