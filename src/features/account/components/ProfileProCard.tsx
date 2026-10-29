import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import {
  PRO_CARD_TITLE,
  ProBenefits,
  ProStatusBlock,
  buildProCardViewModel,
  useProEntitlement,
} from "@/src/features/pro";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  /** The landing page — the only Pro surface that exists in this build. */
  onOpen: () => void;
};

/**
 * The Yara Pro card — the one surface on the account page that is about the
 * product rather than about the person.
 *
 * Its difference is carried by the *ink*, not by an effect: the card sits on the
 * health ramp's surface (`health.surface` — mint in light, deep teal in dark) with
 * the ramp's own on-surface step for text, so both themes get the same object at
 * the same weight. No gradient, no blur, no badge shouting: the page has just
 * finished asking «who are you», and this block answers «and what else is here».
 *
 * The content is still decided entirely by the entitlement. `not_configured`
 * shows what Pro is being built around and a way to read about it; an account
 * with a real plan shows its status and its real dates and a way to manage it —
 * never a purchase, never a price, and never a date the provider did not send.
 */
export function ProfileProCard({ onOpen }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const { entitlement } = useProEntitlement();
  const model = useMemo(() => buildProCardViewModel(entitlement), [entitlement]);

  return (
    <View style={styles.card} testID="profile-pro-card">
      <View style={styles.headRow}>
        <View style={styles.mark}>
          <AppIcon
            name="Sparkles"
            size={theme.icons.sm}
            color={theme.colors.health.strong}
          />
          <AppText variant="labelSm" align="right" style={{ color: theme.colors.health.strong }}>
            {PRO_CARD_TITLE}
          </AppText>
        </View>
      </View>

      <ProStatusBlock model={model} />

      {/* No `benefitsLead` here on purpose: the card is a glance, the page below
          it is where a sentence of framing belongs. */}
      {model.benefits.length ? (
        <View style={styles.benefits}>
          <ProBenefits lead={null} items={model.benefits} />
        </View>
      ) : null}

      {model.ctaLabel ? (
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={model.ctaLabel}
          style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
        >
          <AppText
            variant="labelLg"
            align="center"
            numberOfLines={1}
            style={{ color: theme.colors.health.surface }}
          >
            {model.ctaLabel}
          </AppText>
          <AppIcon
            name="ChevronLeft"
            size={theme.icons.sm}
            color={theme.colors.health.surface}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.health.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.health.muted,
    },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    mark: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    // Tight against the detail line: a list, not another paragraph.
    benefits: { marginTop: -theme.spacing.xxs },
    /**
     * The one filled control on the page.
     *
     * Background and label are the SAME two tokens in both modes —
     * `health.primary` (health-500 light / health-300 dark) with
     * `health.surface` (health-50 light / health-700 dark) on top — because the
     * ramp flips both ends together: 5.97:1 in light, 5.88:1 in dark. A white
     * label on brand-500 would have been 3.65:1, i.e. large-text only.
     */
    cta: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      minHeight: theme.layout.touchTarget,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.health.primary,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
