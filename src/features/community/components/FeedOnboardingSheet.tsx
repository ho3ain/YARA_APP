import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import { communityApi } from "@/src/lib/api/endpoints/community";

interface Props {
  visible: boolean;
  onboardingData: {
    suggested_hashtags: Array<{ hashtag_id: string; display_name: string; slug: string; description?: string }>;
    suggested_publishers: Array<{ publisher_id: string; display_name: string; specialty?: string; bio?: string }>;
  } | null;
  onComplete: () => void;
  onSkip: () => void;
}

export function FeedOnboardingSheet({ visible, onboardingData, onComplete, onSkip }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedPublisherIds, setSelectedPublisherIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const toggleTag = (id: string) => {
    haptics.selection();
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const togglePublisher = (id: string) => {
    haptics.selection();
    setSelectedPublisherIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFinish = async () => {
    try {
      haptics.success();
      setSubmitting(true);
      await communityApi.completeOnboarding({
        selected_hashtag_ids: selectedTagIds,
        followed_publisher_ids: selectedPublisherIds,
      });
      onComplete();
    } catch {
      onComplete();
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          <View style={styles.header}>
            <AppText variant="headingSm" color="primary" style={styles.title}>
              {step === 1 ? "گام ۱: انتخاب موضوعات سلامت" : "گام ۲: دنبال کردن متخصصین"}
            </AppText>
            <Pressable
              onPress={() => {
                haptics.selection();
                onSkip();
              }}
              style={({ pressed }) => ({ opacity: pressed ? theme.motion.pressed.opacity : 1 })}
            >
              <AppText variant="labelSm" color="secondary">
                رد کردن
              </AppText>
            </Pressable>
          </View>

          <AppText variant="bodySm" color="secondary" style={styles.subtitle}>
            {step === 1
              ? "موضوعاتی که می‌خواهید مقالات و توصیه‌های علمی مربوط به آن‌ها را در فید خود ببینید انتخاب کنید (حداقل ۳ مورد)."
              : "متخصصین و ناشران تأییدشده یارا را برای دریافت تازه‌ترین محتواها دنبال کنید."}
          </AppText>

          <Spacer size={16} />

          <ScrollView style={styles.scrollArea}>
            {step === 1 ? (
              <View style={styles.chipsWrap}>
                {(onboardingData?.suggested_hashtags || []).map((tag) => {
                  const isSelected = selectedTagIds.includes(tag.hashtag_id);
                  return (
                    <Pressable
                      key={tag.hashtag_id}
                      style={({ pressed }) => [
                        styles.tagChip,
                        isSelected && styles.tagChipSelected,
                        { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                      ]}
                      onPress={() => toggleTag(tag.hashtag_id)}
                    >
                      <AppText
                        variant="bodySm"
                        color={isSelected ? "primary" : "secondary"}
                        weight={isSelected ? "bold" : "regular"}
                      >
                        {isSelected ? "✓ " : "# "}{tag.display_name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.publishersList}>
                {(onboardingData?.suggested_publishers || []).map((pub) => {
                  const isSelected = selectedPublisherIds.includes(pub.publisher_id);
                  return (
                    <Card
                      key={pub.publisher_id}
                      variant="default"
                      style={[styles.pubCard, isSelected && styles.pubCardSelected]}
                    >
                      <View style={styles.pubInfo}>
                        <AppText variant="labelMd">{pub.display_name}</AppText>
                        <AppText variant="captionMd" color="secondary">
                          {pub.specialty || "متخصص سلامت"}
                        </AppText>
                      </View>
                      <Button
                        title={isSelected ? "دنبال می‌کنید" : "+ دنبال کردن"}
                        variant={isSelected ? "outline" : "primary"}
                        size="sm"
                        onPress={() => togglePublisher(pub.publisher_id)}
                      />
                    </Card>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <Spacer size={16} />

          <View style={styles.footer}>
            {step === 1 ? (
              <Button
                title={`ادامه (${selectedTagIds.length} موضوع)`}
                disabled={selectedTagIds.length === 0}
                onPress={() => {
                  haptics.selection();
                  setStep(2);
                }}
              />
            ) : (
              <View style={styles.buttonRow}>
                <Button
                  title="بازگشت"
                  variant="outline"
                  onPress={() => {
                    haptics.selection();
                    setStep(1);
                  }}
                  style={{ flex: 1 }}
                />
                <Spacer size={8} horizontal />
                <Button
                  title={submitting ? "در حال ذخیره..." : "شروع به خواندن فید"}
                  onPress={handleFinish}
                  style={{ flex: 2 }}
                />
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    sheetContainer: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius["2xl"],
      borderTopRightRadius: theme.radius["2xl"],
      maxHeight: "85%",
      padding: theme.spacing.lg,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.xs,
    },
    title: {
      fontWeight: "700",
    },
    subtitle: {
      lineHeight: 20,
    },
    scrollArea: {
      maxHeight: 340,
    },
    chipsWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    tagChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.secondary,
    },
    tagChipSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    publishersList: {
      gap: theme.spacing.sm,
    },
    pubCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
    pubCardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    pubInfo: {
      flex: 1,
      gap: theme.spacing[2],
    },
    footer: {
      paddingTop: theme.spacing.xs,
    },
    buttonRow: {
      flexDirection: "row",
    },
  });
}
