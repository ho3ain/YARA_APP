import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Screen } from "@/src/components/layout/Screen";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import {
  communityApi,
} from "@/src/lib/api/endpoints/community";
import { FeedOnboardingSheet } from "../components/FeedOnboardingSheet";
import { CommunityPostCard, type PostCardItem } from "../components/CommunityPostCard";

type FeedTab = "for_you" | "following" | "latest";

export function CommunityFeedScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [activeTab, setActiveTab] = useState<FeedTab>("for_you");
  const [posts, setPosts] = useState<PostCardItem[]>([]);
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

  const handleUpdatePost = (updated: PostCardItem) => {
    setPosts((prev) => prev.map((p) => (p.post_id === updated.post_id ? updated : p)));
  };

  const handleHidePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.post_id !== postId));
  };

  return (
    <Screen>
      {/* ── Top Bar Header ── */}
      <View style={styles.topHeader}>
        <AppText variant="headingLg" style={styles.headerTitle}>
          Community
        </AppText>
        <TouchableOpacity
          onPress={() => navigation.navigate(Routes.Community.Preferences)}
          style={styles.settingsBtn}
        >
          <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
            ⚙ علایق فید
          </AppText>
        </TouchableOpacity>
      </View>

      {/* ── 3 Main Feed Tabs ── */}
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

      {/* ── Explore Groups / Trending Hashtags Carousel ── */}
      {trendingTags.length > 0 && (
        <View style={styles.tagsCarouselContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagsCarousel}>
            <View style={styles.exploreChip}>
              <AppText variant="captionMd" style={styles.exploreChipText}>
                🔍 کاوش موضوعات (Explore Groups)
              </AppText>
            </View>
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
                  #{tag.display_name.replace(/^#/, "")}
                </AppText>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ── Main Feed Content ── */}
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
                message="به‌زودی جدیدترین مطالب و تصاویر منتخب نمایش داده خواهند شد."
              />
            )
          }
          renderItem={({ item }) => (
            <CommunityPostCard
              post={item}
              onPostUpdated={handleUpdatePost}
              onHidePost={handleHidePost}
            />
          )}
        />
      )}

      {/* ── Floating Action Button (Write a post) ── */}
      <TouchableOpacity
        style={styles.fabButton}
        onPress={() => navigation.navigate(Routes.Community.CreatePost, { communityId: "global" })}
      >
        <AppText variant="labelLg" style={{ color: "#ffffff" }}>
          ✏️
        </AppText>
        <AppText variant="labelMd" style={styles.fabText}>
          ایجاد مطلب (Write a post)
        </AppText>
      </TouchableOpacity>

      {/* ── First-time Onboarding Sheet ── */}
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
      paddingTop: 12,
      paddingBottom: 8,
    },
    headerTitle: {
      fontWeight: "800",
      color: theme.colors.text.primary,
    },
    settingsBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tabBar: {
      flexDirection: "row",
      backgroundColor: theme.colors.background.secondary,
      marginHorizontal: 16,
      borderRadius: 10,
      padding: 3,
      marginBottom: 8,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 8,
      alignItems: "center",
      borderRadius: 8,
    },
    activeTabButton: {
      backgroundColor: theme.colors.background.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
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
      borderColor: theme.colors.border.secondary,
      marginBottom: 8,
    },
    tagsCarousel: {
      paddingHorizontal: 16,
      gap: 8,
      alignItems: "center",
    },
    exploreChip: {
      backgroundColor: "#fef3c7",
      borderWidth: 1,
      borderColor: "#fde68a",
      borderRadius: 18,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    exploreChipText: {
      color: "#92400e",
      fontWeight: "700",
    },
    trendingChip: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: 18,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    listContainer: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 80,
    },
    fabButton: {
      position: "absolute",
      bottom: 24,
      right: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "#1c1917",
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 28,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 6,
    },
    fabText: {
      color: "#ffffff",
      fontWeight: "700",
    },
  });
}
