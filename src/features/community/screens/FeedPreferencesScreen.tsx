import React, { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import {
  SettingsGroup,
  SettingsNote,
  SettingsSelectRow,
  SettingsSwitchRow,
  SettingsSurface,
  type Choice,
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

type FeedSortMode = "smart" | "latest" | "peer_reviewed";

const SORT_CHOICES: Choice<FeedSortMode>[] = [
  { value: "smart", label: "هوشمند (متناسب با پرونده و علایق شما)" },
  { value: "latest", label: "جدیدترین مطالب (ترتیب زمانی)" },
  { value: "peer_reviewed", label: "اولویت مقالات دارای داوری علمی" },
];

export function FeedPreferencesScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // ── Algorithm & Ranking Preferences ──
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [feedSortMode, setFeedSortMode] = useState<FeedSortMode>("smart");
  const [peerReviewPriority, setPeerReviewPriority] = useState(true);

  // ── Content Display Filters ──
  const [showPollsAndQuestions, setShowPollsAndQuestions] = useState(true);
  const [sensitiveContentWarning, setSensitiveContentWarning] = useState(true);

  // ── Notification Preferences ──
  const [notifyDoctors, setNotifyDoctors] = useState(true);
  const [notifyReplies, setNotifyReplies] = useState(true);
  const [notifyWeeklyDigest, setNotifyWeeklyDigest] = useState(false);

  // ── Axis A: Official Health Topics & Domains ──
  const [followedTopics, setFollowedTopics] = useState<TopicItem[]>([]);
  const [featuredTopics, setFeaturedTopics] = useState<TopicItem[]>([]);

  // ── Axis D: User-Generated Hashtags ──
  const [followedHashtags, setFollowedHashtags] = useState<any[]>([]);
  const [allHashtags, setAllHashtags] = useState<any[]>([]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prefsRes, tagsRes, myInterestsRes, topicsRes] = await Promise.all([
        communityApi.getFeedPreferences().catch(() => ({ data: null })),
        communityApi.listHashtags({ featured_only: false, limit: 30 }).catch(() => ({ data: [] })),
        communityApi.getMyInterests().catch(() => ({ data: { followed_topics: [] } })),
        communityApi.getTopics({ featured_only: false }).catch(() => ({ data: [] })),
      ]);

      if (prefsRes?.data) {
        setPersonalizationEnabled(prefsRes.data.personalization_enabled ?? true);
        setFollowedHashtags(prefsRes.data.followed_hashtags || []);
      }

      setAllHashtags(tagsRes?.data || []);

      const myTopics = myInterestsRes?.data?.followed_topics || [];
      setFollowedTopics(myTopics);

      const allTopicsList = Array.isArray(topicsRes?.data) ? topicsRes.data : [];
      setFeaturedTopics(allTopicsList.slice(0, 20));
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

  // ── Save Feed Preferences ──
  const handleSavePreferences = async () => {
    try {
      haptics.success();
      setSaving(true);
      await communityApi.updateFeedPreferences({
        personalization_enabled: personalizationEnabled,
        ...({
          feed_sort_mode: feedSortMode,
          peer_review_priority: peerReviewPriority,
          show_polls: showPollsAndQuestions,
          sensitive_content_warning: sensitiveContentWarning,
          followed_hashtag_ids: followedHashtags.map((t) => t.hashtag_id),
        } as any),
      });

      Toast.show({
        type: "success",
        text1: "تنظیمات ذخیره شد",
        text2: "شخصی‌سازی فید و علاقه‌مندی‌های سلامت با موفقیت به‌روزرسانی شدند.",
        visibilityTime: 3000,
      });
    } catch {
      Toast.show({
        type: "error",
        text1: "خطا در ذخیره‌سازی",
        text2: "ذخیره تنظیمات با خطا مواجه شد. لطفاً اتصال اینترنت را بررسی کنید.",
      });
    } finally {
      setSaving(false);
    }
  };

  // ── Reset Preferences ──
  const handleResetPreferences = () => {
    Alert.alert(
      "بازنشانی تنظیمات و علایق سلامت",
      "آیا مطمئن هستید که می‌خواهید تمام حوزه‌های دنبال‌شده و تنظیمات شخصی‌سازی فید را به حالت پیش‌فرض بازنشانی کنید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازنشانی قطعی",
          style: "destructive",
          onPress: async () => {
            try {
              haptics.selection();
              await communityApi.resetFeedPreferences();
              await communityApi.resetMyInterests();
              await loadData();
              Toast.show({
                type: "info",
                text1: "تنظیمات بازنشانی شد",
                text2: "تمام اولویت‌های فید به مقادیر پیش‌فرض بازگشتند.",
              });
            } catch {
              Alert.alert("خطا", "بازنشانی تنظیمات انجام نشد.");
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
        <LoadingState message="در حال دریافت تنظیمات فید سلامت..." />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Screen Header ── */}
      <SettingsHeader
        title="تنظیمات فید و علایق سلامت"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section 1: Feed Algorithm & Ordering ── */}
        <SettingsGroup
          title="الگوریتم و نحوه چینش فید"
          description="نحوه رتبه‌بندی و اولویت‌بندی مقالات، تجربیات و پاسخ‌های بالینی در صفحه اصلی انجمن."
        >
          <SettingsSelectRow
            label="ترتیب نمایش مطالب"
            description="مطالب فید بر اساس این قاعده رتبه‌بندی و چیده می‌شوند."
            value={feedSortMode}
            choices={SORT_CHOICES}
            onValueChange={setFeedSortMode}
          />
          <SettingsSwitchRow
            label="شخصی‌سازی هوشمند فید بر اساس پرونده و علایق"
            description="موتور کشف یارا مطالب را بر اساس حوزه‌های سلامت دنبال‌شده، نشانه‌ها و سوابق شما اولویت‌بندی می‌کند."
            value={personalizationEnabled}
            onValueChange={setPersonalizationEnabled}
          />
          <SettingsSwitchRow
            label="اولویت‌دهی به مقالات داوری‌شده بالینی (Peer-Reviewed)"
            description="مطالبی که توسط پزشکان متخصص و هیئت علمی یارا تأیید شده‌اند با نشان علمی و در جایگاه بالاتر نمایش داده می‌شوند."
            value={peerReviewPriority}
            onValueChange={setPeerReviewPriority}
          />
        </SettingsGroup>

        {/* ── Section 2: Content Filters & Visual Safety ── */}
        <SettingsGroup
          title="فیلترهای محتوا و بهداشت اطلاعات"
          description="تعیین نوع فرمت‌های محتوایی و هشدارهای بصری در فید."
        >
          <SettingsSwitchRow
            label="نمایش نظرسنجی‌ها و تجربیات بیماران"
            description="پرسش‌وپاسخ‌ها، تجربیات سبک زندگی و نظرسنجی‌های جامعه کاربران علاوه بر مقالات رسمی نمایش داده شوند."
            value={showPollsAndQuestions}
            onValueChange={setShowPollsAndQuestions}
          />
          <SettingsSwitchRow
            label="فیلتر محافظ محتوای حساس بالینی"
            description="تصاویر یا توصیف‌های جراحی و علائم بالینی حساس پیش از مشاهده مستلزم تأیید شما باشند."
            value={sensitiveContentWarning}
            onValueChange={setSensitiveContentWarning}
          />
        </SettingsGroup>

        {/* ── Section 3: Official Health Domains (Taxonomy) ── */}
        <SettingsGroup
          title="حوزه‌های رسمی و تخصصی سلامت"
          description="۳۰ حوزه بالینی و فوق‌تخصصی استاندارد یارا. مقالات پزشکان بر اساس این ساختار دسته‌بندی می‌شوند."
        >
          <SettingsSurface style={styles.topicsCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderTitle}>
                <AppIcon name="Stethoscope" size={17} color={theme.colors.action.primary} />
                <AppText variant="labelMd" weight="bold" color="primary">
                  حوزه‌های سلامت منتخب ({toPersianDigits(followedTopics.length)} مورد دنبال‌شده)
                </AppText>
              </View>
            </View>

            {featuredTopics.length === 0 ? (
              <AppText variant="captionMd" color="tertiary" style={styles.emptyNote}>
                در حال بارگذاری حوزه‌های سلامت...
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

            {/* Standard Categories Explorer Button */}
            <Button
              title="مشاهده تمام ۳۰ حوزه و زیرشاخه‌های بالینی"
              variant="outline"
              size="md"
              fullWidth
              leftIcon="Grid"
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.Taxonomy);
              }}
              style={{ marginTop: 10 }}
            />
          </SettingsSurface>
        </SettingsGroup>

        {/* ── Section 4: Community Hashtags ── */}
        <SettingsGroup
          title="هشتگ‌ها و برچسب‌های تجربه سلامت"
          description="موضوعات عمومی، سبک زندگی و تجربیات بیماران در جامعه سلامت یارا."
        >
          <SettingsSurface style={styles.tagsCard}>
            {allHashtags.length === 0 ? (
              <AppText variant="captionMd" color="tertiary" style={styles.emptyNote}>
                هشتگی برای نمایش یافت نشد.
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

        {/* ── Section 5: Notifications & Community Alerts ── */}
        <SettingsGroup
          title="اعلان‌ها و یادآوری‌های محتوایی"
          description="تنظیم هشدارهای لحظه‌ای برای محتواهای جدید حوزه سلامت."
        >
          <SettingsSwitchRow
            label="اعلان مقالات جدید پزشکان دنبال‌شده"
            description="هنگام انتشار یادداشت علمی، پاسخ تخصصی یا مقاله جدید توسط پزشکان منتخب شما."
            value={notifyDoctors}
            onValueChange={setNotifyDoctors}
          />
          <SettingsSwitchRow
            label="اعلان بازخوردها و پاسخ به دیدگاه‌های من"
            description="در صورت دریافت پاسخ به پرسش‌ها، دیدگاه‌ها یا گفتگوهای شما در جامعه سلامت."
            value={notifyReplies}
            onValueChange={setNotifyReplies}
          />
          <SettingsSwitchRow
            label="گزیده هفتگی مطالب برتر سلامت"
            description="ارسال خلاصه مهم‌ترین نکات و مقالات داوری‌شده هفته متناسب با پرونده سلامت شما."
            value={notifyWeeklyDigest}
            onValueChange={setNotifyWeeklyDigest}
          />
        </SettingsGroup>

        {/* ── Action Buttons ── */}
        <View style={styles.actionButtons}>
          <Button
            title={saving ? "در حال ذخیره‌سازی..." : "ذخیره تنظیمات فید"}
            variant="primary"
            size="lg"
            fullWidth
            loading={saving}
            onPress={handleSavePreferences}
          />
          <Spacer size={8} />
          <Button
            title="بازنشانی تمام علایق و تنظیمات فید"
            variant="ghost"
            size="md"
            fullWidth
            onPress={handleResetPreferences}
          />
        </View>

        <Spacer size={12} />
        <SettingsNote text="تنظیمات و علایق فید سلامت شما بر روی سرور ابری یارا همگام‌سازی می‌شود و در تمامی دستگاه‌های متصل به حساب کاربری اعمال خواهد شد." />
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scrollContent: {
      paddingBottom: 40,
    },
    topicsCard: {
      padding: 14,
      gap: 10,
    },
    tagsCard: {
      padding: 14,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    sectionHeaderTitle: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    chipsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },
    topicChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
    },
    topicChipFollowed: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    topicChipText: {
      color: theme.colors.text.primary,
      fontSize: 12.5,
    },
    topicChipTextFollowed: {
      color: "#FFFFFF",
    },
    tagChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
    },
    tagChipFollowed: {
      backgroundColor: theme.isDark ? "rgba(2, 132, 199, 0.25)" : "rgba(2, 132, 199, 0.12)",
      borderColor: theme.colors.action.primary,
    },
    tagChipText: {
      color: theme.colors.text.primary,
      fontSize: 12.5,
    },
    tagChipTextFollowed: {
      color: theme.colors.action.primary,
      fontWeight: "bold",
    },
    emptyNote: {
      textAlign: "center",
      paddingVertical: 12,
    },
    actionButtons: {
      paddingHorizontal: 16,
      marginTop: 8,
    },
  });
