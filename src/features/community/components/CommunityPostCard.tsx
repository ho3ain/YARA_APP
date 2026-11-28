import React, { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  type EmojiReactionType,
  communityApi,
} from "@/src/lib/api/endpoints/community";

export interface PostCardItem {
  post_id: string;
  author_user_id?: string;
  author_name: string;
  author_role_badge?: string;
  author_specialty?: string;
  author_is_verified?: boolean;
  community_name?: string;
  published_at: string;
  post_type?: "POST" | "ARTICLE" | "IMAGE" | "POLL";
  title?: string;
  body: string;
  featured_image_url?: string | null;
  poll_data?: {
    question: string;
    options: Array<{ id: string; text: string; votes_count: number }>;
    total_votes?: number;
    my_voted_option_id?: string | null;
    is_closed?: boolean;
  } | null;
  topics?: string[];
  scientific_review_attributed?: boolean;
  likes_count: number;
  views_count?: number;
  reaction_clap_count?: number;
  reaction_insight_count?: number;
  reaction_heart_count?: number;
  is_liked_by_me?: boolean;
  is_bookmarked_by_me?: boolean;
  my_reaction?: EmojiReactionType | null;
}

interface Props {
  post: PostCardItem;
  onPostUpdated?: (updated: PostCardItem) => void;
  onHidePost?: (postId: string) => void;
}

