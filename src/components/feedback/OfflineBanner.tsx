import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { toPersianDigits } from "@/src/utils/digits";
import { AppText } from "@/src/components/ui/AppText";

type Props = {
  /** Rendered only while the device is offline — caller owns the netinfo read. */
  visible: boolean;
  /**
   * Pending offline operations (P1 §15.4): when the app queues reminder/log
   * actions (idempotency-keyed queue), the honest message is «ثبت شد؛ در
   * انتظار همگام‌سازی» — never a fake success, never an error.
   */
  queuedCount?: number;
  message?: string;
};

/**
 * Canonical offline status banner (P1-10 §16) — screen-level by design.
 *
 * The app's offline architecture is: TanStack Query cache + an explicit
 * idempotency-keyed mutation queue for treatment actions. Screens that show
 * server data render this banner ABOVE their content so cached data stays
 * visible and honestly labeled («آخرین اطلاعات همگام‌سازی‌شده») — the screen
 * is never replaced by an error while cache exists (§15.2). It is not a
 * global shell banner: each data screen decides, matching where mutations
 * actually happen.
 *
 * Not color-only: icon + text carry the meaning; announcement is polite
 * (role=alert + liveRegion) so TalkBack users hear it once, not on every
 * re-render.
 */
export function OfflineBanner({ visible, queuedCount, message }: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  if (!visible) return null;

  const text =
    message ??
    (queuedCount && queuedCount > 0
      ? `شما آفلاین هستید؛ ${toPersianDigits(queuedCount)} مورد ثبت‌شده در انتظار همگام‌سازی است. آخرین اطلاعات نمایش داده می‌شود.`
      : "شما آفلاین هستید. آخرین اطلاعات همگام‌سازی‌شده نمایش داده می‌شوند.");

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: theme.colors.status.warningSoft }]}
    >
      <AppIcon
        name="WifiOff"
        size={theme.icons.sm}
        color={theme.colors.status.warningText}
      />
      <AppText
        variant="captionMd"
        style={{ color: theme.colors.status.warningText, flex: 1 }}
        align="right"
      >
        {text}
      </AppText>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    banner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      borderLeftWidth: theme.borders.thick,
      borderLeftColor: theme.colors.status.warning,
    },
  });
