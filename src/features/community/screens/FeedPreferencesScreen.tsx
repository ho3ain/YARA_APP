import React, { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import {
  SettingsGroup,
  SettingsRow,
  SettingsSwitchRow,
  SettingsSurface,
} from "@/src/components/ui/SettingsControls";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type TopicItem,
} from "@/src/lib/api/endpoints/community";
import { Routes } from "@/src/navigation/routes";
import { toPersianDigits } from "@/src/utils/digits";

export function FeedPreferencesScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [notifyDoctors, setNotifyDoctors] = useState(true);
  const [notifyReplies, setNotifyReplies] = useState(true);

  // ── Axis A: Official Health Topics ──
  const [followedTopics, setFollowedTopics] = useState<TopicItem[]>([]);
  const [featuredTopics, setFeaturedTopics] = useState<TopicItem[]>([]);

  // ── Axis D: User-Generated Hashtags ──
  const [followedHashtags, setFollowedHashtags] = useState<any[]>([]);
  const [allHashtags, setAllHashtags] = useState<any[]>([]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prefsRes, tagsRes, myInterestsRes, topicsRes] = await Promise.all([
        communityApi.getFeedPreferences(),
        communityApi.listHashtags({ featured_only: false, limit: 30 }),
        communityApi.getMyInterests().catch(() => ({ data: { followed_topics: [] } })),
        communityApi.getTopics({ featured_only: false }).catch(() => ({ data: [] })),
      ]);

      setPersonalizationEnabled(prefsRes.data?.personalization_enabled ?? true);
      setFollowedHashtags(prefsRes.data?.followed_hashtags || []);
      setAllHashtags(tagsRes.data || []);

      const myTopics = myInterestsRes.data?.followed_topics || [];
      setFollowedTopics(myTopics);

      const allTopicsList = Array.isArray(topicsRes.data) ? topicsRes.data : [];
      setFeaturedTopics(allTopicsList.slice(0, 16));
    } catch {
      //
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ── Toggle Health Topic Follow ──
  const handleToggleTopic = async (topic: TopicItem) => {
    haptics.selection();
    const isFollowed = followedTopics.some((t) => t.topic_id === topic.topic_id);
    if (isFollowed) {
      setFollowedTopics((prev) => prev.filter((t) => t.topic_id !== topic.topic_id));
      await communityApi.unfollowTopic(topic.topic_id).catch(() => {});
    } else {
      setFollowedTopics((prev) => [...prev, topic]);
      await communityApi.followTopic(topic.topic_id).catch(() => {});
    }
  };

  // ── Toggle Hashtag Follow ──
  const handleToggleHashtag = async (tag: any) => {
    haptics.selection();
    const isFollowed = followedHashtags.some((t) => t.hashtag_id === tag.hashtag_id);
    if (isFollowed) {
      setFollowedHashtags((prev) => prev.filter((t) => t.hashtag_id !== tag.hashtag_id));
      await communityApi.unfollowHashtag(tag.hashtag_id).catch(() => {});
    } else {
      setFollowedHashtags((prev) => [...prev, tag]);
      await communityApi.followHashtag(tag.hashtag_id).catch(() => {});
    }
  };

  const handleSavePreferences = async () => {
    try {
      haptics.success();
      setSaving(true);
      await communityApi.updateFeedPreferences({
        personalization_enabled: personalizationEnabled,
        ...({ followed_hashtag_ids: followedHashtags.map((t) => t.hashtag_id) } as any),
      });
      Alert.alert("موفق", "تنظیمات فید و علاقه‌مندی‌های شما با موفقیت ذخیره شد.");
    } catch {
      Alert.alert("خطا", "ذخیره تنظیمات با خطا مواجه شد.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPreferences = () => {
    Alert.alert(
      "بازنشانی تنظیمات و علاقه‌مندی‌ها",
      "آیا مطمئن هستید که می‌خواهید تمام موضوعات دنبال‌شده و تنظیمات شخصی‌سازی فید را بازنشانی کنید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازنشانی",
          style: "destructive",
          onPress: async () => {
            try {
              haptics.warning();
              await communityApi.resetFeedPreferences();
              await communityApi.resetMyInterests();
              await loadData();
              Alert.alert("انجام شد", "تنظیمات فید بازنشانی شدند.");
            } catch {
              Alert.alert("خطا", "بازنشانی انجام نشد.");
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
        <SettingsHeader title="تنظیمات فید و علایق سلامت" onBack={() => navigation.goBack()} />
        <LoadingState message="در حال دریافت تنظیمات..." />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      <SettingsHeader
        title="تنظیمات فید و علایق سلامت"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ── Section 1: Feed Personalization Controls ── */}
        <SettingsGroup title="الگوریتم و شخصی‌سازی فید">
          <SettingsSwitchRow
            label="فعال‌سازی فید هوشمند بر اساس علایق"
            description="ترتیب نمایش مطالب بر اساس حوزه‌های سلامت و هشتگ‌های انتخابی شما شخصی‌سازی می‌شود."
            value={personalizationEnabled}
            onValueChange={setPersonalizationEnabled}
          />
        </SettingsGroup>

        {/* ── Section 2: Axis A - Official Health Domains & Topics ── */}
        <SettingsGroup
          title="موضوعات و حوزه‌های رسمی سلامت (Taxonomy)"
          description="حوزه‌های علمی و تخصصی ۳۰ گانه بالینی که محتوای معتبر پزشکی بر اساس آن‌ها دسته‌بندی می‌شوند."
        >
          <SettingsSurface style={styles.topicsContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderTitle}>
                <AppIcon name="Stethoscope" size={18} color={theme.colors.action.primary} />
                <AppText variant="labelMd" weight="bold" color="primary">
                  حوزه‌های سلامت منتخب ({toPersianDigits(followedTopics.length)} مورد)
                </AppText>
              </View>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  navigation.navigate(Routes.Community.TaxonomyExplorer);
                }}
                style={styles.exploreAllBtn}
              >
                <AppText variant="captionSm" weight="bold" color="accent">
                  کاوش ۳۰ حوزه ➔
                </AppText>
              </Pressable>
            </View>

            {featuredTopics.length === 0 ? (
              <AppText variant="captionMd" color="tertiary" style={styles.emptyNote}>
                در حال دریافت موضوعات سلامت...
              </AppText>
            ) : (
              <View style={styles.chipsGrid}>
                {featuredTopics.map((topic) => {
                  const isFollowed = followedTopics.some((t) => t.topic_id === topic.topic_id);
                  return (
                    <Pressable
                      key={topic.topic_id}
                      onPress={() => handleToggleTopic(topic)}
                      style={({ pressed }) => [
                        styles.topicChip,
                        isFollowed && styles.topicChipFollowed,
                        { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                      ]}
                    >
                      <AppIcon
                        name={isFollowed ? "CheckCircle2" : "PlusCircle"}
                        size={14}
                        color={isFollowed ? "#FFFFFF" : theme.colors.action.primary}
                      />
                      <AppText
                        variant="captionMd"
                        weight={isFollowed ? "bold" : "medium"}
                        style={[
                          styles.topicChipText,
                          isFollowed && styles.topicChipTextFollowed,
                        ]}
                      >
                        {topic.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Button
              label="مشاهده تمام ۳۰ حوزه و زیرشاخه‌های بالینی"
              variant="outline"
              size="sm"
              icon="Compass"
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.TaxonomyExplorer);
              }}
              style={{ marginTop: theme.spacing.sm }}
            />
          </SettingsSurface>
        </SettingsGroup>

        {/* ── Section 3: Axis D - Free User-Generated Hashtags ── */}
        <SettingsGroup
          title="هشتگ‌های پرطرفدار کاربرساخته (#Hashtags)"
          description="برچسب‌های عمومی و موضوعات داغ تجربه بیماران و سبک زندگی در جامعه یارا."
        >
          <SettingsSurface style={styles.tagsContainer}>
            {allHashtags.length === 0 ? (
              <AppText variant="captionMd" color="tertiary" style={styles.emptyNote}>
                هشتگی برای نمایش وجود ندارد.
              </AppText>
            ) : (
              <View style={styles.chipsGrid}>
                {allHashtags.map((tag) => {
                  const isFollowed = followedHashtags.some((t) => t.hashtag_id === tag.hashtag_id);
                  return (
                    <Pressable
                      key={tag.hashtag_id}
                      onPress={() => handleToggleHashtag(tag)}
                      style={({ pressed }) => [
                        styles.tagChip,
                        isFollowed && styles.tagChipFollowed,
                        { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                      ]}
                    >
                      <AppText
                        variant="captionMd"
                        weight={isFollowed ? "bold" : "medium"}
                        style={[
                          styles.tagChipText,
                          isFollowed && styles.tagChipTextFollowed,
                        ]}
                      >
                        {isFollowed ? "✓ " : "# "}{tag.display_name?.replace(/^#/, "") || tag.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </SettingsSurface>
        </SettingsGroup>

        {/* ── Section 4: Notifications & Content Alerts ── */}
        <SettingsGroup title="اعلان‌های محتوایی">
          <SettingsSwitchRow
            label="اعلان مطالب جدید پزشکان دنبال‌شده"
            description="در صورت انتشار مطلب یا پاسخ علمی جدید از طرف پزشکان منتخب شما، مطلع شوید."
            value={notifyDoctors}
            onValueChange={setNotifyDoctors}
          />
          <SettingsSwitchRow
            label="اعلان پاسخ‌ها و بازخوردهای گفتگو"
            description="هنگام دریافت پاسخ به دیدگاه‌ها یا نظرسنجی‌های شما در انجمن."
            value={notifyReplies}
            onValueChange={setNotifyReplies}
          />
        </SettingsGroup>

        {/* ── Action Buttons ── */}
        <View style={styles.actionButtons}>
          <Button
            label={saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
            variant="solid"
            size="lg"
            onPress={handleSavePreferences}
            disabled={saving}
          />
          <Spacer size={theme.spacing.sm} />
          <Button
            label="بازنشانی تمام علایق و تنظیمات فید"
            variant="ghost"
            size="md"
            onPress={handleResetPreferences}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scrollContent: {
      paddingBottom: theme.spacing.xxl,
    },
    topicsContainer: {
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    tagsContainer: {
      padding: theme.spacing.md,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.xs,
    },
    sectionHeaderTitle: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    exploreAllBtn: {
      paddingVertical: 2,
      paddingHorizontal: 6,
    },
    chipsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    topicChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.subtle,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    topicChipFollowed: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    topicChipText: {
      color: theme.colors.text.primary,
    },
    topicChipTextFollowed: {
      color: "#FFFFFF",
    },
    tagChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.subtle,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tagChipFollowed: {
      backgroundColor: theme.colors.action.secondary || theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    tagChipText: {
      color: theme.colors.text.primary,
    },
    tagChipTextFollowed: {
      color: theme.colors.action.primary,
      fontWeight: "bold",
    },
    emptyNote: {
      textAlign: "center",
      paddingVertical: theme.spacing.md,
    },
    actionButtons: {
      paddingHorizontal: theme.spacing.lg,
      marginTop: theme.spacing.md,
    },
  });
