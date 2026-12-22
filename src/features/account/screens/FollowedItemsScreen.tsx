import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Toast from "react-native-toast-message";

import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type ProviderFollow,
  type TopicItem,
} from "@/src/lib/api/endpoints/community";
import { navigationRef, Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { toPersianDigits } from "@/src/utils/digits";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Followed">;

type FilterTab = "all" | "doctors" | "communities" | "topics" | "hashtags";

interface JoinedCommunityItem {
  membership_id: string;
  role: string;
  membership_status: string;
  community_id: string;
  name: string;
  slug: string;
  category: string;
  member_count: number;
  post_count: number;
  provider_first_name?: string;
  provider_last_name?: string;
  provider_title?: string;
}

interface FollowedItemEntry {
  id: string;
  type: "doctor" | "community" | "topic" | "hashtag";
  title: string;
  subtitle: string;
  badge?: string;
  icon: string;
  raw: any;
}

export function FollowedItemsScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const navigation = useNavigation<Nav>();

  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [followedDoctors, setFollowedDoctors] = useState<ProviderFollow[]>([]);
  const [joinedCommunities, setJoinedCommunities] = useState<JoinedCommunityItem[]>([]);
  const [followedTopics, setFollowedTopics] = useState<TopicItem[]>([]);
  const [followedHashtags, setFollowedHashtags] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [followsRes, membershipsRes, interestsRes, prefsRes] = await Promise.all([
        communityApi.getMyFollows().catch(() => ({ data: [] })),
        communityApi.getMyMemberships().catch(() => ({ data: [] })),
        communityApi.getMyInterests().catch(() => ({ data: { followed_topics: [] } })),
        communityApi.getFeedPreferences().catch(() => ({ data: null })),
      ]);

      const followsList = (followsRes.data as any)?.items || followsRes.data || [];
      const membershipsList = (membershipsRes.data as any)?.items || membershipsRes.data || [];
      const topicsList = interestsRes.data?.followed_topics || [];
      const hashtagsList = prefsRes?.data?.followed_hashtags || [];

      setFollowedDoctors(Array.isArray(followsList) ? followsList : []);
      setJoinedCommunities(Array.isArray(membershipsList) ? membershipsList : []);
      setFollowedTopics(Array.isArray(topicsList) ? topicsList : []);
      setFollowedHashtags(Array.isArray(hashtagsList) ? hashtagsList : []);
    } catch {
      //
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // ── Unfollow Doctor ──
  const handleUnfollowDoctor = async (doctorId: string, name: string) => {
    haptics.selection();
    setFollowedDoctors((prev) =>
      prev.filter((d) => (d.provider_user_id || d.id) !== doctorId)
    );
    try {
      await communityApi.unfollowPublisher(doctorId).catch(() => {});
      await communityApi.unfollowProvider(doctorId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "لغو دنبال‌کردن",
        text2: `پزشک ${name} از دنبال‌شده‌های شما حذف شد.`,
      });
    } catch {
      //
    }
  };

  // ── Leave Community ──
  const handleLeaveCommunity = async (communityId: string, name: string) => {
    haptics.selection();
    setJoinedCommunities((prev) => prev.filter((c) => c.community_id !== communityId));
    try {
      await communityApi.leaveCommunity(communityId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "خروج از کانون",
        text2: `از کانون سلامت ${name} خارج شدید.`,
      });
    } catch {
      //
    }
  };

  // ── Unfollow Topic ──
  const handleUnfollowTopic = async (topicId: string, name: string) => {
    haptics.selection();
    setFollowedTopics((prev) => prev.filter((t) => t.topic_id !== topicId));
    try {
      await communityApi.unfollowTopic(topicId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "لغو دنبال‌کردن حوزه",
        text2: `حوزه تخصصی ${name} از علایق شما حذف شد.`,
      });
    } catch {
      //
    }
  };

  // ── Unfollow Hashtag ──
  const handleUnfollowHashtag = async (hashtagId: string, name: string) => {
    haptics.selection();
    setFollowedHashtags((prev) => prev.filter((h) => h.hashtag_id !== hashtagId));
    try {
      await communityApi.unfollowHashtag(hashtagId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "لغو دنبال‌کردن هشتگ",
        text2: `هشتگ #${name} از علایق شما حذف شد.`,
      });
    } catch {
      //
    }
  };

  const navigateToDoctor = (docId: string) => {
    haptics.selection();
    navigationRef.navigate(Routes.Root.Professionals, {
      screen: Routes.Professionals.Profile,
      params: { profileId: docId },
    });
  };

  const navigateToCommunity = (commId: string) => {
    haptics.selection();
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.Detail,
      params: { communityId: commId },
    });
  };

  const navigateToTopic = (topicId: string, title?: string) => {
    haptics.selection();
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.SearchResults,
      params: { topicId, topicTitle: title },
    });
  };

  const navigateToHashtag = (slug: string, title?: string) => {
    haptics.selection();
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.SearchResults,
      params: { hashtag: slug, hashtagTitle: title || `#${slug}` },
    });
  };

  // Unified list of all items
  const allItems: FollowedItemEntry[] = [
    ...followedDoctors.map((doc: any) => ({
      id: doc.provider_user_id || doc.id,
      type: "doctor" as const,
      title:
        doc.provider_full_name ||
        `${doc.first_name || ""} ${doc.last_name || ""}`.trim() ||
        "پزشک متخصص",
      subtitle: doc.specialty || doc.headline || "پزشک متخصص بالینی",
      badge: "پزشک متخصص",
      icon: "User",
      raw: doc,
    })),
    ...joinedCommunities.map((comm) => ({
      id: comm.community_id,
      type: "community" as const,
      title: comm.name,
      subtitle: `👥 ${toPersianDigits(comm.member_count || 0)} عضو • 📝 ${toPersianDigits(comm.post_count || 0)} مطلب`,
      badge: comm.role === "OWNER" ? "مالک" : comm.role === "MODERATOR" ? "مدیر" : "عضو",
      icon: "Users",
      raw: comm,
    })),
    ...followedTopics.map((topic) => ({
      id: topic.topic_id,
      type: "topic" as const,
      title: topic.name,
      subtitle: `کد بالینی: ${topic.code || "H01"}`,
      badge: "حوزه سلامت",
      icon: "Stethoscope",
      raw: topic,
    })),
    ...followedHashtags.map((tag) => ({
      id: tag.hashtag_id || tag.id,
      type: "hashtag" as const,
      title: `#${tag.display_name?.replace(/^#/, "") || tag.name || "هشتگ"}`,
      subtitle: "برچسب تجربه و سبک زندگی",
      badge: "هشتگ",
      icon: "Hash",
      raw: tag,
    })),
  ];

  const filteredItems = allItems.filter((item) => {
    if (activeTab === "all") return true;
    if (activeTab === "doctors") return item.type === "doctor";
    if (activeTab === "communities") return item.type === "community";
    if (activeTab === "topics") return item.type === "topic";
    if (activeTab === "hashtags") return item.type === "hashtag";
    return true;
  });

  const totalCount = allItems.length;

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Screen Header ── */}
      <SettingsHeader title="دنبال‌شده‌ها" onBack={() => navigation.goBack()} />

      {/* ── Filter Tabs ── */}
      <View style={styles.tabsContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScrollContent}
          data={[
            { key: "all" as FilterTab, label: "همه موارد", count: totalCount },
            { key: "doctors" as FilterTab, label: "پزشکان", count: followedDoctors.length },
            { key: "communities" as FilterTab, label: "کانون‌ها", count: joinedCommunities.length },
            { key: "topics" as FilterTab, label: "حوزه‌های سلامت", count: followedTopics.length },
            { key: "hashtags" as FilterTab, label: "هشتگ‌ها", count: followedHashtags.length },
          ]}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => {
            const active = activeTab === item.key;
            return (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setActiveTab(item.key);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <AppText
                  variant="captionMd"
                  weight={active ? "bold" : "medium"}
                  style={{ color: active ? theme.colors.text.inverse : theme.colors.text.secondary }}
                >
                  {item.label} ({toPersianDigits(item.count)})
                </AppText>
              </Pressable>
            );
          }}
        />
      </View>

      {/* ── Content List ── */}
      {loading ? (
        <LoadingState message="در حال دریافت فهرست دنبال‌شده‌ها..." />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => `${item.type}-${item.id}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.action.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <AppIcon name="UserCheck" size={32} color={theme.colors.action.primary} />
              </View>
              <AppText variant="bodyMd" weight="bold" color="primary" style={styles.emptyTitle}>
                موردی در این بخش یافت نشد
              </AppText>
              <AppText variant="captionSm" color="secondary" style={styles.emptySubtitle}>
                شما می‌توانید پزشکان، کانون‌های سلامت، حوزه‌ها و هشتگ‌های مورد علاقه خود را دنبال کنید تا در فید و صفحه پروفایل مدیریت شوند.
              </AppText>
              <View style={styles.emptyCtaWrap}>
                <Button
                  title="کاوش پزشکان و جوامع سلامت"
                  variant="secondary"
                  size="md"
                  fullWidth
                  leftIcon="Compass"
                  onPress={() => {
                    navigationRef.navigate(Routes.Root.Community, {
                      screen: Routes.Community.Discovery,
                    });
                  }}
                  style={{ marginTop: 12 }}
                />
              </View>
            </View>
          }
          renderItem={({ item }) => {
            return (
              <View style={styles.itemCard}>
                <Pressable
                  onPress={() => {
                    if (item.type === "doctor") navigateToDoctor(item.id);
                    else if (item.type === "community") navigateToCommunity(item.id);
                    else if (item.type === "topic") navigateToTopic(item.id, item.title);
                    else if (item.type === "hashtag") navigateToHashtag(item.raw?.slug || item.id, item.title);
                  }}
                  style={styles.itemMainPressable}
                >
                  <View style={styles.avatarWrap}>
                    <AppIcon
                      name={item.icon as any}
                      size={20}
                      color={theme.colors.action.primary}
                    />
                  </View>

                  <View style={styles.itemInfo}>
                    <View style={styles.titleRow}>
                      <AppText variant="bodySm" weight="bold" color="primary" numberOfLines={1}>
                        {item.title}
                      </AppText>
                      {item.type === "doctor" && (
                        <AppIcon name="CheckCircle2" size={14} color={theme.colors.action.primary} />
                      )}
                      {item.badge && (
                        <View style={styles.badgeWrap}>
                          <AppText variant="captionSm" color="tertiary">
                            {item.badge}
                          </AppText>
                        </View>
                      )}
                    </View>

                    <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                      {item.subtitle}
                    </AppText>
                  </View>
                </Pressable>

                <View style={styles.actionCol}>
                  <Button
                    title={item.type === "community" ? "ترک کانون" : "لغو دنبال‌کردن"}
                    variant="ghost"
                    size="sm"
                    onPress={() => {
                      if (item.type === "doctor") handleUnfollowDoctor(item.id, item.title);
                      else if (item.type === "community") handleLeaveCommunity(item.id, item.title);
                      else if (item.type === "topic") handleUnfollowTopic(item.id, item.title);
                      else if (item.type === "hashtag") handleUnfollowHashtag(item.id, item.title);
                    }}
                  />
                </View>
              </View>
            );
          }}
        />
      )}
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    tabsContainer: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    tabsScrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    tabPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    tabPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    listContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.sm + 2,
    },
    itemCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(0, 0, 0, 0.05)",
    },
    itemMainPressable: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flex: 1,
    },
    avatarWrap: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
    },
    itemInfo: {
      flex: 1,
      marginRight: theme.spacing.sm + 2,
      gap: theme.spacing.xxs,
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    badgeWrap: {
      paddingHorizontal: theme.spacing.xs + 2,
      paddingVertical: 1,
      borderRadius: theme.radius.xs + 2,
      backgroundColor: theme.colors.background.sunken,
    },
    actionCol: {
      marginLeft: theme.spacing.xs,
    },
    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.xxl,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      marginTop: theme.spacing.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    emptyIconCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.md,
    },
    emptyTitle: {
      textAlign: "center",
      marginBottom: theme.spacing.xs + 2,
    },
    emptySubtitle: {
      textAlign: "center",
      lineHeight: 18,
    },
    emptyCtaWrap: {
      width: "100%",
      marginTop: theme.spacing.sm,
    },
  });
}
