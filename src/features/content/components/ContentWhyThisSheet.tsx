import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Sheet } from "@/src/components/ui/Sheet";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ContentArticleView } from "@/src/lib/api/endpoints/content";
import { contentReasonLabel, isKnownContentReasonCode, noteUnknownContentReasonCode } from "../model/contentReason";

/**
 * «چرا این محتوا را می‌بینم؟»
 *
 * The reader asked a direct question, so this panel answers it with the only facts the
 * backend provides: the reason codes for this article, and whether personalisation is on
 * for this account. It is a trust element, which means it is allowed to be short.
 *
 * What it deliberately does not show: the score, the factor weights, or the matched rule
 * ids. Those are how the engine ranked this article; a number like `0.42` next to a health
 * article reads like a measurement of the reader, and it is not. Likewise the panel does
 * not translate `matched_rule_ids` into invented sentences — an explanation the backend did
 * not give is a fabricated explanation.
 *
 * When personalisation is off, that is said plainly, and the editorial reasons are the
 * whole answer. That is the honest state of the system, and it is also the reassuring one.
 */
export type ContentWhyThisSheetProps = {
  visible: boolean;
  onClose: () => void;
  whyThis: ContentArticleView["why_this"] | null;
};

export function ContentWhyThisSheet({ visible, onClose, whyThis }: ContentWhyThisSheetProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const labels = useMemo(() => {
    if (!whyThis) return [];
    return whyThis.reason_codes
      .map((code) => {
        if (!isKnownContentReasonCode(code)) {
          noteUnknownContentReasonCode(code);
          return null;
        }
        return contentReasonLabel(code);
      })
      .filter((label): label is string => typeof label === "string" && label.length > 0);
  }, [whyThis]);

  const personalisationOn = whyThis?.personalization_enabled ?? false;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="چرا این محتوا را می‌بینید؟"
      footer={<Button title="بستن" variant="secondary" onPress={onClose} style={styles.close} />}
    >
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollBody}>
            {labels.length > 0 ? (
              <>
                <AppText variant="labelMd" color="secondary" align="right" style={styles.sectionLabel}>
                  دلایلی که سیستم برای این انتخاب ثبت کرده است
                </AppText>
                {labels.map((label) => (
                  <View key={label} style={styles.reasonRow}>
                    <AppText variant="bodyMd" color="primary" align="right" style={styles.reasonText}>
                      {label}
                    </AppText>
                  </View>
                ))}
              </>
            ) : null}

            <View style={styles.note}>
              <AppText variant="bodySm" color="secondary" align="right" style={styles.noteText}>
                {personalisationOn
                  ? "این انتخاب‌ها بر اساس داده‌های سلامت شما انجام می‌شود. می‌توانید شخصی‌سازی را در تنظیمات خاموش کنید؛ در این صورت محتوای عمومی‌تر به شما نشان داده می‌شود."
                  : "شخصی‌سازی برای شما خاموش است، بنابراین این محتوا بر اساس انتخاب تحریریه نشان داده شده است."}
              </AppText>
              <AppText variant="bodySm" color="secondary" align="right" style={styles.noteText}>
                محتوا جای توصیهٔ پزشک یا داروساز را نمی‌گیرد. در تصمیم‌های درمانی با تیم درمان خود صحبت کنید.
              </AppText>
            </View>
          </ScrollView>
    </Sheet>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({

    scroll: {
      marginTop: theme.spacing[12],
    },
    scrollBody: {
      gap: theme.spacing[12],
      paddingBottom: theme.spacing[8],
    },
    sectionLabel: {
      textAlign: "right",
    },
    reasonRow: {
      borderRightWidth: 2,
      borderRightColor: theme.colors.action.primarySoft,
      paddingRight: theme.spacing[12],
    },
    reasonText: {
      textAlign: "right",
      lineHeight: 24,
    },
    note: {
      gap: theme.spacing[8],
      paddingTop: theme.spacing[8],
    },
    noteText: {
      textAlign: "right",
      lineHeight: 22,
    },
    close: {
      marginTop: theme.spacing[12],
    },
  });
