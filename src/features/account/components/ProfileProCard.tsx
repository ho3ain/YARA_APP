import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { TextButton } from "@/src/components/ui/TextButton";
import {
  PRO_CARD_TITLE,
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
 * Section D — Salamat Pro, driven by the entitlement slot.
 *
 * The card prints exactly what `buildProCardViewModel` derives from
 * `useProStore`, and nothing else: no invented price, no assumed plan, no
 * "Pro is active" for an account nobody has sold anything to. The landing page
 * renders the same block, so the two can never disagree.
 */
export function ProfileProCard({ onOpen }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const { entitlement } = useProEntitlement();
  const model = useMemo(() => buildProCardViewModel(entitlement), [entitlement]);

  // While Pro is unconfigured the card *is* the pitch, so it is named after the
  // product; once there is a plan, the heading repeats it and the eyebrow does
  // the naming instead.
  const eyebrow =
    entitlement.status === "not_configured" ? PRO_CARD_TITLE : "اشتراک";

  return (
    <Card style={styles.card}>
      <AppText variant="labelSm" color="tertiary">
        {eyebrow}
      </AppText>

      <ProStatusBlock model={model} />

      {model.ctaLabel ? (
        <View style={styles.action}>
          <TextButton label={model.ctaLabel} onPress={onOpen} />
        </View>
      ) : null}
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { gap: theme.spacing.sm },
    // End-aligned (RTL): the Pro action stays softer than the sections above.
    action: { flexDirection: "row-reverse", justifyContent: "flex-end" },
  });
}
