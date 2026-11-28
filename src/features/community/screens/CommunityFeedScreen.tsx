import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import { communityApi } from "@/src/lib/api/endpoints/community";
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
    } catch {
      setError("دریافت مطالب انجام نشد.");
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
    <Screen scrollable={false}>
      {/* ── Top Bar Header ── */}
      <Header
        title="جامعه سلامت یارا"
        showBack={false}
        trailing={
          <Pressable
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Community.Preferences);
            }}
            style={({ pressed }) => ({
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: theme.spacing[4],
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.action.primaryFaint,
              opacity: pressed ? theme.motion.pressed.opacity : 1,
            })}
          >
            <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
              ⚙ علایق فید
            </AppText>
          </Pressable>
        }
      />

      {/* ── 3 Main Feed Tabs ── */}
      <View style={styles.tabBar}>
        <Pressable
          style={({ pressed }) => [
            styles.tabButton,
            activeTab === "for_you" && styles.activeTabButton,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            setActiveTab("for_you");
          }}
        >
          <AppText
            variant="labelMd"
            color={activeTab === "for_you" ? "primary" : "secondary"}
            weight={activeTab === "for_you" ? "bold" : "regular"}
          >
            برای شما
          </AppText>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.tabButton,
            activeTab === "following" && styles.activeTabButton,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            setActiveTab("following");
          }}
        >
          <AppText
            variant="labelMd"
            color={activeTab === "following" ? "primary" : "secondary"}
            weight={activeTab === "following" ? "bold" : "regular"}
          >
            دنبال‌شده‌ها
          </AppText>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.tabButton,
            activeTab === "latest" && styles.activeTabButton,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            setActiveTab("latest");
          }}
        >
          <AppText
            variant="labelMd"
            color={activeTab === "latest" ? "primary" : "secondary"}
            weight={activeTab === "latest" ? "bold" : "regular"}
          >
            جدیدترین
          </AppText>
        </Pressable>
      </View>

      {/* ── Explore Groups / Trending Hashtags Carousel ── */}
      {trendingTags.length > 0 && (
        <View style={styles.tagsCarouselContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagsCarousel}>
            <View style={styles.exploreChip}>
              <AppText variant="captionMd" style={styles.exploreChipText}>
                🔍 موضوعات برتر
              </AppText>
            </View>
            {trendingTags.map((tag) => (
              <Pressable
                key={tag.hashtag_id}
                style={({ pressed }) => [
                  styles.trendingChip,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
                onPress={() => {
                  haptics.selection();
                  navigation.navigate(Routes.Community.HashtagDetail, {
                    slug: tag.slug || tag.canonical_name,
                  });
                }}
              >
                <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
                  #{tag.display_name.replace(/^#/, "")}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ── Main Feed Content ── */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={loadFeed} />
        ) : (
          <FlatList
            data={posts}
            keyExtractor={(item) => item.post_id}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
            showsVerticalScrollIndicator={false}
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
      </View>

      {/* ── Floating Action Button (Write a post) ── */}
      <Pressable
        style={({ pressed }) => [
          styles.fabButton,
          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
        ]}
        onPress={() => {
          haptics.selection();
          navigation.navigate(Routes.Community.CreatePost, { communityId: "global" });
        }}
      >
        <AppText variant="labelLg" style={{ color: theme.colors.text.inverse }}>
          ✏️
        </AppText>
        <AppText variant="labelMd" style={styles.fabText}>
          ثبت مطلب جدید
        </AppText>
      </Pressable>

      <FeedOnboardingSheet
        visible={showOnboarding}
        onboardingData={onboardingData}
        onComplete={() => setShowOnboarding(false)}
        onSkip={() => setShowOnboarding(false)}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    tabBar: {
      flexDirection: "row",
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tabButton: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
      alignItems: "center",
      borderBottomWidth: 2,
      borderColor: "transparent",
    },
    activeTabButton: {
      borderColor: theme.colors.action.primary,
    },
    tagsCarouselContainer: {
      backgroundColor: theme.colors.background.surface,
      paddingVertical: theme.spacing.xs,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tagsCarousel: {
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xs,
    },
    exploreChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing[4],
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.tinted,
    },
    exploreChipText: {
      color: theme.colors.text.secondary,
      fontWeight: "600",
    },
    trendingChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing[4],
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    listContainer: {
      paddingTop: theme.spacing.md,
      paddingBottom: 90,
    },
    fabButton: {
      position: "absolute",
      bottom: 24,
      left: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.pill,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 5,
    },
    fabText: {
      color: theme.colors.text.inverse,
      fontWeight: "700",
    },
  });
}
