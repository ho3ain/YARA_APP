import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import {
  PRO_CARD_TITLE,
  ProBenefits,
  ProStatusBlock,
  buildProCardViewModel,
  useProEntitlement,
} from "@/src/features/pro";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { ProfileCardAction, ProfileCardFooter } from "./ProfileCardParts";

type Props = {
  /** The landing page — the only Pro surface that exists in this build. */
  onOpen: () => void;
};

/**
 * Section D — Salamat Pro.
 *
 * The card is set apart by the DS's own `outlined` variant — a hairline instead
 * of a shadow, and nothing else. That difference survives both themes (the
 * secondary background is identical to the surface in dark mode), and it says
 * "about the product" rather than "about your account" without a gradient, a
 * tint or a badge.
 *
 * The content is decided by the entitlement, not by a design: `not_configured`
 * has no status to report, so it shows what Pro is being built around; an account
 * with a real plan shows its status and its real dates, and no pitch at all. The
 * landing page renders the same two blocks, so wiring a provider later only
 * changes what `useProStore` is fed.
 */
export function ProfileProCard({ onOpen }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const { entitlement } = useProEntitlement();
  const model = useMemo(() => buildProCardViewModel(entitlement), [entitlement]);

  return (
    <Card variant="outlined" style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.mark}>
          <AppIcon
            name="Sparkles"
            size={theme.icons.sm}
            color={theme.colors.action.primary}
          />
          <AppText variant="labelSm" color="secondary">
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
        <ProfileCardFooter>
          <ProfileCardAction
            label={model.ctaLabel}
            emphasis="primary"
            onPress={onOpen}
          />
        </ProfileCardFooter>
      ) : null}
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { gap: theme.spacing.md },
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
  });
}
