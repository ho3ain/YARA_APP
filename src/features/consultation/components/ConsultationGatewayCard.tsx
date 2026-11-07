/**
 * The ONE entry point to the consultation module — rendered on the Support
 * tab, per the owner's explicit product decision. No fifth bottom tab is
 * added, and no other screen invents a second gateway.
 *
 * The caption is derived from the REAL `GET /consultation-commerce/entitlements`
 * read. If that read fails, it degrades to a neutral caption (never a number).
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useConsultationEntitlements } from "../hooks";
import { CONSULTATION_COPY } from "../copy";
import { formatCount } from "../utils/format";

type Props = {
  /** The commerce endpoints are `@Roles(PATIENT)`; no fabricated access for others. */
  isPatient: boolean;
  isOnline: boolean;
  onOpen: () => void;
};

export function ConsultationGatewayCard({ isPatient, isOnline, onOpen }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const query = useConsultationEntitlements(isPatient && isOnline);
  const data = query.data;

  let caption: string = CONSULTATION_COPY.gatewayCaption;
  if (!isPatient) {
    caption = CONSULTATION_COPY.gatewayPatientOnly;
  } else if (query.isError) {
    caption = CONSULTATION_COPY.gatewayUnavailable;
  } else if (data) {
    caption = `${CONSULTATION_COPY.entitlementTrial}: ${formatCount(data.free_trial)} · ${CONSULTATION_COPY.entitlementProQuota}: ${formatCount(data.pro_quota)}`;
  }

  return (
    <Card
      variant="elevated"
      padding="lg"
      style={styles.card}
      testID="consultation-gateway-card"
    >
      <View style={styles.head}>
        <View style={styles.mark}>
          <AppIcon name="Stethoscope" size={theme.icons.md} color={theme.colors.action.primary} />
        </View>
        <View style={styles.text}>
          <AppText variant="headingSm" weight="bold" style={styles.title}>
            {CONSULTATION_COPY.gatewayTitle}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={styles.caption}>
            {caption}
          </AppText>
        </View>
      </View>

      {!isOnline ? (
        <AppText variant="captionMd" color="warning" style={styles.offline}>
          {CONSULTATION_COPY.gatewayOffline}
        </AppText>
      ) : null}

      <Button
        title={CONSULTATION_COPY.gatewayAction}
        leftIcon="MessageCircle"
        fullWidth
        disabled={!isOnline || !isPatient}
        onPress={onOpen}
        testID="consultation-gateway-cta"
        accessibilityLabel={CONSULTATION_COPY.gatewayAction}
      />
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.md, marginBottom: theme.spacing.xl },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md },
    mark: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    text: { flex: 1, gap: theme.spacing.xxs },
    title: { textAlign: "right" },
    caption: { textAlign: "right" },
    offline: { textAlign: "right" },
  });
