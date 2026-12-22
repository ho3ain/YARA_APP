import React, { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from "react-native-reanimated";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  type EmojiReactionType,
  type PollOption,
  communityApi,
} from "@/src/lib/api/endpoints/community";
import { contentApi } from "@/src/lib/api/endpoints/content";
import { v4 as uuidv4 } from "uuid";
import Toast from "react-native-toast-message";
import { toPersianDigits } from "@/src/utils/digits";

export interface PostCardItem {
  post_id: string;
  author_user_id?: string;
  author_name: string;
  author_handle?: string;
  author_avatar_url?: string | null;
  author_role_badge?: string;
  author_specialty?: string;
  author_is_verified?: boolean;
  community_name?: string;
  published_at: string;
  is_edited?: boolean;
  is_sensitive?: boolean;
  sensitive_warning?: string;
  post_type?: "POST" | "ARTICLE" | "IMAGE" | "POLL" | "COMMUNITY_QA" | "PERSONAL_EXPERIENCE";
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
  is_current_version_peer_reviewed?: boolean;
  likes_count: number;
  comments_count?: number;
  shares_count?: number;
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
  isMenuOpen?: boolean;
  onToggleMenu?: (isOpen: boolean) => void;
}

export function formatPersianRelativeTime(dateStr?: string): string {
  if (!dateStr) return "اخیراً";
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    if (isNaN(diffMs) || diffMs < 0) return "هم‌اکنون";

    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 2) return "هم‌اکنون";
    if (diffMins < 60) return `${toPersianDigits(diffMins)} دقیقه پیش`;
    if (diffHours < 24) return `${toPersianDigits(diffHours)} ساعت پیش`;
    if (diffDays < 7) return `${toPersianDigits(diffDays)} روز پیش`;
    const diffWeeks = Math.floor(diffDays / 7);
    if (diffDays < 30) return `${toPersianDigits(diffWeeks)} هفته پیش`;
    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths < 12) return `${toPersianDigits(diffMonths)} ماه پیش`;
    const diffYears = Math.floor(diffDays / 365);
    return `${toPersianDigits(diffYears)} سال پیش`;
  } catch {
    return "اخیراً";
  }
}

