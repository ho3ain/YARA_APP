import { useMemo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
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
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} accessibilityLabel="بستن" />
        <View style={styles.sheet} accessibilityViewIsModal role="presentation">
          <View style={styles.handle} />
          <View style={styles.headRow}>
            <AppText variant="headingSm" color="primary" align="right" style={styles.title}>
              چرا این محتوا را می‌بینید؟
            </AppText>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="بستن">
              <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
            </Pressable>
          </View>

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

          <Button title="بستن" variant="secondary" onPress={onClose} style={styles.close} />
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: theme.isDark ? "rgba(0,0,0,0.66)" : "rgba(15,23,42,0.40)",
    },
    backdropTap: { ...StyleSheet.absoluteFillObject },
    sheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopStartRadius: theme.radius.xl,
      borderTopEndRadius: theme.radius.xl,
      paddingTop: theme.spacing[8],
      paddingHorizontal: theme.spacing[20],
      paddingBottom: theme.spacing[24],
      maxHeight: "72%",
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border.primary,
      alignSelf: "center",
      marginBottom: theme.spacing[12],
    },
    headRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: {
      flex: 1,
      textAlign: "right",
    },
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
