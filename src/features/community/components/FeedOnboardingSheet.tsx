import React, { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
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
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const togglePublisher = (id: string) => {
    setSelectedPublisherIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFinish = async () => {
    try {
      setSubmitting(true);
      await communityApi.completeOnboarding({
        selected_hashtag_ids: selectedTagIds,
        selected_publisher_ids: selectedPublisherIds,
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
            <AppText variant="headingSm" style={styles.title}>
              {step === 1 ? "گام ۱: انتخاب موضوعات سلامت" : "گام ۲: دنبال کردن متخصصین"}
            </AppText>
            <TouchableOpacity onPress={onSkip}>
              <AppText variant="labelSm" color="secondary">
                رد کردن
              </AppText>
            </TouchableOpacity>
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
                    <TouchableOpacity
                      key={tag.hashtag_id}
                      style={[styles.tagChip, isSelected && styles.tagChipSelected]}
                      onPress={() => toggleTag(tag.hashtag_id)}
                    >
                      <AppText
                        variant="bodySm"
                        style={[styles.tagText, isSelected && styles.tagTextSelected]}
                      >
                        {isSelected ? "✓ " : "# "}{tag.display_name}
                      </AppText>
                    </TouchableOpacity>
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
                onPress={() => setStep(2)}
              />
            ) : (
              <View style={styles.buttonRow}>
                <Button
                  title="بازگشت"
                  variant="outline"
                  onPress={() => setStep(1)}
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
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: "85%",
      padding: 20,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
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
      gap: 10,
    },
    tagChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.secondary,
    },
    tagChipSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    tagText: {
      color: theme.colors.text.primary,
    },
    tagTextSelected: {
      color: theme.colors.action.primary,
      fontWeight: "700",
    },
    publishersList: {
      gap: 10,
    },
    pubCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
    },
    pubCardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    pubInfo: {
      flex: 1,
      gap: 2,
    },
    footer: {
      marginTop: 8,
    },
    buttonRow: {
      flexDirection: "row",
    },
  });
}
