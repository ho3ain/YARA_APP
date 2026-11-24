import React, { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import {
  type EmojiReactionType,
  communityApi,
} from "@/src/lib/api/endpoints/community";

export interface PostCardItem {
  post_id: string;
  author_user_id?: string;
  author_name: string;
  author_role_badge?: string; // e.g. "Admin", "پزشک", "متخصص قلب"
  author_specialty?: string;
  author_is_verified?: boolean;
  community_name?: string; // e.g. "تصویر روز یارا", "Health & Treatment"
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
    const willBm = !post.is_bookmarked_by_me;
    const updated = {
      ...post,
      is_bookmarked_by_me: willBm,
    };
    onPostUpdated?.(updated);

    try {
      if (willBm) {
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
    Alert.alert("گزینه‌های مطلب", "اقدام مورد نظر خود را انتخاب نمایید:", [
      {
        text: "عدم علاقه به این موضوع (Not Interested)",
        onPress: async () => {
          await communityApi.notInterested(post.post_id);
          onHidePost?.(post.post_id);
        },
      },
      {
        text: "پنهان کردن مطالب این نویسنده (Hide)",
        onPress: async () => {
          await communityApi.hideContent(post.post_id);
          onHidePost?.(post.post_id);
        },
      },
      {
        text: "گزارش تخلف (Report)",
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

  // Poll total votes
  const totalVotes = pollData?.total_votes || pollData?.options.reduce((sum, o) => sum + o.votes_count, 0) || 0;
  const hasVoted = Boolean(pollData?.my_voted_option_id);

  return (
    <View style={styles.cardContainer}>
      {/* ── Top Author Header ── */}
      <View style={styles.authorHeader}>
        <View style={styles.authorInfoLeft}>
          <View style={styles.avatarIconBox}>
            <AppText variant="labelLg" style={{ color: "#d97706" }}>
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
                  {post.author_role_badge || (post.author_is_verified ? "پزشک تأییدشده" : "Admin")}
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

        <TouchableOpacity onPress={handleOverflowMenu} hitSlop={12} style={styles.moreMenuBtn}>
          <AppText variant="labelLg" color="secondary">
            ⋮
          </AppText>
        </TouchableOpacity>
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
            <TouchableOpacity onPress={() => setExpanded(!expanded)} style={styles.moreToggle}>
              <AppText variant="captionMd" style={styles.moreToggleText}>
                {expanded ? "کمتر" : "بیشتر (more)"}
              </AppText>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {/* ── Media / Poll / Article Rendering ── */}
      {isPoll && pollData ? (
        <View style={styles.pollContainer}>
          {pollData.options.map((opt) => {
            const isSelected = pollData.my_voted_option_id === opt.id;
            const pct = totalVotes > 0 ? Math.round((opt.votes_count / totalVotes) * 100) : 0;

            if (hasVoted) {
              return (
                <View key={opt.id} style={styles.pollOptionVotedRow}>
                  {/* Background progress fill */}
                  <View style={[styles.pollProgressFill, { width: `${pct}%` }]} />
                  <View style={styles.pollOptionVotedContent}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <AppText variant="bodySm" style={{ color: theme.colors.text.primary, fontWeight: "600" }}>
                        {opt.text}
                      </AppText>
                      {isSelected && (
                        <View style={styles.checkPill}>
                          <AppText variant="captionSm" style={{ color: "#166534", fontWeight: "700" }}>
                            ✓
                          </AppText>
                        </View>
                      )}
                    </View>
                    <AppText variant="labelSm" style={{ color: theme.colors.text.primary, fontWeight: "700" }}>
                      {pct}%
                    </AppText>
                  </View>
                </View>
              );
            }

            return (
              <TouchableOpacity
                key={opt.id}
                style={styles.pollOptionBox}
                onPress={() => handleVotePoll(opt.id)}
              >
                <AppText variant="bodyMd" style={styles.pollOptionText}>
                  {opt.text}
                </AppText>
              </TouchableOpacity>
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
            <TouchableOpacity
              style={styles.readArticlePillButton}
              onPress={() =>
                navigation.navigate(Routes.Community.PostDetail, { postId: post.post_id })
              }
            >
              <AppText variant="labelMd" style={styles.readArticlePillText}>
                مطالعه کامل مقاله (Read full article)
              </AppText>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {/* ── Engagement Stats Line (Left: ❤️ Count, Right: Views) ── */}
      <View style={styles.statsLine}>
        <View style={styles.likesLeft}>
          <AppText variant="captionMd" style={{ color: "#ef4444" }}>
            ❤️ {post.likes_count || 0}
          </AppText>
        </View>
        <View style={styles.viewsRight}>
          <AppText variant="captionMd" color="secondary">
            {post.views_count ? `${post.views_count >= 1000 ? (post.views_count / 1000).toFixed(1) + 'K' : post.views_count} بازدید` : "۱K views"}
          </AppText>
        </View>
      </View>

      <View style={styles.cardDivider} />

      {/* ── Interactive Actions Bar (Like, React, Bookmark, Share) ── */}
      <View style={styles.actionsBar}>
        {/* Like Button */}
        <TouchableOpacity style={styles.actionBtn} onPress={handleToggleLike}>
          <AppText
            variant="labelMd"
            style={[styles.actionBtnText, post.is_liked_by_me && { color: "#ef4444", fontWeight: "700" }]}
          >
            {post.is_liked_by_me ? "♥ پسندیدید" : "♡ Like"}
          </AppText>
        </TouchableOpacity>

        {/* React Menu Trigger */}
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => setShowReactionMenu(!showReactionMenu)}
        >
          <AppText variant="labelMd" style={styles.actionBtnText}>
            {post.my_reaction === "CLAP" ? "👏 مفید" : post.my_reaction === "INSIGHT" ? "💡 نکته" : post.my_reaction === "HEART" ? "❤️ قدردانی" : "👏 واکنش"}
          </AppText>
        </TouchableOpacity>

        {/* Bookmark */}
        <TouchableOpacity style={styles.actionBtn} onPress={handleToggleBookmark}>
          <AppText
            variant="labelMd"
            style={[styles.actionBtnText, post.is_bookmarked_by_me && { color: theme.colors.action.primary, fontWeight: "700" }]}
          >
            {post.is_bookmarked_by_me ? "★ ذخیره شده" : "☆ ذخیره"}
          </AppText>
        </TouchableOpacity>
      </View>

      {/* Floating Reaction Selector Popover */}
      {showReactionMenu && (
        <View style={styles.reactionPopover}>
          <TouchableOpacity style={styles.popoverEmoji} onPress={() => handleSetReaction("CLAP")}>
            <AppText variant="headingSm">👏</AppText>
            <AppText variant="captionSm">مفید</AppText>
          </TouchableOpacity>
          <TouchableOpacity style={styles.popoverEmoji} onPress={() => handleSetReaction("INSIGHT")}>
            <AppText variant="headingSm">💡</AppText>
            <AppText variant="captionSm">نکته</AppText>
          </TouchableOpacity>
          <TouchableOpacity style={styles.popoverEmoji} onPress={() => handleSetReaction("HEART")}>
            <AppText variant="headingSm">❤️</AppText>
            <AppText variant="captionSm">قدردانی</AppText>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    cardContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingTop: 16,
      paddingBottom: 10,
      marginBottom: 16,
      overflow: "hidden",
    },
    authorHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      paddingHorizontal: 16,
      marginBottom: 10,
    },
    authorInfoLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    avatarIconBox: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: "#fef3c7",
      alignItems: "center",
      justifyContent: "center",
    },
    authorTextCol: {
      flex: 1,
      gap: 2,
    },
    nameBadgeRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 6,
    },
    authorName: {
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    adminPill: {
      backgroundColor: "#f3f4f6",
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderWidth: 1,
      borderColor: "#e5e7eb",
    },
    adminPillText: {
      color: "#374151",
      fontWeight: "600",
    },
    dotTime: {
      fontSize: 12,
    },
    groupSubtitle: {
      fontSize: 13,
      fontWeight: "500",
    },
    moreMenuBtn: {
      padding: 4,
    },
    bodyTextContainer: {
      paddingHorizontal: 16,
      marginBottom: 12,
    },
    bodyText: {
      lineHeight: 24,
      color: theme.colors.text.primary,
    },
    moreToggle: {
      marginTop: 4,
    },
    moreToggleText: {
      color: theme.colors.text.secondary,
      fontWeight: "600",
    },
    imageWrapper: {
      width: "100%",
      position: "relative",
      marginBottom: 12,
    },
    postImage: {
      width: "100%",
      height: 280,
      backgroundColor: "#e5e7eb",
    },
    readArticlePillButton: {
      position: "absolute",
      bottom: 16,
      alignSelf: "center",
      backgroundColor: "#1c1917",
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 24,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.3,
      shadowRadius: 5,
      elevation: 4,
    },
    readArticlePillText: {
      color: "#ffffff",
      fontWeight: "700",
    },
    pollContainer: {
      paddingHorizontal: 16,
      gap: 8,
      marginBottom: 12,
    },
    pollOptionBox: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: "#222222",
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    pollOptionText: {
      color: theme.colors.text.primary,
      fontWeight: "600",
    },
    pollOptionVotedRow: {
      height: 48,
      backgroundColor: "#f3f4f6",
      borderRadius: 12,
      overflow: "hidden",
      position: "relative",
      justifyContent: "center",
    },
    pollProgressFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: "#e5e7eb",
    },
    pollOptionVotedContent: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      zIndex: 1,
    },
    checkPill: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#dcfce7",
      alignItems: "center",
      justifyContent: "center",
    },
    pollFooterNote: {
      marginTop: 4,
    },
    statsLine: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      marginBottom: 8,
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
      marginHorizontal: 16,
      marginBottom: 4,
    },
    actionsBar: {
      flexDirection: "row",
      justifyContent: "space-around",
      alignItems: "center",
      paddingTop: 4,
    },
    actionBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 8,
    },
    actionBtnText: {
      color: theme.colors.text.secondary,
      fontWeight: "600",
    },
    reactionPopover: {
      flexDirection: "row",
      justifyContent: "space-around",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: 16,
      padding: 8,
      marginHorizontal: 16,
      marginTop: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    popoverEmoji: {
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
  });
}
