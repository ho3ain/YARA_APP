/**
 * Emergency / scope-of-service banner (owner freeze §10).
 *
 * It NEVER invents the legal wording. It renders, in this order:
 *  1. a server-owned Persian notice when `notice_text_fa` is approved,
 *  2. a truthful "approval pending" sentence when it is `null`,
 *  3. factual product limits derived from the server's own booleans.
 * No automatic detection, triage, emergency connection or fast-response
 * promise is ever claimed or offered.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { EmergencyNotice } from "../types";
import { CONSULTATION_COPY } from "../copy";
import { approvedEmergencyText } from "../utils/guards";

type Props = {
  notice: EmergencyNotice | null | undefined;
  /** Optional server-owned legacy catalog notice (`safety.emergency_notice_fa`). */
  catalogNotice?: string | null;
};

export function EmergencyNoticeBanner({ notice, catalogNotice }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const approved = approvedEmergencyText(notice);
  const legacy = catalogNotice?.trim() ? catalogNotice.trim() : null;
  const serverText = approved ?? legacy;

  const noAutoDetection = notice?.automatic_emergency_detection === false;
  const noFastPromise = notice?.immediate_response_promise === false;
  const showLimits = noAutoDetection || noFastPromise;

  return (
    <Card variant="flat" padding="md" style={styles.card} testID="emergency-notice-banner">
      <View style={styles.head}>
        <AppIcon name="ShieldAlert" size={theme.icons.sm} color={theme.colors.status.warningText} />
        <AppText variant="labelLg" weight="semibold" style={styles.title}>
          {CONSULTATION_COPY.homeNoticeHeading}
        </AppText>
      </View>

      {serverText ? (
        <AppText variant="bodySm" style={styles.body} testID="emergency-notice-server-text">
          {serverText}
        </AppText>
      ) : (
        <AppText variant="bodySm" color="secondary" style={styles.body} testID="emergency-notice-pending">
          {CONSULTATION_COPY.noticeLegalPending}
        </AppText>
      )}

      {showLimits ? (
        <AppText variant="captionMd" color="secondary" style={styles.body}>
          {CONSULTATION_COPY.noticeNoAutoDetection}
        </AppText>
      ) : null}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.sm },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    title: { flexShrink: 1, textAlign: "right" },
    body: { textAlign: "right" },
  });
