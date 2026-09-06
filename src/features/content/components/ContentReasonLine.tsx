import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { contentReasonLabel, isKnownContentReasonCode, noteUnknownContentReasonCode } from "../model/contentReason";

/**
 * «چرا این محتوا را می‌بینم؟» — the trust line, not a badge.
 *
 * The backend returns one `reason_code` per card (and the full list on the article),
 * because it knows why it chose this article for this reader. Everything about this
 * component is in service of stating that plainly and then getting out of the way:
 *
 *  - it is quiet — small, secondary colour, no chip, no icon shouting;
 *  - it never elaborates. «مرتبط با داروی شما» is the whole claim. The app may not
 *    add "because you missed two doses", which the reason code does not say;
 *  - an unknown code renders nothing at all, and logs once in debug. A made-up reason
 *    on a health article is a fabricated claim, so absence is the correct fallback.
 *
 * Tapping it opens the fuller explanation on the article screen (matched factors),
 * which is also why the line is a Pressable only when there is something more to show.
 */
type Props = {
  reasonCode: string | null | undefined;
  /** Pass the count only when the screen really has a panel to open. */
  onPressDetails?: () => void;
  numberOfLines?: number;
};

export function ContentReasonLine({ reasonCode, onPressDetails, numberOfLines = 1 }: Props) {
  const theme = useAppTheme();
  const label = useMemo(() => {
    if (typeof reasonCode !== "string" || reasonCode.length === 0) return null;
    if (!isKnownContentReasonCode(reasonCode)) {
      noteUnknownContentReasonCode(reasonCode);
      return null;
    }
    return contentReasonLabel(reasonCode);
  }, [reasonCode]);

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!label) return null;

  const body = (
    <View style={styles.row} accessible={Boolean(onPressDetails)} accessibilityRole={onPressDetails ? "button" : undefined}>
      <AppIcon name="Info" size={14} color={theme.colors.text.tertiary} />
      <AppText variant="captionMd" color="tertiary" align="right" numberOfLines={numberOfLines} style={styles.text}>
        {label}
      </AppText>
      {onPressDetails ? <AppText variant="captionMd" color="tertiary" style={styles.hint}>جزئیات</AppText> : null}
    </View>
  );

  if (!onPressDetails) return body;
  return (
    <Pressable
      onPress={onPressDetails}
      accessibilityRole="button"
      accessibilityLabel="چرا این محتوا را می‌بینم؟"
      hitSlop={8}
    >
      {body}
    </Pressable>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[4],
    },
    text: {
      flexShrink: 1,
      textAlign: "right",
    },
    hint: {
      textDecorationLine: "underline",
    },
  });
