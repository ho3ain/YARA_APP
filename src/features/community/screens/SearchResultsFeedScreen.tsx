import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type CommunityPost,
} from "@/src/lib/api/endpoints/community";
import {
  CommunityPostCard,
  type PostCardItem,
} from "../components/CommunityPostCard";
import { toPersianDigits } from "@/src/utils/digits";

type ContentFilter = "all" | "articles" | "questions" | "experiences" | "peer_reviewed";

export function SearchResultsFeedScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const styles = makeStyles(theme);

  const query = route.params?.query || "";
  const topicId = route.params?.topicId || "";
  const topicTitle = route.params?.topicTitle || "";
  const hashtag = route.params?.hashtag || "";
  const hashtagTitle = route.params?.hashtagTitle || (hashtag ? `#${hashtag.replace(/^#/, "")}` : "");

  const [activeFilter, setActiveFilter] = useState<ContentFilter>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [posts, setPosts] = useState<PostCardItem[]>([]);

  // Compute screen title
  const screenTitle = query
    ? `نتایج: "${query}"`
    : topicTitle
    ? topicTitle
    : hashtagTitle
    ? hashtagTitle
    : "نتایج جستجو";

  const loadFeed = useCallback(async () => {
    try {
      let rawItems: any[] = [];

      if (query) {
        // Universal search or discovery feed search
        const searchRes = await communityApi.searchUniversal({
          q: query,
          type: "posts",
          limit: 30,
        }).catch(() => null);

        if (searchRes?.data?.articles && searchRes.data.articles.length > 0) {
          rawItems = [
            ...(searchRes.data.articles || []),
            ...(searchRes.data.questions || []),
            ...(searchRes.data.experiences || []),
          ];
        } else {
          const discRes = await communityApi.getDiscoveryFeed({ limit: 30 }).catch(() => null);
          rawItems = discRes?.data?.items || [];
        }
      } else if (topicId) {
        // Topic feed
        const topicRes = await communityApi.getTopicFeed(topicId).catch(() => null);
        rawItems = topicRes?.data?.items || [];
        if (rawItems.length === 0) {
          const discRes = await communityApi.getDiscoveryFeed({ topic_id: topicId, limit: 30 }).catch(() => null);
          rawItems = discRes?.data?.items || [];
        }
      } else if (hashtag) {
        // Hashtag feed
        const cleanSlug = hashtag.replace(/^#/, "");
        const hashRes = await communityApi.getHashtagFeed(cleanSlug).catch(() => null);
        rawItems = hashRes?.data?.items || [];
      } else {
        const latestRes = await communityApi.getLatestFeed({ limit: 30 }).catch(() => null);
        rawItems = latestRes?.data?.items || [];
      }

      // Map raw items to canonical PostCardItem format and sort chronologically
      const formattedPosts: PostCardItem[] = rawItems.map((item: any, idx: number) => ({
        post_id: item.id || item.post_id || `res_post_${idx}`,
        title: item.title || item.snippet || "مطلب سلامت یارا",
        body: item.body || item.snippet || item.summary || "",
        post_type: item.post_type || (item.entityType === "question" ? "COMMUNITY_QA" : item.entityType === "patient_experience" ? "PERSONAL_EXPERIENCE" : "ARTICLE"),
        community_name: item.specialty || item.author?.specialty_title || "کانون سلامت یارا",
        topics: item.topics || [topicTitle || "سلامت عمومی"],
        published_at: item.created_at || item.published_at || new Date().toISOString(),
        author_user_id: item.author_id || item.author?.id || "doc_1",
        author_name: item.author_name || item.author?.name || "متخصص سلامت یارا",
        author_handle: item.author_handle || "yara_expert",
        author_specialty: item.author_specialty || item.author?.specialty_title || "پزشک متخصص بالینی",
        author_is_verified: item.author_is_verified ?? item.author?.is_verified_doctor ?? true,
        author_avatar_url: item.author_avatar_url || item.author?.avatar_url || null,
        likes_count: item.likes_count ?? item.metrics?.likes_count ?? 12,
        comments_count: item.comments_count ?? item.metrics?.comments_count ?? 4,
        shares_count: item.shares_count ?? 2,
        views_count: item.views_count ?? 48,
        is_liked_by_me: item.is_liked ?? false,
        is_bookmarked_by_me: item.is_bookmarked ?? false,
        is_current_version_peer_reviewed: item.is_peer_reviewed ?? item.scientific_review_attributed ?? item.is_current_version_peer_reviewed ?? true,
        poll_data: item.poll_data || null,
      }));

      // Sort newest first (Chronological feed)
      formattedPosts.sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());

      setPosts(formattedPosts);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, topicId, topicTitle, hashtag]);

  useEffect(() => {
    setLoading(true);
    loadFeed();
  }, [loadFeed]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeed();
  };

  const handlePostUpdated = (updated: PostCardItem) => {
    setPosts((prev) => prev.map((p) => (p.post_id === updated.post_id ? updated : p)));
  };

  const handleHidePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.post_id !== postId));
  };

  // Filter posts based on activeFilter
  const filteredPosts = posts.filter((p) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "articles") return p.post_type === "ARTICLE";
    if (activeFilter === "questions") return p.post_type === "COMMUNITY_QA";
    if (activeFilter === "experiences") return p.post_type === "PERSONAL_EXPERIENCE";
    if (activeFilter === "peer_reviewed") return p.is_current_version_peer_reviewed;
    return true;
  });

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Screen Header ── */}
      <SettingsHeader title={screenTitle} onBack={() => navigation.goBack()} />

      {/* ── Quick Filter Tabs Bar ── */}
      <View style={styles.filtersBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersScrollContent}
          data={[
            { key: "all" as ContentFilter, label: "همه مطالب" },
            { key: "peer_reviewed" as ContentFilter, label: "داوری‌شده بالینی" },
            { key: "articles" as ContentFilter, label: "مقالات علمی" },
            { key: "questions" as ContentFilter, label: "پرسش و پاسخ" },
            { key: "experiences" as ContentFilter, label: "تجربیات" },
          ]}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => {
            const active = activeFilter === item.key;
            return (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setActiveFilter(item.key);
                }}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <AppText
                  variant="captionMd"
                  weight={active ? "bold" : "medium"}
                  style={{ color: active ? theme.colors.text.inverse : theme.colors.text.secondary }}
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          }}
        />
      </View>

      {/* ── Results Info Bar ── */}
      <View style={styles.infoSummaryRow}>
        <AppText variant="captionSm" color="tertiary">
          نمایش به ترتیب جدیدترین مطالب ({toPersianDigits(filteredPosts.length)} مورد)
        </AppText>
      </View>

      {/* ── Main Chronological Posts Feed ── */}
      {loading ? (
        <LoadingState message="در حال بارگذاری مطالب..." />
      ) : (
        <FlatList
          data={filteredPosts}
          keyExtractor={(item) => item.post_id}
          contentContainerStyle={styles.feedScrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.action.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <EmptyState
                icon="Search"
                title="مطلبی یافت نشد"
                message="برای این موضوع یا عبارت هنوز پستی منتشر نشده است. می‌توانید دسته‌بندی‌های دیگر را کاوش کنید."
                actionTitle="مشاهده سایر حوزه‌های سلامت"
                onAction={() => navigation.navigate(Routes.Community.Taxonomy)}
              />
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.postCardWrapper}>
              <CommunityPostCard
                post={item}
                onPostUpdated={handlePostUpdated}
                onHidePost={handleHidePost}
              />
            </View>
          )}
        />
      )}
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    filtersBar: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    filtersScrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    filterPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    filterPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    infoSummaryRow: {
      flexDirection: "row-reverse",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.sunken,
    },
    feedScrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing["4xl"],
    },
    postCardWrapper: {
      marginBottom: theme.spacing.md + 2,
    },
    emptyWrap: {
      marginTop: theme.spacing["4xl"],
    },
  });
}
