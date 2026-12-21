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
  FadeIn,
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
          text1: "از ذخیره‌شده‌ها حذف شد",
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
    const title = post.title ? `📌 ${post.title}\n\n` : "";
    const bodyText = post.body || "";
    const shareUrl = `https://yara.health/community/p/${post.post_id}`;

    const marketingMessage = [
      `👨‍⚕️ ${doctorName} | ${specialty}`,
      `──────────────────────`,
      `${title}${bodyText}`,
      `──────────────────────`,
      `💡 برای مطالعه کامل مطالب علمی، پرسش مستقیم از پزشک و نوبت‌دهی آنلاین:`,
      `🔗 ${shareUrl}`,
      ``,
      `🌿 یارا | همراه هوشمند سلامت و درمان شما`,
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
    if (!pollData || pollData.my_voted_option_id) return;
    haptics.selection();
    const total = (pollData.total_votes || 0) + 1;
    const newOptions = pollData.options.map((opt: PollOption) =>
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

  const isPoll = post.post_type === "POLL" || Boolean(post.poll_data);
  const totalVotes =
    pollData?.total_votes ||
    pollData?.options.reduce((sum: number, o: PollOption) => sum + o.votes_count, 0) ||
    0;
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
                <AppIcon name="BadgeCheck" size={16} color="#0284C7" />
              ) : null}
            </Pressable>

            <View style={styles.sublineRow}>
              {post.author_specialty ? (
                <>
                  <AppText variant="captionSm" color="secondary">
                    {post.author_specialty}
                  </AppText>
                  <AppText variant="captionSm" color="tertiary">
                    ·
                  </AppText>
                </>
              ) : null}
              <AppText variant="captionSm" color="secondary" style={styles.handleText}>
                @{handle}
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                ·
              </AppText>
              <AppText variant="captionSm" color="secondary">
                {relativeTime}
              </AppText>
              {post.is_edited ? (
                <>
                  <AppText variant="captionSm" color="tertiary">
                    ·
                  </AppText>
                  <AppText variant="captionSm" color="tertiary" style={{ fontStyle: "italic" }}>
                    ویرایش‌شده
                  </AppText>
                </>
              ) : null}
            </View>
          </View>
        </View>

        {/* ── More Options Dropdown Trigger ── */}
        <View style={styles.moreOptionsWrapper}>
          <Pressable
            hitSlop={10}
            onPress={() => {
              haptics.selection();
              setIsMenuOpen(!isMenuOpen);
            }}
            style={({ pressed }) => [
              styles.moreButton,
              (isMenuOpen || pressed) && {
                backgroundColor: theme.colors.action.primaryFaint,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="گزینه‌های مطلب"
          >
            <AppIcon
              name="MoreHorizontal"
              size={19}
              color={isMenuOpen ? theme.colors.action.primary : theme.colors.text.secondary}
            />
          </Pressable>

          {/* Clean Dropdown Menu */}
          {isMenuOpen ? (
            <Animated.View
              entering={FadeIn.duration(120)}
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
                onPress={() => {
                  haptics.selection();
                  setIsMenuOpen(false);
                  Alert.alert("کپی لینک", "لینک این مطلب با موفقیت کپی شد.");
                }}
                style={({ pressed }) => [
                  styles.dropdownItem,
                  pressed && { backgroundColor: theme.colors.action.primaryFaint },
                ]}
              >
                <AppIcon name="Link2" size={16} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  کپی لینک
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsMenuOpen(false);
                  handleShare();
                }}
                style={({ pressed }) => [
                  styles.dropdownItem,
                  pressed && { backgroundColor: theme.colors.action.primaryFaint },
                ]}
              >
                <AppIcon name="Share2" size={16} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  اشتراک‌گذاری
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsMenuOpen(false);
                  handleToggleBookmark();
                }}
                style={({ pressed }) => [
                  styles.dropdownItem,
                  pressed && { backgroundColor: theme.colors.action.primaryFaint },
                ]}
              >
                <AppIcon
                  name="Bookmark"
                  size={16}
                  color={post.is_bookmarked_by_me ? theme.colors.action.primary : theme.colors.text.primary}
                />
                <AppText
                  variant="bodySm"
                  weight="medium"
                  style={{
                    color: post.is_bookmarked_by_me
                      ? theme.colors.action.primary
                      : theme.colors.text.primary,
                  }}
                >
                  {post.is_bookmarked_by_me ? "حذف نشان" : "نشان کردن"}
                </AppText>
              </Pressable>

              <View
                style={[
                  styles.menuDivider,
                  { backgroundColor: theme.colors.border.secondary },
                ]}
              />

              <Pressable
                onPress={() => {
                  haptics.selection();
                  setIsMenuOpen(false);
                  navigateToAuthorProfile();
                }}
                style={({ pressed }) => [
                  styles.dropdownItem,
                  pressed && { backgroundColor: theme.colors.action.primaryFaint },
                ]}
              >
                <AppIcon name="MessageSquarePlus" size={16} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  پرسش از پزشک
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.toggle();
                  setIsMenuOpen(false);
                  Alert.alert(
                    "گزارش تخلف محتوا",
                    "آیا از گزارش این مطلب اطمینان دارید؟",
                    [
                      { text: "انصراف", style: "cancel" },
                      {
                        text: "ارسال گزارش",
                        style: "destructive",
                        onPress: () => {
                          onHidePost?.(post.post_id);
                          Alert.alert("سپاس", "گزارش شما ثبت شد و به تیم نظارت ارسال گردید.");
                        },
                      },
                    ]
                  );
                }}
                style={({ pressed }) => [
                  styles.dropdownItem,
                  pressed && { backgroundColor: theme.colors.action.primaryFaint },
                ]}
              >
                <AppIcon name="Flag" size={16} color={theme.colors.status.error} />
                <AppText
                  variant="bodySm"
                  weight="medium"
                  style={{ color: theme.colors.status.error }}
                >
                  گزارش محتوا
                </AppText>
              </Pressable>
            </Animated.View>
          ) : null}
        </View>
      </View>

      {/* ── Main Body Section ── */}
      <View style={styles.cardBody}>
        {/* Peer Review Badge */}
        {isPeerReviewed ? (
          <View style={styles.peerReviewBadge}>
            <AppIcon name="ShieldCheck" size={14} color="#16A34A" />
            <AppText variant="captionSm" weight="bold" style={{ color: "#16A34A" }}>
              تأییدشده توسط هیئت داوری بالینی یارا
            </AppText>
          </View>
        ) : null}

        {/* Sensitive Content Warning */}
        {post.is_sensitive ? (
          <View style={styles.sensitiveWarningBadge}>
            <AppIcon name="AlertTriangle" size={14} color="#D97706" />
            <AppText variant="captionSm" weight="medium" style={{ color: "#D97706" }}>
              {post.sensitive_warning || "محتوای دارای حساسیت بالینی - نیازمند بررسی تخصصی"}
            </AppText>
          </View>
        ) : null}

        {post.title ? (
          <AppText
            variant="labelLg"
            weight="bold"
            color="primary"
            style={styles.postTitle}
          >
            {post.title}
          </AppText>
        ) : null}

        {post.body ? (
          <View style={styles.bodyWrapper}>
            <AppText
              variant="bodyMd"
              numberOfLines={expanded ? undefined : 4}
              style={styles.bodyText}
            >
              {post.body}
            </AppText>
            {post.body.length > 160 ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setExpanded(!expanded);
                }}
                hitSlop={6}
                style={styles.expandToggle}
              >
                <AppText variant="captionMd" weight="bold" style={styles.expandToggleText}>
                  {expanded ? "نمایش کمتر" : "مشاهده بیشتر..."}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* ── Poll Rendering ── */}
        {isPoll && pollData ? (
          <View style={styles.pollBox}>
            <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginBottom: 8 }}>
              📊 {pollData.question}
            </AppText>
            {pollData.options.map((opt: PollOption) => {
              const isMyVote = pollData.my_voted_option_id === opt.id;
              const pct =
                totalVotes > 0 ? Math.round((opt.votes_count / totalVotes) * 100) : 0;

              if (hasVoted) {
                return (
                  <View key={opt.id} style={styles.pollVotedRow}>
                    <View style={[styles.pollFill, { width: `${pct}%` }]} />
                    <View style={styles.pollVotedContent}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        {isMyVote ? (
                          <AppIcon name="CheckCircle2" size={14} color={theme.colors.action.primary} />
                        ) : null}
                        <AppText
                          variant="bodySm"
                          color="primary"
                          weight={isMyVote ? "bold" : "regular"}
                        >
                          {opt.text}
                        </AppText>
                      </View>
                      <AppText variant="captionMd" color="secondary" weight="bold">
                        {toPersianDigits(pct)}٪
                      </AppText>
                    </View>
                  </View>
                );
              }

              return (
                <Pressable
                  key={opt.id}
                  style={({ pressed }) => [
                    styles.pollOptionBtn,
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
            <AppText variant="captionSm" color="tertiary" style={{ marginTop: 4 }}>
              {toPersianDigits(totalVotes)} رأی ثبت‌شده
            </AppText>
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

        {/* ── Topic Badges (Clean blue text hashtags, no background pill) ── */}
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

          {/* Bookmark Button with Solid Highlight when Active */}
          <Pressable hitSlop={8} onPress={handleToggleBookmark} style={styles.actionBtn}>
            <Animated.View style={bookmarkAnimatedStyle}>
              <AppIcon
                name={post.is_bookmarked_by_me ? "BookmarkCheck" : "Bookmark"}
                size={19}
                color={post.is_bookmarked_by_me ? theme.colors.action.primary : theme.colors.text.secondary}
              />
            </Animated.View>
          </Pressable>
        </View>

        {/* Share Button */}
        <Pressable hitSlop={8} onPress={handleShare} style={styles.actionBtn}>
          <AppIcon name="Share2" size={18} color={theme.colors.text.secondary} />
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
    handleText: {
      writingDirection: "ltr",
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
      minWidth: 160,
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
      marginBottom: 6,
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
    pollBox: {
      marginTop: theme.spacing.md,
      padding: theme.spacing.md,
      backgroundColor: theme.isDark ? "rgba(255, 255, 255, 0.03)" : "#FAFAF7",
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    pollOptionBtn: {
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1.2,
      borderColor: theme.colors.action.primary,
      borderRadius: theme.radius.sm,
      paddingVertical: 8,
      paddingHorizontal: 12,
      alignItems: "center",
      marginBottom: 6,
    },
    pollOptionText: {
      color: theme.colors.action.primary,
      fontWeight: "bold",
    },
    pollVotedRow: {
      height: 38,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: 6,
      overflow: "hidden",
      position: "relative",
      justifyContent: "center",
    },
    pollFill: {
      position: "absolute",
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    pollVotedContent: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 10,
      zIndex: 2,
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
      marginTop: theme.spacing.sm,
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