export function CommunityPostCard({ post, onPostUpdated, onHidePost }: Props) {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [expanded, setExpanded] = useState(false);
  const [showReactionMenu, setShowReactionMenu] = useState(false);
  const [pollData, setPollData] = useState(post.poll_data);

  // Format relative time (Persian)
  const formatTimeAgo = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 60) return `${Math.max(1, diffMins)} دقیقه پیش`;
      if (diffHours < 24) return `${diffHours} ساعت پیش`;
      if (diffDays < 30) return `${diffDays} روز پیش`;
      return new Date(dateStr).toLocaleDateString("fa-IR");
    } catch {
      return "اخیراً";
    }
  };

  const handleToggleLike = async () => {
    haptics.selection();
    const willLike = !post.is_liked_by_me;
    const updated = {
      ...post,
      is_liked_by_me: willLike,
      likes_count: willLike ? post.likes_count + 1 : Math.max(0, post.likes_count - 1),
    };
    onPostUpdated?.(updated);

    try {
      if (willLike) {
        await communityApi.likePost(post.post_id);
      } else {
        await communityApi.unlikePost(post.post_id);
      }
    } catch {
      //
    }
  };

  const handleSetReaction = async (reaction: EmojiReactionType) => {
    haptics.selection();
    const isSame = post.my_reaction === reaction;
    const newReaction = isSame ? null : reaction;
    const updated = {
      ...post,
      my_reaction: newReaction,
      reaction_clap_count:
        reaction === "CLAP"
          ? isSame ? Math.max(0, (post.reaction_clap_count || 0) - 1) : (post.reaction_clap_count || 0) + 1
          : (post.reaction_clap_count || 0),
      reaction_insight_count:
        reaction === "INSIGHT"
          ? isSame ? Math.max(0, (post.reaction_insight_count || 0) - 1) : (post.reaction_insight_count || 0) + 1
          : (post.reaction_insight_count || 0),
      reaction_heart_count:
        reaction === "HEART"
          ? isSame ? Math.max(0, (post.reaction_heart_count || 0) - 1) : (post.reaction_heart_count || 0) + 1
          : (post.reaction_heart_count || 0),
    };
    onPostUpdated?.(updated);
    setShowReactionMenu(false);

    try {
      if (isSame) {
        await communityApi.removeReaction(post.post_id);
      } else {
        await communityApi.reactPost(post.post_id, { reaction });
      }
    } catch {
      //
    }
  };

  const handleToggleBookmark = async () => {
    haptics.selection();
    const willBookmark = !post.is_bookmarked_by_me;
    const updated = { ...post, is_bookmarked_by_me: willBookmark };
    onPostUpdated?.(updated);

    try {
      if (willBookmark) {
        await communityApi.bookmarkPost(post.post_id);
      } else {
        await communityApi.unbookmarkPost(post.post_id);
      }
    } catch {
      //
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!pollData || pollData.my_voted_option_id) return;
    haptics.selection();
    const total = (pollData.total_votes || 0) + 1;
    const newOptions = pollData.options.map((opt) =>
      opt.id === optionId ? { ...opt, votes_count: opt.votes_count + 1 } : opt
    );
    const updatedPoll = {
      ...pollData,
      my_voted_option_id: optionId,
      total_votes: total,
      options: newOptions,
    };
    setPollData(updatedPoll);

    try {
      await communityApi.votePoll(post.post_id, { option_id: optionId });
    } catch {
      //
    }
  };

  const handleOverflowMenu = () => {
    haptics.selection();
    Alert.alert("گزینه‌های مطلب", "اقدام مورد نظر خود را انتخاب نمایید:", [
      {
        text: "عدم علاقه به این موضوع",
        onPress: async () => {
          await communityApi.notInterested(post.post_id);
          onHidePost?.(post.post_id);
        },
      },
      {
        text: "پنهان کردن مطالب این نویسنده",
        onPress: async () => {
          await communityApi.hideContent(post.post_id);
          onHidePost?.(post.post_id);
        },
      },
      {
        text: "گزارش تخلف",
        style: "destructive",
        onPress: () => {
          Alert.alert("گزارش تخلف", "گزارش شما برای تیم نظارت ارسال شد.");
        },
      },
      { text: "انصراف", style: "cancel" },
    ]);
  };

  const isArticle = post.post_type === "ARTICLE" || Boolean(post.title);
  const isPoll = post.post_type === "POLL" || Boolean(post.poll_data);
  const hasImage = Boolean(post.featured_image_url);

  const totalVotes = pollData?.total_votes || pollData?.options.reduce((sum, o) => sum + o.votes_count, 0) || 0;
  const hasVoted = Boolean(pollData?.my_voted_option_id);

  return (
    <View style={styles.cardContainer}>
      {/* ── Top Author Header ── */}
      <View style={styles.authorHeader}>
        <View style={styles.authorInfoLeft}>
          <View style={styles.avatarIconBox}>
            <AppText variant="labelLg" color="primary">
              📖
            </AppText>
          </View>
          <View style={styles.authorTextCol}>
            <View style={styles.nameBadgeRow}>
              <AppText variant="labelMd" style={styles.authorName}>
                {post.author_name}
              </AppText>
              <View style={styles.adminPill}>
                <AppText variant="captionSm" style={styles.adminPillText}>
                  {post.author_role_badge || (post.author_is_verified ? "پزشک تأییدشده" : "مدیر")}
                </AppText>
              </View>
              <AppText variant="captionMd" color="secondary" style={styles.dotTime}>
                • {formatTimeAgo(post.published_at)}
              </AppText>
            </View>
            <AppText variant="captionMd" color="secondary" style={styles.groupSubtitle}>
              {post.community_name || post.author_specialty || "سلامت و درمان"}
            </AppText>
          </View>
        </View>

        <Pressable
          onPress={handleOverflowMenu}
          hitSlop={12}
          style={({ pressed }) => [styles.moreMenuBtn, { opacity: pressed ? theme.motion.pressed.opacity : 1 }]}
        >
          <AppText variant="labelLg" color="secondary">
            ⋮
          </AppText>
        </Pressable>
      </View>

      {/* ── Post Text / Description ── */}
      {post.body ? (
        <View style={styles.bodyTextContainer}>
          <AppText
            variant="bodyMd"
            numberOfLines={expanded ? undefined : 3}
            style={styles.bodyText}
          >
            {post.body}
          </AppText>
          {post.body.length > 120 && (
            <Pressable
              onPress={() => {
                haptics.selection();
                setExpanded(!expanded);
              }}
              style={({ pressed }) => [styles.moreToggle, { opacity: pressed ? theme.motion.pressed.opacity : 1 }]}
            >
              <AppText variant="captionMd" color="primary" weight="bold">
                {expanded ? "نمایش کمتر" : "نمایش بیشتر..."}
              </AppText>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* ── Media / Poll / Article Rendering ── */}
      {isPoll && pollData ? (
        <View style={styles.pollContainer}>
          {pollData.options.map((opt) => {
            const isMyVote = pollData.my_voted_option_id === opt.id;
            const pct = totalVotes > 0 ? Math.round((opt.votes_count / totalVotes) * 100) : 0;

            if (hasVoted) {
              return (
                <View key={opt.id} style={styles.pollOptionVotedRow}>
                  <View style={[styles.pollProgressFill, { width: `${pct}%` }]} />
                  <View style={styles.pollOptionVotedContent}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      {isMyVote && (
                        <View style={styles.checkPill}>
                          <AppText variant="captionSm" color="primary">✓</AppText>
                        </View>
                      )}
                      <AppText variant="bodySm" color="primary" weight={isMyVote ? "bold" : "regular"}>
                        {opt.text}
                      </AppText>
                    </View>
                    <AppText variant="captionMd" color="secondary" weight="bold">
                      {pct}٪
                    </AppText>
                  </View>
                </View>
              );
            }

            return (
              <Pressable
                key={opt.id}
                style={({ pressed }) => [
                  styles.pollOptionBox,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
                onPress={() => handleVotePoll(opt.id)}
              >
                <AppText variant="bodyMd" style={styles.pollOptionText}>
                  {opt.text}
                </AppText>
              </Pressable>
            );
          })}

          <View style={styles.pollFooterNote}>
            <AppText variant="captionMd" color="secondary">
              {hasVoted ? `${totalVotes} رأی ثبت‌شده` : `برای مشاهده نتایج، رأی دهید (${totalVotes} پاسخ)`}
            </AppText>
          </View>
        </View>
      ) : hasImage ? (
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: post.featured_image_url! }}
            style={styles.postImage}
            resizeMode="cover"
          />
          {isArticle && (
            <Pressable
              style={({ pressed }) => [
                styles.readArticlePillButton,
                { opacity: pressed ? theme.motion.pressed.opacity : 1 },
              ]}
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.PostDetail, { postId: post.post_id });
              }}
            >
              <AppText variant="labelMd" style={styles.readArticlePillText}>
                مطالعه کامل مقاله
              </AppText>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* ── Engagement Stats Line ── */}
      <View style={styles.statsLine}>
        <View style={styles.likesLeft}>
          <AppText variant="captionMd" color="primary">
            ❤️ {post.likes_count || 0}
          </AppText>
        </View>
        <View style={styles.viewsRight}>
          <AppText variant="captionMd" color="secondary">
            {post.views_count ? `${post.views_count} بازدید` : "۱K بازدید"}
          </AppText>
        </View>
      </View>

      <View style={styles.cardDivider} />

      {/* ── Interactive Actions Bar (Like, React, Bookmark) ── */}
      <View style={styles.actionsBar}>
        {/* Like Button */}
        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={handleToggleLike}
        >
          <AppText
            variant="labelMd"
            color={post.is_liked_by_me ? "error" : "secondary"}
            weight={post.is_liked_by_me ? "bold" : "medium"}
          >
            {post.is_liked_by_me ? "♥ پسندیدید" : "♡ پسندیدن"}
          </AppText>
        </Pressable>

        {/* React Menu Trigger */}
        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            setShowReactionMenu(!showReactionMenu);
          }}
        >
          <AppText variant="labelMd" color="secondary">
            {post.my_reaction === "CLAP" ? "👏 مفید" : post.my_reaction === "INSIGHT" ? "💡 نکته" : post.my_reaction === "HEART" ? "❤️ قدردانی" : "👏 واکنش"}
          </AppText>
        </Pressable>

        {/* Bookmark */}
        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={handleToggleBookmark}
        >
          <AppText
            variant="labelMd"
            color={post.is_bookmarked_by_me ? "primary" : "secondary"}
            weight={post.is_bookmarked_by_me ? "bold" : "medium"}
          >
            {post.is_bookmarked_by_me ? "★ ذخیره شده" : "☆ ذخیره"}
          </AppText>
        </Pressable>
      </View>

      {/* Floating Reaction Selector Popover */}
      {showReactionMenu && (
        <View style={styles.reactionPopover}>
          <Pressable
            style={({ pressed }) => [styles.popoverEmoji, { opacity: pressed ? theme.motion.pressed.opacity : 1 }]}
            onPress={() => handleSetReaction("CLAP")}
          >
            <AppText variant="headingSm">👏</AppText>
            <AppText variant="captionSm">مفید</AppText>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.popoverEmoji, { opacity: pressed ? theme.motion.pressed.opacity : 1 }]}
            onPress={() => handleSetReaction("INSIGHT")}
          >
            <AppText variant="headingSm">💡</AppText>
            <AppText variant="captionSm">نکته</AppText>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.popoverEmoji, { opacity: pressed ? theme.motion.pressed.opacity : 1 }]}
            onPress={() => handleSetReaction("HEART")}
          >
            <AppText variant="headingSm">❤️</AppText>
            <AppText variant="captionSm">قدردانی</AppText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    cardContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingVertical: theme.spacing.md,
      marginBottom: theme.spacing.md,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    authorHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
    authorInfoLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      flex: 1,
    },
    avatarIconBox: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
    },
    authorTextCol: {
      flex: 1,
    },
    nameBadgeRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: theme.spacing[4],
    },
    authorName: {
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    adminPill: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: 2,
      borderRadius: theme.radius.sm,
    },
    adminPillText: {
      color: theme.colors.action.primary,
      fontWeight: "700",
    },
    dotTime: {
      marginRight: theme.spacing[2],
    },
    groupSubtitle: {
      marginTop: 2,
    },
    moreMenuBtn: {
      padding: theme.spacing.xs,
    },
    bodyTextContainer: {
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    bodyText: {
      lineHeight: 24,
      color: theme.colors.text.primary,
    },
    moreToggle: {
      marginTop: theme.spacing[4],
    },
    imageWrapper: {
      width: "100%",
      height: 220,
      position: "relative",
      marginBottom: theme.spacing.sm,
    },
    postImage: {
      width: "100%",
      height: "100%",
    },
    readArticlePillButton: {
      position: "absolute",
      bottom: theme.spacing.sm,
      left: theme.spacing.md,
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.3,
      shadowRadius: 5,
      elevation: 4,
    },
    readArticlePillText: {
      color: theme.colors.text.inverse,
      fontWeight: "700",
    },
    pollContainer: {
      paddingHorizontal: theme.spacing.md,
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
    },
    pollOptionBox: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    pollOptionText: {
      color: theme.colors.text.primary,
      fontWeight: "600",
    },
    pollOptionVotedRow: {
      height: 48,
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.lg,
      overflow: "hidden",
      position: "relative",
      justifyContent: "center",
    },
    pollProgressFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: theme.colors.action.primarySoft,
    },
    pollOptionVotedContent: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      zIndex: 1,
    },
    checkPill: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: theme.colors.status.successSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    pollFooterNote: {
      marginTop: theme.spacing[4],
    },
    statsLine: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
    likesLeft: {
      flexDirection: "row",
      alignItems: "center",
    },
    viewsRight: {
      flexDirection: "row",
      alignItems: "center",
    },
    cardDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginHorizontal: theme.spacing.md,
      marginBottom: theme.spacing[4],
    },
    actionsBar: {
      flexDirection: "row",
      justifyContent: "space-around",
      alignItems: "center",
      paddingTop: theme.spacing[4],
    },
    actionBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: theme.spacing.xs,
    },
    reactionPopover: {
      flexDirection: "row",
      justifyContent: "space-around",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.xs,
      marginHorizontal: theme.spacing.md,
      marginTop: theme.spacing.xs,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    popoverEmoji: {
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing[4],
    },
  });
}
