import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import {
  communityApi,
  type CommunityPost,
  type EmojiReactionType,
  type PollData,
} from "@/src/lib/api/endpoints/community";
import { toPersianDigits } from "@/src/utils/digits";

type FeedTab = "for_you" | "following" | "knowledge_hub";

export function CommunityFeedScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [activeTab, setActiveTab] = useState<FeedTab>("for_you");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("همه");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const specialties = ["همه", "قلب و عروق", "غدد و متابولیسم", "کودکان", "پوست و مو", "داروسازی"];

  const loadFeed = useCallback(async () => {
    try {
      setError(null);
      let res;
      if (activeTab === "knowledge_hub") {
        res = await communityApi.getKnowledgeHub({
          specialty: selectedSpecialty !== "همه" ? selectedSpecialty : undefined,
        });
      } else {
        res = await communityApi.getHomeFeed({ tab: activeTab });
      }
      setPosts(res.data?.items || []);
    } catch (err: any) {
      setError(err?.message || "دریافت مطالب انجام نشد.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, selectedSpecialty]);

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
        const willLike = !p.has_liked;
        return {
          ...p,
          has_liked: willLike,
          likes_count: willLike ? p.likes_count + 1 : Math.max(0, p.likes_count - 1),
        };
      })
    );
    try {
      const target = posts.find((p) => p.post_id === postId);
      if (target?.has_liked) {
        await communityApi.unlikePost(postId);
      } else {
        await communityApi.likePost(postId);
      }
    } catch {
      // Rollback silently on network failure
    }
  };

  const handleToggleReaction = async (postId: string, reaction: EmojiReactionType) => {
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
              ? isSame
                ? Math.max(0, p.reaction_clap_count - 1)
                : p.reaction_clap_count + 1
              : p.reaction_clap_count,
          reaction_insight_count:
            reaction === "INSIGHT"
              ? isSame
                ? Math.max(0, p.reaction_insight_count - 1)
                : p.reaction_insight_count + 1
              : p.reaction_insight_count,
          reaction_heart_count:
            reaction === "HEART"
              ? isSame
                ? Math.max(0, p.reaction_heart_count - 1)
                : p.reaction_heart_count + 1
              : p.reaction_heart_count,
        };
      })
    );
    try {
      const target = posts.find((p) => p.post_id === postId);
      if (target?.my_reaction === reaction) {
        await communityApi.removeReaction(postId);
      } else {
        await communityApi.reactPost(postId, { reaction });
      }
    } catch {
      // Silent error fallback
    }
  };

  const handleToggleBookmark = async (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.post_id !== postId) return p;
        const willBookmark = !p.has_bookmarked;
        return {
          ...p,
          has_bookmarked: willBookmark,
          bookmarks_count: willBookmark ? p.bookmarks_count + 1 : Math.max(0, p.bookmarks_count - 1),
        };
      })
    );
    try {
      const target = posts.find((p) => p.post_id === postId);
      if (target?.has_bookmarked) {
        await communityApi.unbookmarkPost(postId);
      } else {
        await communityApi.bookmarkPost(postId);
      }
    } catch {
      // Fallback
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.post_id !== postId || !p.poll_data) return p;
        const updatedOptions = p.poll_data.options.map((opt) => {
          if (opt.id === optionId) {
            return { ...opt, votes_count: opt.votes_count + 1 };
          }
          if (opt.id === p.poll_data?.my_voted_option_id) {
            return { ...opt, votes_count: Math.max(0, opt.votes_count - 1) };
          }
          return opt;
        });
        const totalVotes = updatedOptions.reduce((acc, curr) => acc + curr.votes_count, 0);
        return {
          ...p,
          poll_data: {
            ...p.poll_data,
            options: updatedOptions,
            total_votes: totalVotes,
            my_voted_option_id: optionId,
          },
        };
      })
    );
    try {
      await communityApi.votePoll(postId, { option_id: optionId });
    } catch {
      // Fallback
    }
  };

  const navigateToAuthorProfile = (authorUserId: string) => {
    navigation.navigate(Routes.Root.Professionals, {
      screen: Routes.Professionals.Profile,
      params: { profileId: authorUserId },
    });
  };

  const navigateToPostDetail = (post: CommunityPost) => {
    navigation.navigate(Routes.Community.PostDetail, { postId: post.post_id });
  };

  const renderPostCard = ({ item }: { item: CommunityPost }) => {
    const isArticle = item.post_type === "ARTICLE";
    const isPoll = item.post_type === "POLL";
    const isImagePost = item.post_type === "IMAGE";
    const authorName = `${item.title_prefix || "دکتر"} ${item.first_name || ""} ${item.last_name || ""}`.trim();

    return (
      <View
        style={[
          styles.postCard,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
            ...theme.shadows.xs,
          },
        ]}
      >
        {/* Author Header Row */}
        <View style={styles.authorHeaderRow}>
          <Pressable
            onPress={() => navigateToAuthorProfile(item.author_user_id)}
            style={styles.authorPressable}
          >
            <View style={[styles.authorAvatarCircle, { backgroundColor: theme.colors.action.primarySoft }]}>
              <AppIcon name="User" size={18} color={theme.colors.action.primary} />
            </View>
            <View style={styles.authorTextCol}>
              <View style={styles.authorNameBadgeRow}>
                <AppText variant="labelSm" weight="bold" color="primary">
                  {authorName}
                </AppText>
                <AppIcon name="BadgeCheck" size={14} color={theme.colors.action.primary} />
              </View>
              <AppText variant="captionSm" color="tertiary">
                {`${item.specialty || "متخصص سلامت"} · ۲ ساعت پیش`}
              </AppText>
            </View>
          </Pressable>

          {isArticle && (
            <View style={[styles.articleTypePill, { backgroundColor: theme.colors.action.primarySoft }]}>
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                مقاله علمی
              </AppText>
            </View>
          )}
        </View>

        {/* Featured Image for Articles / Image Posts */}
        {(item.featured_image_url || (item.media_keys && item.media_keys.length > 0)) && (
          <Pressable onPress={() => navigateToPostDetail(item)}>
            <Image
              source={{ uri: item.featured_image_url || item.media_keys?.[0] }}
              style={styles.postFeaturedImage}
              resizeMode="cover"
            />
          </Pressable>
        )}

        {/* Content Body */}
        <Pressable onPress={() => navigateToPostDetail(item)} style={styles.contentBodyWrap}>
          {item.title ? (
            <AppText variant="headingSm" weight="bold" color="primary" align="right" style={styles.postTitle}>
              {item.title}
            </AppText>
          ) : null}

          <AppText
            variant="bodySm"
            color="secondary"
            align="right"
            numberOfLines={isArticle ? 3 : 4}
            style={styles.postExcerpt}
          >
            {item.summary || item.body}
          </AppText>
        </Pressable>

        {/* Scientific Review Attribution Badge if Reviewed */}
        {isArticle && item.scientific_review?.status === "COMPLETED" && (
          <View style={[styles.reviewedBadgeRow, { backgroundColor: theme.colors.background.tinted }]}>
            <AppIcon name="ShieldCheck" size={16} color={theme.colors.status.success} />
            <AppText variant="captionSm" style={{ color: theme.colors.status.success }}>
              {`بازبینی علمی توسط ${item.scientific_review.reviewer_name || "متخصص همکار"} (${item.scientific_review.reviewer_specialty || "پزشک متخصص"})`}
            </AppText>
          </View>
        )}

        {/* Interactive Poll Component */}
        {isPoll && item.poll_data && (
          <View style={styles.pollWrap}>
            <AppText variant="bodySm" weight="bold" align="right" color="primary" style={{ marginBottom: 8 }}>
              {item.poll_data.question}
            </AppText>
            {item.poll_data.options.map((opt) => {
              const total = item.poll_data?.total_votes || 1;
              const percent = Math.round((opt.votes_count / (total || 1)) * 100);
              const isSelected = item.poll_data?.my_voted_option_id === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => handleVotePoll(item.post_id, opt.id)}
                  style={[
                    styles.pollOptionBtn,
                    {
                      borderColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                      backgroundColor: isSelected
                        ? theme.colors.action.primarySoft
                        : theme.colors.background.surface,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.pollProgressFill,
                      {
                        width: `${percent}%`,
                        backgroundColor: isSelected
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.tinted,
                      },
                    ]}
                  />
                  <View style={styles.pollOptionContentRow}>
                    <AppText
                      variant="labelSm"
                      weight={isSelected ? "bold" : "medium"}
                      color={isSelected ? "primary" : "secondary"}
                    >
                      {opt.text}
                    </AppText>
                    <AppText variant="captionSm" weight="bold" color="tertiary">
                      {`${toPersianDigits(percent)}٪`}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
            <AppText variant="captionSm" color="tertiary" align="right" style={{ marginTop: 4 }}>
              {`${toPersianDigits(item.poll_data.total_votes || 0)} رأی ثبت‌شده`}
            </AppText>
          </View>
        )}

        {/* Interaction Action Bar: Like, 3 Reactions, Bookmark, Share */}
        <View style={[styles.interactionBar, { borderTopColor: theme.colors.border.subtle }]}>
          {/* Like */}
          <Pressable
            onPress={() => handleToggleLike(item.post_id)}
            style={styles.interactionBtn}
            hitSlop={6}
          >
            <AppIcon
              name={item.has_liked ? "Heart" : "Heart"}
              size={18}
              color={item.has_liked ? "#EF4444" : theme.colors.text.secondary}
            />
            <AppText variant="captionSm" color={item.has_liked ? "error" : "secondary"}>
              {toPersianDigits(item.likes_count || 0)}
            </AppText>
          </Pressable>

          {/* 3 Emoji Reactions */}
          <View style={styles.reactionsGroupRow}>
            {/* 👏 Clap */}
            <Pressable
              onPress={() => handleToggleReaction(item.post_id, "CLAP")}
              style={[
                styles.emojiReactionBtn,
                item.my_reaction === "CLAP" && { backgroundColor: theme.colors.action.primarySoft },
              ]}
              hitSlop={4}
            >
              <AppText variant="captionSm">👏</AppText>
              {item.reaction_clap_count > 0 && (
                <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                  {toPersianDigits(item.reaction_clap_count)}
                </AppText>
              )}
            </Pressable>

            {/* 💡 Insight */}
            <Pressable
              onPress={() => handleToggleReaction(item.post_id, "INSIGHT")}
              style={[
                styles.emojiReactionBtn,
                item.my_reaction === "INSIGHT" && { backgroundColor: theme.colors.action.primarySoft },
              ]}
              hitSlop={4}
            >
              <AppText variant="captionSm">💡</AppText>
              {item.reaction_insight_count > 0 && (
                <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                  {toPersianDigits(item.reaction_insight_count)}
                </AppText>
              )}
            </Pressable>

            {/* ❤️ Heart */}
            <Pressable
              onPress={() => handleToggleReaction(item.post_id, "HEART")}
              style={[
                styles.emojiReactionBtn,
                item.my_reaction === "HEART" && { backgroundColor: theme.colors.action.primarySoft },
              ]}
              hitSlop={4}
            >
              <AppText variant="captionSm">❤️</AppText>
              {item.reaction_heart_count > 0 && (
                <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                  {toPersianDigits(item.reaction_heart_count)}
                </AppText>
              )}
            </Pressable>
          </View>

          {/* Bookmark & Share */}
          <View style={styles.rightActionsRow}>
            <Pressable
              onPress={() => handleToggleBookmark(item.post_id)}
              style={styles.interactionBtn}
              hitSlop={6}
            >
              <AppIcon
                name={item.has_bookmarked ? "BookmarkCheck" : "Bookmark"}
                size={18}
                color={item.has_bookmarked ? theme.colors.action.primary : theme.colors.text.secondary}
              />
            </Pressable>

            <Pressable
              onPress={() => communityApi.sharePost(item.post_id)}
              style={styles.interactionBtn}
              hitSlop={6}
            >
              <AppIcon name="Share2" size={18} color={theme.colors.text.secondary} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Main Navigation Tabs */}
      <View style={[styles.tabsHeaderWrap, { backgroundColor: theme.colors.background.surface }]}>
        <View style={styles.tabButtonsRow}>
          <Pressable
            onPress={() => setActiveTab("for_you")}
            style={[
              styles.tabBtn,
              activeTab === "for_you" && { borderBottomColor: theme.colors.action.primary },
            ]}
          >
            <AppText
              variant="labelSm"
              weight={activeTab === "for_you" ? "bold" : "medium"}
              style={{
                color: activeTab === "for_you" ? theme.colors.action.primary : theme.colors.text.secondary,
              }}
            >
              برای شما
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab("following")}
            style={[
              styles.tabBtn,
              activeTab === "following" && { borderBottomColor: theme.colors.action.primary },
            ]}
          >
            <AppText
              variant="labelSm"
              weight={activeTab === "following" ? "bold" : "medium"}
              style={{
                color: activeTab === "following" ? theme.colors.action.primary : theme.colors.text.secondary,
              }}
            >
              دنبال‌شده‌ها
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab("knowledge_hub")}
            style={[
              styles.tabBtn,
              activeTab === "knowledge_hub" && { borderBottomColor: theme.colors.action.primary },
            ]}
          >
            <AppText
              variant="labelSm"
              weight={activeTab === "knowledge_hub" ? "bold" : "medium"}
              style={{
                color: activeTab === "knowledge_hub" ? theme.colors.action.primary : theme.colors.text.secondary,
              }}
            >
              پایگاه دانش سلامت
            </AppText>
          </Pressable>
        </View>

        {/* Specialty Filter Scroll for Knowledge Hub */}
        {activeTab === "knowledge_hub" && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.specialtyFiltersScroll}
          >
            {specialties.map((spec) => (
              <Chip
                key={spec}
                label={spec}
                selected={selectedSpecialty === spec}
                onPress={() => setSelectedSpecialty(spec)}
                size="sm"
              />
            ))}
          </ScrollView>
        )}
      </View>

      {/* Main Feed Content List */}
      {loading ? (
        <LoadingState message="در حال دریافت تازه‌ترین مطالب سلامت…" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadFeed} />
      ) : posts.length === 0 ? (
        <EmptyState
          title={activeTab === "following" ? "هنوز متخصصی را دنبال نکرده‌اید" : "مطلبی یافت نشد"}
          description={
            activeTab === "following"
              ? "با دنبال‌کردن پزشکان و داروسازان، جدیدترین مقالات و توصیه‌های آن‌ها در این بخش نمایش داده می‌شود."
              : "به زودی مقالات و مطالب آموزشی جدید اضافه خواهد شد."
          }
        />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.post_id}
          renderItem={renderPostCard}
          contentContainerStyle={styles.feedListContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.action.primary}
            />
          }
        />
      )}
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background.app,
    },
    tabsHeaderWrap: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    tabButtonsRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-around",
    },
    tabBtn: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderBottomWidth: 2.5,
      borderBottomColor: "transparent",
      alignItems: "center",
    },
    specialtyFiltersScroll: {
      flexDirection: "row-reverse",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    feedListContent: {
      padding: 16,
      gap: 16,
    },
    postCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    authorHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    authorPressable: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    authorAvatarCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    authorTextCol: {
      gap: 2,
    },
    authorNameBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    articleTypePill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    postFeaturedImage: {
      width: "100%",
      height: 180,
      borderRadius: 14,
    },
    contentBodyWrap: {
      gap: 6,
    },
    postTitle: {
      lineHeight: 24,
    },
    postExcerpt: {
      lineHeight: 22,
    },
    reviewedBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
    },
    pollWrap: {
      gap: 8,
      marginTop: 4,
    },
    pollOptionBtn: {
      borderRadius: 12,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
      position: "relative",
      overflow: "hidden",
      justifyContent: "center",
    },
    pollProgressFill: {
      position: "absolute",
      top: 0,
      bottom: 0,
      right: 0,
      borderRadius: 12,
    },
    pollOptionContentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      zIndex: 2,
    },
    interactionBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 10,
      borderTopWidth: 1,
    },
    interactionBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    reactionsGroupRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    emojiReactionBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 12,
    },
    rightActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
  });
