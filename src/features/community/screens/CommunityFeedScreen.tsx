import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  Alert,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import {
  communityApi,
  type EmojiReactionType,
} from "@/src/lib/api/endpoints/community";
import { FeedOnboardingSheet } from "../components/FeedOnboardingSheet";

type FeedTab = "for_you" | "following" | "latest";

export function CommunityFeedScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [activeTab, setActiveTab] = useState<FeedTab>("for_you");
  const [posts, setPosts] = useState<any[]>([]);
  const [trendingTags, setTrendingTags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Onboarding modal state
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingData, setOnboardingData] = useState<any>(null);

  const checkOnboardingAndTags = async () => {
    try {
      const [onbRes, tagsRes] = await Promise.all([
        communityApi.getOnboardingData(),
        communityApi.listHashtags({ featured_only: false, limit: 10 }),
      ]);
      setOnboardingData(onbRes.data);
      setTrendingTags(tagsRes.data || []);
      if (onbRes.data && !onbRes.data.has_completed_onboarding) {
        setShowOnboarding(true);
      }
    } catch {
      //
    }
  };

  const loadFeed = useCallback(async () => {
    try {
      setError(null);
      let res;
      if (activeTab === "for_you") {
        res = await communityApi.getForYouFeed();
      } else if (activeTab === "following") {
        res = await communityApi.getFollowingFeed();
      } else {
        res = await communityApi.getLatestFeed();
      }
      setPosts(res.data?.items || []);
    } catch (err: any) {
      setError(err?.message || "دریافت مطالب انجام نشد.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab]);

  useEffect(() => {
    checkOnboardingAndTags();
  }, []);

  useEffect(() => {
    setLoading(true);
    loadFeed();
  }, [loadFeed]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeed();
  };

  const handleToggleLike = async (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.post_id !== postId) return p;
        const willLike = !p.is_liked_by_me;
        return {
          ...p,
          is_liked_by_me: willLike,
          likes_count: willLike ? p.likes_count + 1 : Math.max(0, p.likes_count - 1),
        };
      })
    );
    try {
      const target = posts.find((p) => p.post_id === postId);
      if (target?.is_liked_by_me) {
        await communityApi.unlikePost(postId);
      } else {
        await communityApi.likePost(postId);
      }
    } catch {
      //
    }
  };

  const handleSetReaction = async (postId: string, reaction: EmojiReactionType) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.post_id !== postId) return p;
        const isSame = p.my_reaction === reaction;
        const newReaction = isSame ? null : reaction;
        return {
          ...p,
          my_reaction: newReaction,
          reaction_clap_count:
            reaction === "CLAP"
              ? isSame ? Math.max(0, p.reaction_clap_count - 1) : p.reaction_clap_count + 1
              : p.reaction_clap_count,
          reaction_insight_count:
            reaction === "INSIGHT"
              ? isSame ? Math.max(0, p.reaction_insight_count - 1) : p.reaction_insight_count + 1
              : p.reaction_insight_count,
          reaction_heart_count:
            reaction === "HEART"
              ? isSame ? Math.max(0, p.reaction_heart_count - 1) : p.reaction_heart_count + 1
              : p.reaction_heart_count,
        };
      })
    );
    try {
      await communityApi.reactPost(postId, { reaction });
    } catch {
      //
    }
  };

  const handleToggleBookmark = async (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.post_id !== postId) return p;
        const willBm = !p.is_bookmarked_by_me;
        return {
          ...p,
          is_bookmarked_by_me: willBm,
          bookmarks_count: willBm ? p.bookmarks_count + 1 : Math.max(0, p.bookmarks_count - 1),
        };
      })
    );
    try {
      const target = posts.find((p) => p.post_id === postId);
      if (target?.is_bookmarked_by_me) {
        await communityApi.unbookmarkPost(postId);
      } else {
        await communityApi.bookmarkPost(postId);
      }
    } catch {
      //
    }
  };

  const handleOverflowAction = (post: any) => {
    Alert.alert(
      "مدیریت نمایش مطلب",
      "گزینه مورد نظر خود را انتخاب فرمایید:",
      [
        {
          text: "عدم علاقه به این موضوع (Not Interested)",
          onPress: async () => {
            await communityApi.notInterested(post.post_id);
            setPosts((prev) => prev.filter((p) => p.post_id !== post.post_id));
          },
        },
        {
          text: "پنهان کردن مطالب این نویسنده (Hide)",
          onPress: async () => {
            await communityApi.hideContent(post.post_id);
            setPosts((prev) => prev.filter((p) => p.post_id !== post.post_id));
          },
        },
        {
          text: "گزارش تخلف محتوا (Report)",
          style: "destructive",
          onPress: () => {
            Alert.alert("ثبت گزارش", "گزارش شما برای تیم نظارت علمی یارا ارسال شد.");
          },
        },
        { text: "انصراف", style: "cancel" },
      ]
    );
  };

  return (
    <Screen>
      {/* Top Header with title, settings button */}
      <View style={styles.topHeader}>
        <AppText variant="headingMd" style={styles.headerTitle}>
          فید جامعه سلامت یارا
        </AppText>
        <TouchableOpacity
          onPress={() => navigation.navigate(Routes.Community.Preferences)}
          style={styles.settingsBtn}
        >
          <AppText variant="labelSm" style={{ color: theme.colors.action.primary }}>
            ⚙ علایق فید
          </AppText>
        </TouchableOpacity>
      </View>

      {/* 3 Main Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "for_you" && styles.activeTabButton]}
          onPress={() => setActiveTab("for_you")}
        >
          <AppText variant="labelMd" style={activeTab === "for_you" ? styles.activeTabText : styles.tabText}>
            برای شما
          </AppText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === "following" && styles.activeTabButton]}
          onPress={() => setActiveTab("following")}
        >
          <AppText variant="labelMd" style={activeTab === "following" ? styles.activeTabText : styles.tabText}>
            دنبال‌شده‌ها
          </AppText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === "latest" && styles.activeTabButton]}
          onPress={() => setActiveTab("latest")}
        >
          <AppText variant="labelMd" style={activeTab === "latest" ? styles.activeTabText : styles.tabText}>
            جدیدترین
          </AppText>
        </TouchableOpacity>
      </View>

      {/* Hashtag Discovery Carousel */}
      {trendingTags.length > 0 && (
        <View style={styles.tagsCarouselContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagsCarousel}>
            {trendingTags.map((tag) => (
              <TouchableOpacity
                key={tag.hashtag_id}
                style={styles.trendingChip}
                onPress={() =>
                  navigation.navigate(Routes.Community.HashtagDetail, {
                    slug: tag.slug || tag.canonical_name,
                  })
                }
              >
                <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
                  {tag.display_name}
                </AppText>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadFeed} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.post_id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            activeTab === "following" ? (
              <EmptyState
                title="هنوز هیچ پزشک یا موضوعی را دنبال نکرده‌اید"
                message="از تب «برای شما» یا بخش هشتگ‌های منتخب موضوعات و پزشکان مورد علاقه خود را دنبال کنید."
              />
            ) : (
              <EmptyState
                title="محتوایی یافت نشد"
                message="به‌زودی جدیدترین مطالب منتشر شده نمایش داده خواهند شد."
              />
            )
          }
          renderItem={({ item }) => (
            <Card style={styles.postCard}>
              {/* Author & Attribution Header */}
              <View style={styles.authorRow}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <AppText variant="labelMd" style={{ fontWeight: "700" }}>
                      {item.author_name}
                    </AppText>
                    {item.author_is_verified && (
                      <AppText variant="captionMd" style={{ color: theme.colors.action.primary }}>
                        ✓
                      </AppText>
                    )}
                  </View>
                  <AppText variant="captionMd" color="secondary">
                    {item.author_specialty || "متخصص سلامت"} • {new Date(item.published_at).toLocaleDateString("fa-IR")}
                  </AppText>
                </View>

                {item.scientific_review_attributed && (
                  <Chip label="داوری علمی شده" />
                )}

                <TouchableOpacity onPress={() => handleOverflowAction(item)} style={{ padding: 4 }}>
                  <AppText variant="labelLg" color="secondary">
                    ⋮
                  </AppText>
                </TouchableOpacity>
              </View>

              {/* Title & Body */}
              {item.title ? (
                <AppText variant="headingSm" style={styles.postTitle}>
                  {item.title}
                </AppText>
              ) : null}

              <AppText variant="bodySm" numberOfLines={4} style={styles.postBody}>
                {item.body}
              </AppText>

              {/* Topics / Hashtags */}
              {item.topics && item.topics.length > 0 && (
                <View style={styles.postTagsRow}>
                  {item.topics.map((t: string, idx: number) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() =>
                        navigation.navigate(Routes.Community.HashtagDetail, {
                          slug: t.replace(/^#/, ""),
                        })
                      }
                    >
                      <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
                        #{t.replace(/^#/, "")}{" "}
                      </AppText>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Spacer size={12} />
              <View style={styles.divider} />
              <Spacer size={8} />

              {/* Interactions Bar: Reactions, Like, Bookmark */}
              <View style={styles.interactionBar}>
                <View style={styles.reactionsRow}>
                  <TouchableOpacity
                    style={[styles.reactBtn, item.my_reaction === "CLAP" && styles.activeReactBtn]}
                    onPress={() => handleSetReaction(item.post_id, "CLAP")}
                  >
                    <AppText variant="captionMd">👏 {item.reaction_clap_count}</AppText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.reactBtn, item.my_reaction === "INSIGHT" && styles.activeReactBtn]}
                    onPress={() => handleSetReaction(item.post_id, "INSIGHT")}
                  >
                    <AppText variant="captionMd">💡 {item.reaction_insight_count}</AppText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.reactBtn, item.my_reaction === "HEART" && styles.activeReactBtn]}
                    onPress={() => handleSetReaction(item.post_id, "HEART")}
                  >
                    <AppText variant="captionMd">❤️ {item.reaction_heart_count}</AppText>
                  </TouchableOpacity>
                </View>

                <View style={styles.actionsRight}>
                  <TouchableOpacity
                    style={[styles.iconAction, item.is_liked_by_me && styles.activeIconAction]}
                    onPress={() => handleToggleLike(item.post_id)}
                  >
                    <AppText variant="labelSm" style={item.is_liked_by_me ? { color: theme.colors.status.error.foreground } : undefined}>
                      {item.is_liked_by_me ? "♥" : "♡"} {item.likes_count}
                    </AppText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.iconAction}
                    onPress={() => handleToggleBookmark(item.post_id)}
                  >
                    <AppText variant="labelSm" style={item.is_bookmarked_by_me ? { color: theme.colors.action.primary } : undefined}>
                      {item.is_bookmarked_by_me ? "★" : "☆"}
                    </AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          )}
        />
      )}

      {/* First-time Onboarding Sheet */}
      <FeedOnboardingSheet
        visible={showOnboarding}
        onboardingData={onboardingData}
        onComplete={() => {
          setShowOnboarding(false);
          loadFeed();
        }}
        onSkip={() => {
          setShowOnboarding(false);
          loadFeed();
        }}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    topHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    headerTitle: {
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    settingsBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 14,
      backgroundColor: theme.colors.background.secondary,
    },
    tabBar: {
      flexDirection: "row",
      backgroundColor: theme.colors.background.secondary,
      marginHorizontal: 16,
      borderRadius: 8,
      padding: 3,
      marginBottom: 8,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 8,
      alignItems: "center",
      borderRadius: 6,
    },
    activeTabButton: {
      backgroundColor: theme.colors.background.surface,
    },
    tabText: {
      color: theme.colors.text.secondary,
    },
    activeTabText: {
      color: theme.colors.action.primary,
      fontWeight: "700",
    },
    tagsCarouselContainer: {
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.primary,
      marginBottom: 8,
    },
    tagsCarousel: {
      paddingHorizontal: 16,
      gap: 8,
    },
    trendingChip: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    listContainer: {
      padding: 16,
      gap: 12,
    },
    postCard: {
      padding: 16,
      marginBottom: 10,
    },
    authorRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 8,
      gap: 8,
    },
    postTitle: {
      fontWeight: "700",
      marginBottom: 6,
    },
    postBody: {
      lineHeight: 22,
      color: theme.colors.text.primary,
    },
    postTagsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      marginTop: 8,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.primary,
    },
    interactionBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    reactionsRow: {
      flexDirection: "row",
      gap: 6,
    },
    reactBtn: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: 14,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    activeReactBtn: {
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    actionsRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    iconAction: {
      padding: 4,
    },
    activeIconAction: {},
  });
}
