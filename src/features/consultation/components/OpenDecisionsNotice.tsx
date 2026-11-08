/**
 * Shows the owner's OPEN decisions as a truthful "not decided yet" list.
 * It never fills a value — the 27 keys come from the server's
 * `entitlements.open_decisions` and are labelled with descriptions only.
 * All keys are reachable (expandable), so none is hidden from review.
 */

import React, { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { Entitlements } from "../types";
import { OPEN_DECISION_LABELS } from "../constants";
import { CONSULTATION_COPY } from "../copy";
import { formatCount } from "../utils/format";

const PREVIEW_COUNT = 6;

export function OpenDecisionsNotice({ entitlements }: { entitlements: Entitlements }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const [expanded, setExpanded] = useState(false);
  const keys = entitlements.open_decisions ?? [];
  const visible = expanded ? keys : keys.slice(0, PREVIEW_COUNT);

  return (
    <Card variant="flat" padding="md" style={styles.card} testID="open-decisions-notice">
      <View style={styles.head}>
        <AppIcon name="Info" size={theme.icons.sm} color={theme.colors.text.secondary} />
        <AppText variant="labelLg" weight="semibold" style={styles.title}>
          {CONSULTATION_COPY.homeDecisionsHeading}
        </AppText>
        <AppText variant="captionMd" color="secondary">
          {formatCount(keys.length)} مورد
        </AppText>
      </View>
      {visible.map((key) => (
        <AppText key={key} variant="captionMd" color="secondary" style={styles.line}>
          {`• ${OPEN_DECISION_LABELS[key] ?? key}`}
        </AppText>
      ))}
      {keys.length > PREVIEW_COUNT ? (
        <Button
          title={expanded ? "نمایش کمتر" : `نمایش همهٔ ${formatCount(keys.length)} مورد`}
          variant="ghost"
          size="sm"
          onPress={() => setExpanded((value) => !value)}
          testID="open-decisions-toggle"
        />
      ) : null}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.xs },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    title: { flex: 1, textAlign: "right" },
    line: { textAlign: "right" },
  });
