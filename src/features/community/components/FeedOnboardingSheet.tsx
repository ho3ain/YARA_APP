import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import { communityApi, type TopicItem } from "@/src/lib/api/endpoints/community";

interface Props {
  visible: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

export function FeedOnboardingSheet({ visible, onComplete, onSkip }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [step, setStep] = useState<1 | 2>(1); // Step 1: Main Topics | Step 2: Adaptive Subtopics
  const [_loading, setLoading] = useState(true);
  const [topicTree, setTopicTree] = useState<TopicItem[]>([]);
  const [selectedRootIds, setSelectedRootIds] = useState<string[]>([]);
  const [selectedSubtopicIds, setSelectedSubtopicIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      loadOnboardingTopics();
    }
  }, [visible]);

  const loadOnboardingTopics = async () => {
    try {
      setLoading(true);
      const res = await communityApi.getDiscoveryOnboardingData();
      if (res.data?.tree) {
        setTopicTree(res.data.tree);
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  };

  const toggleRootTopic = (topicId: string) => {
    haptics.selection();
    setSelectedRootIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const toggleSubtopic = (subId: string) => {
    haptics.selection();
    setSelectedSubtopicIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  const handleNextOrSubmit = async () => {
    // If has subtopics and in step 1, proceed to step 2
    const hasAnySubtopics = selectedRootObjects.some((r) => r.children && r.children.length > 0);

    if (step === 1 && hasAnySubtopics) {
      haptics.selection();
      setStep(2);
      return;
    }

    // Submit final selections
    try {
      haptics.success();
      setSubmitting(true);
      await communityApi.completeDiscoveryOnboarding({
        selected_topic_ids: selectedRootIds,
        selected_subtopic_ids: selectedSubtopicIds,
        skipped: false,
      });
      onComplete();
    } catch {
      onComplete();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    try {
      haptics.selection();
      await communityApi.skipDiscoveryOnboarding();
      onSkip();
    } catch {
      onSkip();
    }
  };

  if (!visible) return null;

  // Selected root topic objects for Step 2 adaptive reveal
  const selectedRootObjects = topicTree.filter((r) => selectedRootIds.includes(r.topic_id));

  // Filter root topics by search in Step 1
  const filteredRootTopics = topicTree.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.trim().toLowerCase();
    return r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q);
  });

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleWrap}>
              <AppText variant="headingSm" color="primary" style={styles.title}>
                دوست دارید چه موضوعاتی را در یارا دنبال کنید؟
              </AppText>
              <AppText variant="captionMd" color="secondary" style={styles.stepIndicator}>
                {step === 1 ? "گام ۱ از ۲: ۳۰ حوزه استاندارد سلامت" : "گام ۲ از ۲: زیرموضوعات تخصصی"}
              </AppText>
            </View>
            <Pressable
              onPress={handleSkip}
              style={({ pressed }: { pressed: boolean }) => ({
                opacity: pressed ? theme.motion.pressed.opacity : 1,
                padding: theme.spacing.xs,
              })}
              accessibilityRole="button"
              accessibilityLabel="رد کردن انتخاب علاقه‌مندی"
            >
              <AppText variant="labelSm" color="secondary">
                رد کردن (Skip)
              </AppText>
            </Pressable>
          </View>

          <AppText variant="bodySm" color="secondary" style={styles.subtitle}>
            {step === 1
              ? "حوزه‌های مورد علاقه‌تان را انتخاب کنید تا یارا محتوای علمی متناسب با سلامت شما ارائه دهد."
              : "برای دریافت محتوای دقیق‌تر، زیرموضوع‌های دلخواه خود را مشخص کنید (انتخاب اختیاری است)."}
          </AppText>

          <Spacer size={12} />

          {/* STEP 1: Main Topics Grid */}
          {step === 1 && (
            <>
              <View style={styles.searchBar}>
                <AppIcon name="Search" size={18} color={theme.colors.text.tertiary} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="جست‌وجوی موضوع سلامت..."
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>

              <Spacer size={12} />

              <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
                <View style={styles.topicGrid}>
                  {filteredRootTopics.map((topic) => {
                    const isSelected = selectedRootIds.includes(topic.topic_id);
                    return (
                      <Pressable
                        key={topic.topic_id}
                        style={({ pressed }: { pressed: boolean }) => [
                          styles.topicCard,
                          isSelected && styles.topicCardSelected,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                        onPress={() => toggleRootTopic(topic.topic_id)}
                      >
                        <View style={styles.topicCardHeader}>
                          <AppIcon
                            name={(topic.icon as any) || "Bookmark"}
                            size={22}
                            color={isSelected ? theme.colors.action.primary : theme.colors.text.primary}
                          />
                          <View
                            style={[
                              styles.checkboxCircle,
                              isSelected && styles.checkboxCircleSelected,
                            ]}
                          >
                            {isSelected && <AppIcon name="Check" size={12} color="#FFFFFF" />}
                          </View>
                        </View>

                        <Spacer size={8} />

                        <AppText
                          variant="labelMd"
                          color={isSelected ? "primary" : "secondary"}
                          weight="bold"
                        >
                          {topic.name}
                        </AppText>

                        {Boolean(topic.short_description) && (
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            numberOfLines={2}
                            style={styles.cardDesc}
                          >
                            {topic.short_description}
                          </AppText>
                        )}

                        {Boolean(topic.children?.length) && (
                          <AppText variant="captionSm" color="tertiary" style={styles.subCount}>
                            {topic.children?.length} زیرموضوع
                          </AppText>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </>
          )}

          {/* STEP 2: Adaptive Subtopics Reveal */}
          {step === 2 && (
            <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
              {selectedRootObjects.map((root) => {
                const subtopics = root.children || [];
                if (subtopics.length === 0) return null;

                return (
                  <View key={root.topic_id} style={styles.subtopicSection}>
                    <View style={styles.subtopicSectionHeader}>
                      <AppIcon name={(root.icon as any) || "Bookmark"} size={18} color={theme.colors.action.primary} />
                      <AppText variant="labelMd" weight="bold" color="primary">
                        زیرموضوعات {root.name}
                      </AppText>
                    </View>

                    <Spacer size={8} />

                    <View style={styles.chipsWrap}>
                      {subtopics.map((sub) => {
                        const isSubSelected = selectedSubtopicIds.includes(sub.topic_id);
                        return (
                          <Pressable
                            key={sub.topic_id}
                            style={({ pressed }: { pressed: boolean }) => [
                              styles.subtopicChip,
                              isSubSelected && styles.subtopicChipSelected,
                              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                            ]}
                            onPress={() => toggleSubtopic(sub.topic_id)}
                          >
                            <AppText
                              variant="captionMd"
                              weight={isSubSelected ? "bold" : "regular"}
                              color={isSubSelected ? "primary" : "secondary"}
                            >
                              {isSubSelected ? "✓ " : "+ "}
                              {sub.name}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          <Spacer size={16} />

          {/* Footer Actions */}
          <View style={styles.footer}>
            {step === 2 && (
              <Button
                title="بازگشت"
                variant="outline"
                onPress={() => setStep(1)}
                style={{ flex: 1, marginRight: 8 }}
              />
            )}
            <Button
              title={
                submitting
                  ? "در حال ذخیره..."
                  : step === 1 && selectedRootObjects.some((r) => r.children && r.children.length > 0)
                  ? `انتخاب زیرموضوعات (${selectedRootIds.length} حوزه)`
                  : `تأیید و ورود به فید (${selectedRootIds.length} موضوع)`
              }
              variant="primary"
              disabled={selectedRootIds.length === 0 || submitting}
              onPress={handleNextOrSubmit}
              style={{ flex: 2 }}
            />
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
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "flex-end",
    },
    sheetContainer: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.xl,
      borderTopRightRadius: theme.radius.xl,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.xl,
      maxHeight: "85%",
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    titleWrap: {
      flex: 1,
    },
    title: {
      marginBottom: 2,
    },
    stepIndicator: {
      marginTop: 2,
    },
    subtitle: {
      marginTop: 6,
      lineHeight: 20,
    },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    searchInput: {
      flex: 1,
      color: theme.colors.text.primary,
      textAlign: "right",
      fontSize: 14,
    },
    scrollArea: {
      maxHeight: 380,
    },
    topicGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.md,
      justifyContent: "space-between",
    },
    topicCard: {
      width: "48%",
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
    },
    topicCardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    topicCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    checkboxCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxCircleSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primary,
    },
    cardDesc: {
      marginTop: 4,
      lineHeight: 16,
    },
    subCount: {
      marginTop: 6,
      fontSize: 11,
    },
    subtopicSection: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      paddingBottom: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    subtopicSectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    chipsWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    subtopicChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.secondary,
    },
    subtopicChipSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      paddingTop: theme.spacing.xs,
    },
  });
}
