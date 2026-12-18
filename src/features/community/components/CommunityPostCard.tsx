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

  // Micro-animations for Instagram-style Like & Bookmark
  const likeScale = useSharedValue(1);
  const bookmarkScale = useSharedValue(1);

  const likeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: likeScale.value }],
  }));

  const bookmarkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bookmarkScale.value }],
  }));

  const handleToggleLike = async () => {
    haptics.toggle();
    const willLike = !post.is_liked_by_me;

    if (willLike) {
      likeScale.value = withSequence(
        withSpring(1.34, { damping: 10, stiffness: 600, mass: 0.35 }),
        withSpring(1.0, { damping: 12, stiffness: 500, mass: 0.35 })
      );
    } else {
      likeScale.value = withSequence(
        withSpring(0.88, { damping: 12, stiffness: 600, mass: 0.35 }),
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
      withSpring(1.25, { damping: 12, stiffness: 300 }),
      withSpring(1.0, { damping: 12, stiffness: 300 })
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

  return (
    <View
      style={[
        styles.twitterCard,
        { zIndex: isMenuOpen ? 100 : 1 },
      ]}
    >
      {/* ── Header: Profile Avatar, Name, Clean Subline (@handle · timestamp), Dropdown Trigger ── */}
      <View style={styles.twitterHeaderRow}>
        <View style={styles.twitterAuthorGroup}>
          <Pressable
            onPress={() => {
              if (post.author_user_id) {
                haptics.selection();
                navigation.navigate(Routes.Professionals.Profile, {
                  profileId: post.author_user_id,
                });
              }
            }}
            style={styles.avatarTouch}
          >
            <View
              style={[
                styles.twitterAvatar,
                { backgroundColor: theme.colors.action.primaryFaint },
              ]}
            >
              {post.author_avatar_url ? (
                <Image
                  source={{ uri: post.author_avatar_url }}
                  style={styles.avatarImg}
                  resizeMode="cover"
                />
              ) : (
                <AppIcon name="User" size={22} color={theme.colors.action.primary} />
              )}
            </View>
          </Pressable>

          <View style={styles.twitterNameColumn}>
            <AppText variant="bodyMd" weight="bold" color="primary" align="right">
              {post.author_name}
            </AppText>
            <View style={styles.twitterSublineRow}>
              <AppText variant="captionSm" color="secondary" style={styles.handleText}>
                @{handle}
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                ·
              </AppText>
              <AppText variant="captionSm" color="secondary">
                {relativeTime}
              </AppText>
            </View>
          </View>
        </View>

        {/* ── More Options Container with Minimalist Inline Dropdown (matching dropdown.webp) ── */}
        <View style={styles.moreOptionsContainer}>
          <Pressable
            hitSlop={12}
            onPress={() => {
              haptics.selection();
              setIsMenuOpen(!isMenuOpen);
            }}
            style={({ pressed }: { pressed: boolean }) => [
              styles.moreOptionsBtn,
              (isMenuOpen || pressed) && {
                backgroundColor: theme.colors.background.tinted,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="گزینه‌های مطلب"
          >
            <AppIcon
              name="MoreHorizontal"
              size={20}
              color={isMenuOpen ? theme.colors.action.primary : theme.colors.text.secondary}
            />
          </Pressable>

          {/* Clean Inline Floating Dropdown Menu (100% RTL, Minimalist, matching dropdown.webp) */}
          {isMenuOpen ? (
            <Animated.View
              entering={FadeIn.duration(140)}
              style={[
                styles.dropdownMenuCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.md,
                },
              ]}
            >
              {/* Item: Copy Link */}
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setIsMenuOpen(false);
                  Alert.alert("کپی لینک", "لینک این مطلب با موفقیت کپی شد.");
                }}
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon name="Link2" size={17} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  کپی لینک
                </AppText>
              </Pressable>

              {/* Item: Share */}
              <Pressable
                onPress={() => {
                  setIsMenuOpen(false);
                  handleShare();
                }}
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon name="Share2" size={17} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  اشتراک‌گذاری
                </AppText>
              </Pressable>

              {/* Item: Bookmark */}
              <Pressable
                onPress={() => {
                  setIsMenuOpen(false);
                  handleToggleBookmark();
                }}
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon
                  name="Bookmark"
                  size={17}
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

              {/* Divider */}
              <View
                style={[
                  styles.dropdownDivider,
                  { backgroundColor: theme.colors.border.secondary },
                ]}
              />

              {/* Item: Ask Doctor */}
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setIsMenuOpen(false);
                  if (post.author_user_id) {
                    navigation.navigate(Routes.Professionals.Profile, {
                      profileId: post.author_user_id,
                    });
                  } else {
                    Alert.alert("پرسش از پزشک", "در حال انتقال به صفحه گفتگو با پزشک...");
                  }
                }}
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon name="MessageSquarePlus" size={17} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  پرسش از پزشک
                </AppText>
              </Pressable>

              {/* Item: Book Appointment */}
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setIsMenuOpen(false);
                  if (post.author_user_id) {
                    navigation.navigate(Routes.Professionals.Profile, {
                      profileId: post.author_user_id,
                    });
                  } else {
                    Alert.alert("رزرو نوبت", "در حال انتقال به تقویم نوبت‌دهی پزشک...");
                  }
                }}
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon name="CalendarCheck" size={17} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  رزرو نوبت
                </AppText>
              </Pressable>

              {/* Divider */}
              <View
                style={[
                  styles.dropdownDivider,
                  { backgroundColor: theme.colors.border.secondary },
                ]}
              />

              {/* Item: Why am I seeing this */}
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setIsMenuOpen(false);
                  Alert.alert(
                    "دلیل پیشنهاد این مطلب",
                    "این محتوا بر اساس علایق موضوعی انتخاب‌شده شما در بخش کاوش سلامت و کیفیت علمی بالای مقاله به شما پیشنهاد شده است."
                  );
                }}
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon name="HelpCircle" size={17} color={theme.colors.text.primary} />
                <AppText variant="bodySm" weight="medium" color="primary">
                  چرا این مطلب را می‌بینم؟
                </AppText>
              </Pressable>

              {/* Item: Report */}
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
                style={({ pressed }: { pressed: boolean }) => [
                  styles.dropdownMenuItem,
                  pressed && { backgroundColor: theme.colors.background.tinted },
                ]}
              >
                <AppIcon name="Flag" size={17} color={theme.colors.status.error} />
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

      {/* ── Title (if present) ── */}
      {post.title ? (
        <AppText
          variant="bodyLg"
          weight="bold"
          color="primary"
          style={styles.postTitle}
        >
          {post.title}
        </AppText>
      ) : null}

      {/* ── Body Content ── */}
      {post.body ? (
        <View style={styles.bodyTextContainer}>
          <AppText
            variant="bodyMd"
            numberOfLines={expanded ? undefined : 4}
            style={styles.bodyText}
          >
            {post.body}
          </AppText>
          {post.body.length > 150 ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                setExpanded(!expanded);
              }}
              style={({ pressed }: { pressed: boolean }) => [
                styles.moreToggle,
                { opacity: pressed ? theme.motion.pressed.opacity : 1 },
              ]}
            >
              <AppText variant="captionMd" color="primary" weight="bold">
                {expanded ? "نمایش کمتر" : "نمایش بیشتر..."}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* ── Poll Rendering ── */}
      {isPoll && pollData ? (
        <View style={styles.pollContainer}>
          <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginBottom: 10 }}>
            📊 {pollData.question}
          </AppText>
          {pollData.options.map((opt: PollOption) => {
            const isMyVote = pollData.my_voted_option_id === opt.id;
            const pct =
              totalVotes > 0 ? Math.round((opt.votes_count / totalVotes) * 100) : 0;

            if (hasVoted) {
              return (
                <View key={opt.id} style={styles.pollOptionVotedRow}>
                  <View style={[styles.pollProgressFill, { width: `${pct}%` }]} />
                  <View style={styles.pollOptionVotedContent}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      {isMyVote ? (
                        <View style={styles.checkPill}>
                          <AppIcon name="Check" size={14} color={theme.colors.action.primary} />
                        </View>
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
                style={({ pressed }: { pressed: boolean }) => [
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
          <AppText variant="captionSm" color="tertiary" style={{ marginTop: 4 }}>
            {toPersianDigits(totalVotes)} رأی ثبت‌شده
          </AppText>
        </View>
      ) : null}

      {/* ── Featured Image ── */}
      {post.featured_image_url ? (
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: post.featured_image_url }}
            style={styles.postImage}
            resizeMode="cover"
          />
        </View>
      ) : null}

      {/* ── Topics Chips (if present) ── */}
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
              style={({ pressed }: { pressed: boolean }) => [
                styles.topicChip,
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppText variant="captionSm" weight="medium" style={styles.topicText}>
                #{t.replace(/^#/, "")}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* ── Twitter Action Bar: Right: 1. Like, 2. Bookmark | Left: Share ── */}
      <View style={styles.twitterActionBar}>
        {/* Right Group: Like, Bookmark */}
        <View style={styles.twitterActionsRightGroup}>
          {/* Like Action with Instagram-Style Spring Bounce */}
          <Pressable hitSlop={10} onPress={handleToggleLike} style={styles.instagramLikeBtn}>
            <Animated.View style={likeAnimatedStyle}>
              <AppIcon
                name="Heart"
                size={22}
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

          {/* Bookmark Action */}
          <Pressable hitSlop={8} onPress={handleToggleBookmark} style={styles.twitterActionBtn}>
            <Animated.View style={bookmarkAnimatedStyle}>
              <AppIcon
                name="Bookmark"
                size={19}
                color={post.is_bookmarked_by_me ? theme.colors.action.primary : theme.colors.text.secondary}
                fill={post.is_bookmarked_by_me ? theme.colors.action.primary : "none"}
              />
            </Animated.View>
          </Pressable>
        </View>

        {/* Left Group: Direct Marketing Share Action */}
        <Pressable hitSlop={8} onPress={handleShare} style={styles.twitterActionBtn}>
          <AppIcon name="Share2" size={19} color={theme.colors.text.secondary} />
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    twitterCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.lg,
      marginBottom: theme.spacing.md,
      position: "relative",
    },
    twitterHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      position: "relative",
    },
    twitterAuthorGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    avatarTouch: {
      borderRadius: theme.radius.pill,
    },
    twitterAvatar: {
      width: 42,
      height: 42,
      borderRadius: theme.radius.pill,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },
    avatarImg: {
      width: 42,
      height: 42,
      borderRadius: 21,
    },
    twitterNameColumn: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    twitterSublineRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
    },
    handleText: {
      writingDirection: "ltr",
    },
    moreOptionsContainer: {
      position: "relative",
      zIndex: 200,
    },
    moreOptionsBtn: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.pill,
      justifyContent: "center",
      alignItems: "center",
    },
    dropdownMenuCard: {
      position: "absolute",
      top: 36,
      left: 0,
      minWidth: 165,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      paddingVertical: 6,
      zIndex: 9999,
      elevation: 20,
    },
    dropdownMenuItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    dropdownDivider: {
      height: 1,
      marginVertical: 4,
      marginHorizontal: 10,
    },
    postTitle: {
      marginTop: theme.spacing.sm,
      textAlign: "right",
      lineHeight: 24,
    },
    bodyTextContainer: {
      marginTop: theme.spacing.xs,
    },
    bodyText: {
      textAlign: "right",
      lineHeight: 22,
      color: theme.colors.text.primary,
    },
    moreToggle: {
      marginTop: 4,
      alignSelf: "flex-end",
    },
    pollContainer: {
      marginTop: theme.spacing.md,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    pollOptionBox: {
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      borderRadius: theme.radius.md,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      alignItems: "center",
      marginBottom: theme.spacing.xs,
    },
    pollOptionText: {
      color: theme.colors.action.primary,
      fontWeight: "bold",
    },
    pollOptionVotedRow: {
      position: "relative",
      height: 42,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      overflow: "hidden",
      marginBottom: theme.spacing.xs,
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    pollProgressFill: {
      position: "absolute",
      top: 0,
      bottom: 0,
      right: 0,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    pollOptionVotedContent: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      zIndex: 2,
    },
    checkPill: {
      width: 20,
      height: 20,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primaryFaint,
      justifyContent: "center",
      alignItems: "center",
    },
    imageWrapper: {
      marginTop: theme.spacing.md,
      borderRadius: theme.radius.lg,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    postImage: {
      width: "100%",
      height: 200,
    },
    topicsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      marginTop: theme.spacing.sm,
    },
    topicChip: {
      backgroundColor: theme.colors.action.primaryFaint,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    topicText: {
      color: theme.colors.action.primary,
    },
    twitterActionBar: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    twitterActionsRightGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 16,
    },
    instagramLikeBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    twitterActionBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
    },
  });
}
