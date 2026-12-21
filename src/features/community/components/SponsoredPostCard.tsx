import React, { useEffect, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type SponsoredCreative,
} from "@/src/lib/api/endpoints/community";

export interface SponsoredPostCardProps {
  creative: SponsoredCreative;
  onDismiss?: (campaignId: string) => void;
  onCtaPress?: (url: string) => void;
}

export const SponsoredPostCard: React.FC<SponsoredPostCardProps> = ({
  creative,
  onDismiss,
  onCtaPress,
}) => {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const [hasRecordedImpression, setHasRecordedImpression] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Record impression once when creative is rendered
  useEffect(() => {
    if (!hasRecordedImpression && creative?.campaign_id) {
      setHasRecordedImpression(true);
      communityApi
        .recordSponsoredImpression(creative.campaign_id, {
          placement: "explore_feed",
          timestamp: new Date().toISOString(),
        })
        .catch(() => {
          // Non-blocking telemetry
        });
    }
  }, [hasRecordedImpression, creative?.campaign_id]);

  if (isDismissed) {
    return null;
  }

  const handleCtaClick = async () => {
    haptics.selection();
    try {
      await communityApi.recordSponsoredClick(creative.campaign_id, {
        placement: "explore_feed",
        cta_label: creative.cta_label,
      });
    } catch {
      // Continue anyway
    }

    if (onCtaPress) {
      onCtaPress(creative.cta_destination_url);
    } else if (creative.cta_destination_url) {
      Linking.openURL(creative.cta_destination_url).catch(() => {});
    }
  };

  const handleHide = () => {
    haptics.selection();
    setIsDismissed(true);
    if (onDismiss) {
      onDismiss(creative.campaign_id);
    }
  };

  return (
    <View style={styles.cardContainer}>
      {/* ── Sponsor Disclosure Header ── */}
      <View style={styles.headerRow}>
        <View style={styles.sponsorIdentityRow}>
          {creative.sponsor_logo_url ? (
            <Image
              source={{ uri: creative.sponsor_logo_url }}
              style={styles.sponsorLogo}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.sponsorLogoPlaceholder}>
              <AppIcon
                name="Megaphone"
                size={16}
                color={theme.colors.action.primary}
              />
            </View>
          )}

          <View style={styles.sponsorInfoCol}>
            <View style={styles.sponsorNameRow}>
              <AppText variant="labelMd" weight="bold" color="primary">
                {creative.sponsor_name}
              </AppText>
              <AppIcon name="BadgeCheck" size={14} color="#0284C7" />
            </View>
            <View style={styles.disclosureBadgeRow}>
              <View style={styles.sponsoredBadge}>
                <AppText
                  variant="captionSm"
                  weight="medium"
                  style={styles.sponsoredBadgeText}
                >
                  {creative.disclosure_label || "محتوای حامی مالی"}
                </AppText>
              </View>
            </View>
          </View>
        </View>

        {/* Hide / Dismiss Ad button */}
        <Pressable
          onPress={handleHide}
          hitSlop={8}
          style={({ pressed }) => [
            styles.dismissBtn,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="پنهان کردن این آگهی"
        >
          <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
        </Pressable>
      </View>

      {/* ── Ad Creative Content ── */}
      <View style={styles.contentBody}>
        <AppText
          variant="headingSm"
          weight="bold"
          color="primary"
          style={styles.titleText}
        >
          {creative.creative_title}
        </AppText>

        <AppText
          variant="bodyMd"
          color="secondary"
          style={styles.bodyText}
        >
          {creative.creative_body}
        </AppText>

        {/* Optional Media Image */}
        {creative.media_url ? (
          <View style={styles.mediaContainer}>
            <Image
              source={{ uri: creative.media_url }}
              style={styles.mediaImage}
              resizeMode="cover"
            />
          </View>
        ) : null}

        {/* Matched Topics Chips */}
        {creative.matched_topics && creative.matched_topics.length > 0 ? (
          <View style={styles.topicsRow}>
            {creative.matched_topics.map((topic, idx) => (
              <View key={idx} style={styles.topicChip}>
                <AppText
                  variant="captionSm"
                  weight="medium"
                  style={{ color: theme.colors.action.primary }}
                >
                  #{topic}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* ── Call To Action Button ── */}
      <View style={styles.ctaFooter}>
        <Pressable
          onPress={handleCtaClick}
          style={({ pressed }) => [
            styles.ctaButton,
            {
              backgroundColor: theme.colors.action.primary,
              opacity: pressed ? theme.motion.pressed.opacity : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={creative.cta_label || "مشاهده جزییات"}
        >
          <AppText
            variant="labelMd"
            weight="bold"
            style={{ color: "#FFFFFF", marginLeft: 8 }}
          >
            {creative.cta_label || "مشاهده جزییات"}
          </AppText>
          <AppIcon name="ArrowLeft" size={16} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
};

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    cardContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.lg,
      marginBottom: theme.spacing.lg,
      // Subtle elevated shadow
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    headerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: theme.spacing.md,
    },
    sponsorIdentityRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flex: 1,
    },
    sponsorLogo: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.background.tinted,
      marginLeft: theme.spacing.sm,
    },
    sponsorLogoPlaceholder: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: theme.spacing.sm,
    },
    sponsorInfoCol: {
      alignItems: "flex-end",
    },
    sponsorNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    disclosureBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginTop: 2,
    },
    sponsoredBadge: {
      backgroundColor: theme.colors.background.tinted,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      borderWidth: 0.5,
      borderColor: theme.colors.border.secondary,
    },
    sponsoredBadgeText: {
      color: theme.colors.text.tertiary,
      fontSize: 10,
    },
    dismissBtn: {
      padding: 4,
      borderRadius: 12,
    },
    contentBody: {
      alignItems: "flex-end",
    },
    titleText: {
      textAlign: "right",
      marginBottom: theme.spacing.xs,
    },
    bodyText: {
      textAlign: "right",
      lineHeight: 22,
      marginBottom: theme.spacing.md,
    },
    mediaContainer: {
      width: "100%",
      height: 180,
      borderRadius: theme.radius.md,
      overflow: "hidden",
      marginBottom: theme.spacing.md,
      backgroundColor: theme.colors.background.tinted,
    },
    mediaImage: {
      width: "100%",
      height: "100%",
    },
    topicsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      marginBottom: theme.spacing.sm,
    },
    topicChip: {
      backgroundColor: theme.colors.action.primaryFaint,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.full,
    },
    ctaFooter: {
      marginTop: theme.spacing.sm,
      width: "100%",
    },
    ctaButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.md,
    },
  });