export function CommunityPostCard({
  post,
  onPostUpdated,
  onHidePost,
  isMenuOpen: controlledMenuOpen,
  onToggleMenu,
}: Props) {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [expanded, setExpanded] = useState(false);
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const isMenuOpen = controlledMenuOpen !== undefined ? controlledMenuOpen : internalMenuOpen;

  const setIsMenuOpen = (open: boolean) => {
    if (onToggleMenu) {
      onToggleMenu(open);
    } else {
      setInternalMenuOpen(open);
    }
  };

  const [pollData, setPollData] = useState(post.poll_data);

  // Micro-animations for Like & Bookmark
  const likeScale = useSharedValue(1);
  const bookmarkScale = useSharedValue(1);

  const likeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: likeScale.value }],
  }));

  const bookmarkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bookmarkScale.value }],
  }));

  const navigateToAuthorProfile = () => {
    haptics.selection();
    if (post.author_user_id) {
      try {
        navigation.navigate(Routes.Root.Professionals, {
          screen: Routes.Professionals.Profile,
          params: { profileId: post.author_user_id },
        });
      } catch {
        try {
          navigation.navigate(Routes.Professionals.Profile, {
            profileId: post.author_user_id,
          });
        } catch {
          navigation.navigate(Routes.Community.Discovery);
        }
      }
    } else {
      navigation.navigate(Routes.Community.Detail, {
        communityId: "global",
      });
    }
  };

  const handleToggleLike = async () => {
    haptics.toggle();
    const willLike = !post.is_liked_by_me;

    if (willLike) {
      likeScale.value = withSequence(
        withSpring(1.35, { damping: 10, stiffness: 600, mass: 0.35 }),
        withSpring(1.0, { damping: 12, stiffness: 500, mass: 0.35 })
      );
    } else {
      likeScale.value = withSequence(
        withSpring(0.85, { damping: 12, stiffness: 600, mass: 0.35 }),
        withSpring(1.0, { damping: 12, stiffness: 500, mass: 0.35 })
      );
    }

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
      // optimistic update retained
    }
  };

  const handleToggleBookmark = async () => {
    haptics.toggle();
    const willBookmark = !post.is_bookmarked_by_me;

    bookmarkScale.value = withSequence(
      withSpring(1.3, { damping: 10, stiffness: 500, mass: 0.35 }),
      withSpring(1.0, { damping: 12, stiffness: 400, mass: 0.35 })
    );

    const updated = { ...post, is_bookmarked_by_me: willBookmark };
    onPostUpdated?.(updated);

    try {
      if (willBookmark) {
        await communityApi.bookmarkPost(post.post_id);
        await contentApi.save(post.post_id, uuidv4()).catch(() => {});
        Toast.show({
          type: "success",
          text1: "مطلب ذخیره شد",
          text2: "این مطلب در بخش «مطالب ذخیره‌شده» پروفایل شما قرار گرفت.",
        });
      } else {
        await communityApi.unbookmarkPost(post.post_id);
        await contentApi.unsave(post.post_id, uuidv4()).catch(() => {});
        Toast.show({
          type: "info",
          text1: "مطلب دیگر ذخیره نیست",
          text2: "این مطلب از فهرست نشان‌شده‌های شما برداشته شد.",
        });
      }
    } catch {
      // optimistic update retained
    }
  };

  const handleShare = async () => {
    haptics.selection();
    const doctorName = post.author_name || "متخصص سلامت یارا";
    const specialty = post.author_specialty || post.author_role_badge || "پزشک و متخصص سلامت";
    const title = post.title ? `📌 «${post.title}»\n\n` : "";
    const bodyText = post.body.length > 250 ? post.body.slice(0, 250) + "..." : post.body;
    const shareUrl = `https://yara.health/community/p/${post.post_id}`;

    const marketingMessage = [
      `🌿 جامعه سلامت و درمان هوشمند یارا`,
      `────────────────────────`,
      `👨‍⚕️ ${doctorName} | ${specialty}`,
      ``,
      `${title}${bodyText}`,
      ``,
      `💡 مطالعه متن کامل، پرسش از پزشک و نوبت‌دهی آنلاین:`,
      `🔗 ${shareUrl}`,
      `────────────────────────`,
      `📱 نصب رایگان اپلیکیشن یارا: https://yara.health/download`,
    ].join("\n");

    try {
      await Share.share({
        title: post.title || doctorName,
        message: marketingMessage,
      });
      await communityApi.sharePost(post.post_id);
    } catch {
      //
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!pollData) return;
    haptics.selection();

    const prevOptionId = pollData.my_voted_option_id;
    if (prevOptionId === optionId) return; // Same option clicked

    let newTotal = pollData.total_votes || 0;
    if (!prevOptionId) {
      newTotal += 1;
    }

    const newOptions = pollData.options.map((opt: PollOption) => {
      if (opt.id === optionId) {
        return { ...opt, votes_count: opt.votes_count + 1 };
      }
      if (prevOptionId && opt.id === prevOptionId) {
        return { ...opt, votes_count: Math.max(0, opt.votes_count - 1) };
      }
      return opt;
    });

    const updatedPoll = {
      ...pollData,
      my_voted_option_id: optionId,
      total_votes: newTotal,
      options: newOptions,
    };
    setPollData(updatedPoll);

    try {
      await communityApi.votePoll(post.post_id, { option_id: optionId });
    } catch {
      //
    }
  };

  const handleResetPollVote = async () => {
    if (!pollData || !pollData.my_voted_option_id) return;
    haptics.selection();

    const prevOptionId = pollData.my_voted_option_id;
    const newOptions = pollData.options.map((opt: PollOption) =>
      opt.id === prevOptionId ? { ...opt, votes_count: Math.max(0, opt.votes_count - 1) } : opt
    );

    const updatedPoll = {
      ...pollData,
      my_voted_option_id: null as any,
      total_votes: Math.max(0, (pollData.total_votes || 1) - 1),
      options: newOptions,
    };
    setPollData(updatedPoll);
  };

  const isPoll = post.post_type === "POLL" || Boolean(post.poll_data);
  const totalVotes = Math.max(
    1,
    pollData?.total_votes ||
      pollData?.options.reduce((sum: number, o: PollOption) => sum + o.votes_count, 0) ||
      0
  );
  const hasVoted = Boolean(pollData?.my_voted_option_id);
  const relativeTime = formatPersianRelativeTime(post.published_at);
  const handle = post.author_handle || "dr_specialist";
  const isPeerReviewed =
    post.scientific_review_attributed || post.is_current_version_peer_reviewed;

  return (
    <View style={[styles.cardContainer, { zIndex: isMenuOpen ? 100 : 1 }]}>
      {/* ── Subtle Header Section ── */}
      <View style={styles.cardHeader}>
        <View style={styles.authorRow}>
          <Pressable onPress={navigateToAuthorProfile} style={styles.avatarButton}>
            <View style={styles.avatarCircle}>
              {post.author_avatar_url ? (
                <Image
                  source={{ uri: post.author_avatar_url }}
                  style={styles.avatarImg}
                  resizeMode="cover"
                />
              ) : (
                <AppIcon name="User" size={20} color={theme.colors.action.primary} />
              )}
            </View>
          </Pressable>

          <View style={styles.authorMeta}>
            <Pressable onPress={navigateToAuthorProfile} style={styles.nameRow}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {post.author_name}
              </AppText>
              {post.author_is_verified ? (
                <AppIcon name="BadgeCheck" size={15} color="#0284C7" />
              ) : null}
            </Pressable>
            <View style={styles.sublineRow}>
              <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                {post.author_specialty || post.author_role_badge || `@${handle}`}
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                • {relativeTime}
              </AppText>
            </View>
          </View>
        </View>

        {/* Header Right Actions: Peer Review Icon + 3-dots more options menu */}
        <View style={styles.headerRightActions}>
          {isPeerReviewed && (
            <Pressable
              hitSlop={8}
              onPress={() => {
                haptics.notification();
                Toast.show({
                  type: "info",
                  text1: "داوری‌شده توسط هیئت علمی سلامت",
                  text2: "این محتوا توسط پزشکان متخصص و هیئت علمی یارا بازبینی و از نظر شواهد بالینی تأیید شده است.",
                  visibilityTime: 4000,
                });
              }}
              style={({ pressed }) => [
                styles.peerReviewIconButton,
                { opacity: pressed ? 0.6 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="تأییدیه داوری هیئت علمی سلامت"
            >
              <AppIcon name="ShieldCheck" size={18} color="#059669" />
            </Pressable>
          )}

          <View style={styles.moreOptionsWrapper}>
            <Pressable
              hitSlop={8}
              onPress={() => setIsMenuOpen(!isMenuOpen)}
              style={({ pressed }) => [
                styles.moreButton,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <AppIcon name="MoreVertical" size={18} color={theme.colors.text.secondary} />
            </Pressable>

            {isMenuOpen ? (
              <View
                style={[
                  styles.dropdownMenu,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    ...theme.shadows.md,
                  },
                ]}
              >
                <Pressable
                  style={styles.dropdownItem}
                  onPress={() => {
                    setIsMenuOpen(false);
                    handleToggleBookmark();
                  }}
                >
                  <AppIcon
                    name={post.is_bookmarked_by_me ? "BookmarkCheck" : "Bookmark"}
                    size={16}
                    color={post.is_bookmarked_by_me ? theme.colors.action.primary : theme.colors.text.primary}
                    fill={post.is_bookmarked_by_me ? theme.colors.action.primary : "none"}
                  />
                  <AppText variant="bodySm" color="primary">
                    {post.is_bookmarked_by_me ? "حذف از نشان‌شده‌ها" : "نشان کردن مطلب"}
                  </AppText>
                </Pressable>

                <Pressable
                  style={styles.dropdownItem}
                  onPress={() => {
                    setIsMenuOpen(false);
                    handleShare();
                  }}
                >
                  <AppIcon name="Share2" size={16} color={theme.colors.text.primary} />
                  <AppText variant="bodySm" color="primary">
                    اشتراک‌گذاری مطلب
                  </AppText>
                </Pressable>

                <View
                  style={[styles.menuDivider, { backgroundColor: theme.colors.border.secondary }]}
                />

                <Pressable
                  style={styles.dropdownItem}
                  onPress={() => {
                    setIsMenuOpen(false);
                    Alert.alert("مخفی‌سازی", "این پست از فید شما حذف شد.", [
                      { text: "تأیید", onPress: () => onHidePost?.(post.post_id) },
                    ]);
                  }}
                >
                  <AppIcon name="EyeOff" size={16} color={theme.colors.status.warning} />
                  <AppText variant="bodySm" style={{ color: theme.colors.status.warning }}>
                    مخفی کردن این پست
                  </AppText>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {/* ── Card Body Content ── */}
      <View style={styles.cardBody}>
        {/* Sensitive Warning */}
        {post.is_sensitive ? (
          <View style={styles.sensitiveWarningBadge}>
            <AppIcon name="AlertTriangle" size={14} color="#D97706" />
            <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
              {post.sensitive_warning || "محتوای دارای جنبه‌های حساس بالینی"}
            </AppText>
          </View>
        ) : null}

        {/* Post Title with distinct professional spacing */}
        {post.title ? (
          <AppText
            variant="headingSm"
            weight="bold"
            color="primary"
            style={styles.postTitle}
          >
            {post.title}
          </AppText>
        ) : null}

        {/* Body Text with comfortable line-height and margin from title */}
        <View style={styles.bodyWrapper}>
          <AppText
            variant="bodyMd"
            numberOfLines={expanded ? undefined : 4}
            style={styles.bodyText}
          >
            {post.body}
          </AppText>
          {post.body && post.body.length > 200 ? (
            <Pressable
              onPress={() => setExpanded(!expanded)}
              hitSlop={6}
              style={styles.expandToggle}
            >
              <AppText variant="captionMd" weight="bold" style={styles.expandToggleText}>
                {expanded ? "بستن متن" : "مشاهده کامل مطلب"}
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {/* ── Redesigned Poll with 100% RTL, animated bars & percentages ── */}
        {isPoll && pollData ? (
          <View style={styles.pollContainer}>
            <View style={styles.pollQuestionRow}>
              <View style={styles.pollQuestionBadge}>
                <AppIcon name="BarChart2" size={15} color={theme.colors.action.primary} />
                <AppText variant="captionSm" weight="bold" color="action">
                  نظرسنجی سلامت
                </AppText>
              </View>
              <AppText variant="bodyMd" weight="bold" color="primary" style={styles.pollQuestionText}>
                {pollData.question}
              </AppText>
            </View>

            <View style={styles.pollOptionsList}>
              {pollData.options.map((opt) => {
                const isSelected = pollData.my_voted_option_id === opt.id;
                const votes = opt.votes_count || 0;
                const pct = Math.round((votes / totalVotes) * 100);

                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleVotePoll(opt.id)}
                    style={({ pressed }) => [
                      styles.pollOptionBox,
                      isSelected && styles.pollOptionBoxSelected,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    {/* Background Progress Fill Bar */}
                    {hasVoted ? (
                      <View
                        style={[
                          styles.pollFillBar,
                          {
                            width: `${pct}%`,
                            backgroundColor: isSelected
                              ? "rgba(13, 148, 136, 0.20)"
                              : "rgba(13, 148, 136, 0.08)",
                          },
                        ]}
                      />
                    ) : null}

                    {/* Content Row: Text on the RIGHT, Percentage & Selected Badge on the LEFT */}
                    <View style={styles.pollOptionContentRow}>
                      {/* 1. RIGHT: Option Text */}
                      <View style={styles.pollOptionTextRight}>
                        <AppText
                          variant="bodySm"
                          weight={isSelected ? "bold" : "medium"}
                          color="primary"
                          style={{
                            color: isSelected
                              ? theme.colors.action.primary
                              : theme.colors.text.primary,
                          }}
                        >
                          {opt.text}
                        </AppText>
                      </View>

                      {/* 2. LEFT: Selected Indicator + Percentage */}
                      <View style={styles.pollOptionLeftGroup}>
                        {isSelected && (
                          <View style={styles.myChoiceBadge}>
                            <AppIcon name="Check" size={11} color="#FFFFFF" strokeWidth={3} />
                            <AppText variant="captionSm" weight="bold" style={styles.myChoiceBadgeText}>
                              انتخاب شما
                            </AppText>
                          </View>
                        )}

                        {hasVoted && (
                          <AppText
                            variant="labelMd"
                            weight="bold"
                            style={{
                              color: isSelected
                                ? theme.colors.action.primary
                                : theme.colors.text.secondary,
                            }}
                          >
                            {toPersianDigits(pct)}٪
                          </AppText>
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Poll Footer Row: Total Votes on Right, Re-Vote Button on Left */}
            <View style={styles.pollFooterRow}>
              <View style={styles.pollFooterRight}>
                <AppIcon name="Users" size={14} color={theme.colors.text.tertiary} />
                <AppText variant="captionSm" color="tertiary">
                  {toPersianDigits(totalVotes)} رأی ثبت‌شده
                </AppText>
              </View>

              {hasVoted && (
                <Pressable
                  onPress={handleResetPollVote}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.revoteButton,
                    { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                  ]}
                >
                  <AppIcon name="RotateCcw" size={13} color={theme.colors.action.primary} />
                  <AppText variant="captionSm" weight="bold" color="action">
                    پاسخ مجدد / تغییر رأی
                  </AppText>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}

        {/* ── Featured Image ── */}
        {post.featured_image_url ? (
          <View style={styles.imageFrame}>
            <Image
              source={{ uri: post.featured_image_url }}
              style={styles.postImg}
              resizeMode="cover"
            />
          </View>
        ) : null}

        {/* ── Topic Badges (Hashtags with proper top margin) ── */}
        {post.topics && post.topics.length > 0 ? (
          <View style={styles.topicsRow}>
            {post.topics.map((t, idx) => (
              <Pressable
                key={idx}
                onPress={() => {
                  haptics.selection();
                  navigation.navigate(Routes.Community.HashtagDetail, {
                    slug: t.replace(/^#/, ""),
                  });
                }}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.topicPill,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <AppText variant="bodySm" weight="medium" style={styles.topicLabel}>
                  #{t.replace(/^#/, "")}
                </AppText>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {/* ── Subtle Footer Action Bar ── */}
      <View style={styles.cardFooter}>
        <View style={styles.actionGroupRight}>
          {/* Like Button with Solid Fill when Active */}
          <Pressable hitSlop={8} onPress={handleToggleLike} style={styles.actionBtn}>
            <Animated.View style={likeAnimatedStyle}>
              <AppIcon
                name="Heart"
                size={20}
                color={post.is_liked_by_me ? "#EF4444" : theme.colors.text.secondary}
                fill={post.is_liked_by_me ? "#EF4444" : "none"}
              />
            </Animated.View>
            <AppText
              variant="labelMd"
              weight={post.is_liked_by_me ? "bold" : "medium"}
              style={{
                color: post.is_liked_by_me ? "#EF4444" : theme.colors.text.secondary,
              }}
            >
              {toPersianDigits(post.likes_count || 0)}
            </AppText>
          </Pressable>

          {/* Bookmark Button with Solid Fill when Active */}
          <Pressable hitSlop={8} onPress={handleToggleBookmark} style={styles.actionBtn}>
            <Animated.View style={bookmarkAnimatedStyle}>
              <AppIcon
                name="Bookmark"
                size={20}
                color={post.is_bookmarked_by_me ? theme.colors.action.primary : theme.colors.text.secondary}
                fill={post.is_bookmarked_by_me ? theme.colors.action.primary : "none"}
              />
            </Animated.View>
          </Pressable>
        </View>

        {/* Share Button */}
        <Pressable hitSlop={8} onPress={handleShare} style={styles.actionBtn}>
          <AppIcon name="Share2" size={19} color={theme.colors.text.secondary} />
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  const subtleHeaderBg = theme.isDark ? theme.colors.background.elevated : "#FAF9F6";
  const subtleBorderColor = theme.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(23, 74, 70, 0.07)";
  const subtleDividerColor = theme.isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(23, 74, 70, 0.05)";

  return StyleSheet.create({
    cardContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: subtleBorderColor,
      marginBottom: theme.spacing.md,
      marginHorizontal: 0,
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    cardHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: subtleHeaderBg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderColor: subtleDividerColor,
      position: "relative",
    },
    authorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    avatarButton: {
      borderRadius: theme.radius.pill,
    },
    avatarCircle: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primaryFaint,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },
    avatarImg: {
      width: 38,
      height: 38,
      borderRadius: 19,
    },
    authorMeta: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    nameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    sublineRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      flexWrap: "wrap",
    },
    headerRightActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    peerReviewIconButton: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.isDark ? "rgba(5, 150, 105, 0.15)" : "#ECFDF5",
      justifyContent: "center",
      alignItems: "center",
    },
    moreOptionsWrapper: {
      position: "relative",
      zIndex: 200,
    },
    moreButton: {
      width: 30,
      height: 30,
      borderRadius: theme.radius.pill,
      justifyContent: "center",
      alignItems: "center",
    },
    dropdownMenu: {
      position: "absolute",
      top: 34,
      left: 0,
      minWidth: 165,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      paddingVertical: 4,
      zIndex: 9999,
      elevation: 20,
    },
    dropdownItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    menuDivider: {
      height: 1,
      marginVertical: 4,
      marginHorizontal: 8,
    },
    cardBody: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
    },
    peerReviewBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#DCFCE7",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.radius.sm,
      alignSelf: "flex-end",
      marginBottom: theme.spacing.xs,
    },
    sensitiveWarningBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#FEF3C7",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.radius.sm,
      alignSelf: "flex-end",
      marginBottom: theme.spacing.xs,
    },
    postTitle: {
      textAlign: "right",
      lineHeight: 28,
      marginBottom: 8,
    },
    bodyWrapper: {
      marginTop: 2,
    },
    bodyText: {
      textAlign: "right",
      lineHeight: 26,
      color: theme.colors.text.primary,
      fontSize: 14,
    },
    expandToggle: {
      marginTop: 6,
      alignSelf: "flex-end",
    },
    expandToggleText: {
      color: "#0284C7",
    },
    pollContainer: {
      marginTop: theme.spacing.md,
      padding: 14,
      backgroundColor: theme.isDark ? "rgba(255, 255, 255, 0.03)" : "#F8FAFC",
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    pollQuestionRow: {
      marginBottom: 12,
      gap: 6,
    },
    pollQuestionBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-end",
      backgroundColor: theme.colors.action.primaryFaint,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    pollQuestionText: {
      textAlign: "right",
      lineHeight: 24,
      marginTop: 2,
    },
    pollOptionsList: {
      gap: 10,
    },
    pollOptionBox: {
      minHeight: 48,
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      borderWidth: 1.2,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      position: "relative",
      justifyContent: "center",
      paddingVertical: 8,
    },
    pollOptionBoxSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.isDark ? "rgba(13, 148, 136, 0.08)" : "#F0FDFA",
    },
    pollFillBar: {
      position: "absolute",
      right: 0,
      top: 0,
      bottom: 0,
      borderRadius: 10,
    },
    pollOptionContentRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 14,
      zIndex: 2,
    },
    pollOptionTextRight: {
      flex: 1,
      alignItems: "flex-end",
      marginLeft: 12,
    },
    pollOptionLeftGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    myChoiceBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    myChoiceBadgeText: {
      color: "#FFFFFF",
      fontSize: 11,
    },
    pollFooterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 12,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    pollFooterRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    revoteButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 6,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    imageFrame: {
      marginTop: theme.spacing.md,
      borderRadius: theme.radius.md,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    postImg: {
      width: "100%",
      height: 195,
    },
    topicsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
      marginTop: theme.spacing.md,
      paddingTop: 4,
    },
    topicPill: {
      paddingVertical: 2,
      paddingHorizontal: 2,
    },
    topicLabel: {
      color: "#0284C7",
      fontSize: 13.5,
      fontWeight: "600",
    },
    cardFooter: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: subtleHeaderBg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderColor: subtleDividerColor,
    },
    actionGroupRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 16,
    },
    actionBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
  });
}
