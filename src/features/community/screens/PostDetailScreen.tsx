import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import {
  communityApi,
  type CommunityPost,
  type EmojiReactionType,
  type ViolationCategory,
} from "@/src/lib/api/endpoints/community";
import { RichContentRenderer } from "../components/RichContentRenderer";

function toPersianDigits(n: number | string): string {
  const f = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(n).replace(/[0-9]/g, (w) => f[+w]);
}

export function PostDetailScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { postId } = route.params as { postId: string };
  const styles = makeStyles(theme);

  const [post, setPost] = useState<CommunityPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Report Modal state
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportCategory, setReportCategory] = useState<ViolationCategory>("HEALTH_MISINFORMATION");
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const loadPost = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await communityApi.getPost(postId);
      setPost(res.data || null);
    } catch (err: any) {
      setError(err?.message || "دریافت مطلب انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const handleToggleLike = async () => {
    if (!post) return;
    const willLike = !post.has_liked;
    setPost({
      ...post,
      has_liked: willLike,
      likes_count: willLike ? post.likes_count + 1 : Math.max(0, post.likes_count - 1),
    });
    try {
      if (willLike) {
        await communityApi.likePost(postId);
      } else {
        await communityApi.unlikePost(postId);
      }
    } catch {
      // Rollback
    }
  };

  const handleToggleReaction = async (reaction: EmojiReactionType) => {
    if (!post) return;
    const isSame = post.my_reaction === reaction;
    setPost({
      ...post,
      my_reaction: isSame ? null : reaction,
      reaction_clap_count:
        reaction === "CLAP"
          ? isSame
            ? Math.max(0, post.reaction_clap_count - 1)
            : post.reaction_clap_count + 1
          : post.reaction_clap_count,
      reaction_insight_count:
        reaction === "INSIGHT"
          ? isSame
            ? Math.max(0, post.reaction_insight_count - 1)
            : post.reaction_insight_count + 1
          : post.reaction_insight_count,
      reaction_heart_count:
        reaction === "HEART"
          ? isSame
            ? Math.max(0, post.reaction_heart_count - 1)
            : post.reaction_heart_count + 1
          : post.reaction_heart_count,
    });
    try {
      if (isSame) {
        await communityApi.removeReaction(postId);
      } else {
        await communityApi.reactPost(postId, { reaction });
      }
    } catch {
      // Rollback
    }
  };

  const handleToggleBookmark = async () => {
    if (!post) return;
    const willBookmark = !post.has_bookmarked;
    setPost({
      ...post,
      has_bookmarked: willBookmark,
      bookmarks_count: willBookmark ? post.bookmarks_count + 1 : Math.max(0, post.bookmarks_count - 1),
    });
    try {
      if (willBookmark) {
        await communityApi.bookmarkPost(postId);
      } else {
        await communityApi.unbookmarkPost(postId);
      }
    } catch {
      // Rollback
    }
  };

  const handleToggleFollow = async () => {
    if (!post) return;
    const willFollow = !post.is_following_author;
    setPost({ ...post, is_following_author: willFollow });
    try {
      if (willFollow) {
        await communityApi.followProvider(post.author_user_id);
      } else {
        await communityApi.unfollowProvider(post.author_user_id);
      }
    } catch {
      // Rollback
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!post || !post.poll_data) return;
    haptics.selection();
    const prevOptionId = post.poll_data.my_voted_option_id;
    if (prevOptionId === optionId) return;

    const updatedOptions = post.poll_data.options.map((opt) => {
      if (opt.id === optionId) {
        return { ...opt, votes_count: opt.votes_count + 1 };
      }
      if (opt.id === prevOptionId) {
        return { ...opt, votes_count: Math.max(0, opt.votes_count - 1) };
      }
      return opt;
    });
    const totalVotes = updatedOptions.reduce((acc, curr) => acc + curr.votes_count, 0);
    setPost({
      ...post,
      poll_data: {
        ...post.poll_data,
        options: updatedOptions,
        total_votes: totalVotes,
        my_voted_option_id: optionId,
      },
    });
    try {
      await communityApi.votePoll(postId, { option_id: optionId });
    } catch {
      // Rollback
    }
  };

  const handleResetPollVote = async () => {
    if (!post || !post.poll_data || !post.poll_data.my_voted_option_id) return;
    haptics.selection();
    const prevOptionId = post.poll_data.my_voted_option_id;
    const updatedOptions = post.poll_data.options.map((opt) =>
      opt.id === prevOptionId ? { ...opt, votes_count: Math.max(0, opt.votes_count - 1) } : opt
    );
    const totalVotes = updatedOptions.reduce((acc, curr) => acc + curr.votes_count, 0);
    setPost({
      ...post,
      poll_data: {
        ...post.poll_data,
        options: updatedOptions,
        total_votes: totalVotes,
        my_voted_option_id: null as any,
      },
    });
  };

  const handleSubmitReport = async () => {
    if (!post) return;
    try {
      await communityApi.submitReport(post.community_id, {
        target_type: "POST",
        target_id: post.post_id,
        violation_category: reportCategory,
        description: "گزارش ثبت‌شده از طریق اپلیکیشن بیمار",
      });
      setReportSubmitted(true);
      setTimeout(() => {
        setReportSubmitted(false);
        setReportModalVisible(false);
      }, 1500);
    } catch {
      // Silent error
    }
  };

  const navigateToProfile = (userId: string) => {
    navigation.navigate(Routes.Root.Professionals, {
      screen: Routes.Professionals.Profile,
      params: { profileId: userId },
    });
  };

  if (loading) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="مطلب سلامت" showBack onBackPress={() => navigation.goBack()} />
        <LoadingState message="در حال دریافت متن کامل مطلب…" />
      </Screen>
    );
  }

  if (error || !post) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="مطلب سلامت" showBack onBackPress={() => navigation.goBack()} />
        <View style={{ flex: 1, padding: 20, justifyContent: "center" }}>
          <ErrorState message={error || "مطلب موردنظر یافت نشد."} onRetry={loadPost} />
        </View>
      </Screen>
    );
  }

  const isArticle = post.post_type === "ARTICLE";
  const isPoll = post.post_type === "POLL";
  const authorName = `${post.title_prefix || "دکتر"} ${post.first_name || ""} ${post.last_name || ""}`.trim();

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]} scrollable={false}>
      {/* Top Header Bar */}
      <Header
        title={isArticle ? "مقاله تخصصی" : "پست سلامت"}
        showBack
        onBackPress={() => navigation.goBack()}
        trailing={
          <View style={styles.headerRightActions}>
            <Pressable
              onPress={() => setReportModalVisible(true)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="گزارش تخلف محتوا"
            >
              <AppIcon name="AlertTriangle" size={20} color={theme.colors.text.secondary} />
            </Pressable>
            <Pressable
              onPress={() => communityApi.sharePost(post.post_id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="اشتراک‌گذاری"
            >
              <AppIcon name="Share2" size={20} color={theme.colors.text.primary} />
            </Pressable>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Author Info Card */}
        <View
          style={[
            styles.authorCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              ...theme.shadows.xs,
            },
          ]}
        >
          <Pressable onPress={() => navigateToProfile(post.author_user_id)} style={styles.authorMainPressable}>
            <View style={[styles.authorAvatarCircle, { backgroundColor: theme.colors.action.primarySoft }]}>
              <AppIcon name="User" size={22} color={theme.colors.action.primary} />
            </View>
            <View style={styles.authorMetaCol}>
              <View style={styles.authorNameRow}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {authorName}
                </AppText>
                <AppIcon name="BadgeCheck" size={16} color={theme.colors.action.primary} />
              </View>
              <AppText variant="captionSm" color="secondary">
                {post.specialty || "متخصص بالینی و عضو جامعه پزشکی یارا"}
              </AppText>
            </View>
          </Pressable>

          <Button
            title={post.is_following_author ? "دنبال می‌کنید" : "دنبال‌کردن"}
            variant={post.is_following_author ? "outline" : "primary"}
            size="sm"
            onPress={handleToggleFollow}
          />
        </View>

        {/* Featured Image */}
        {(post.featured_image_url || (post.media_keys && post.media_keys.length > 0)) && (
          <Image
            source={{ uri: post.featured_image_url || post.media_keys?.[0] }}
            style={styles.detailFeaturedImage}
            resizeMode="cover"
          />
        )}

        {/* Article Meta Row: Specialty & Reading Time */}
        <View style={styles.metaBadgeRow}>
          {post.specialty && (
            <View style={[styles.tagBadge, { backgroundColor: theme.colors.action.primarySoft }]}>
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                {post.specialty}
              </AppText>
            </View>
          )}
          {isArticle && (
            <View style={[styles.tagBadge, { backgroundColor: theme.colors.background.secondary }]}>
              <AppIcon name="Clock" size={12} color={theme.colors.text.secondary} />
              <AppText variant="captionSm" color="secondary">
                {`${toPersianDigits(post.reading_time_minutes || 4)} دقیقه مطالعه`}
              </AppText>
            </View>
          )}
        </View>

        {/* Title */}
        {post.title ? (
          <AppText variant="headingLg" weight="bold" color="primary" align="right" style={styles.articleTitle}>
            {post.title}
          </AppText>
        ) : null}

        {/* Summary / Excerpt */}
        {post.summary ? (
          <View style={[styles.summaryBox, { backgroundColor: theme.colors.background.tinted }]}>
            <AppText variant="bodySm" weight="medium" color="primary" align="right" style={{ lineHeight: 24 }}>
              {post.summary}
            </AppText>
          </View>
        ) : null}

        {/* Main Body with Structured Rich Content Renderer */}
        <RichContentRenderer
          blocks={post.blocks_data}
          rawText={post.body}
          references={post.references_data}
        />

        {/* Poll Component */}
        {isPoll && post.poll_data && (
          <View
            style={[
              styles.pollCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <View style={styles.pollHeaderBadge}>
              <AppIcon name="BarChart2" size={15} color={theme.colors.action.primary} />
              <AppText variant="captionSm" weight="bold" color="action">
                نظرسنجی سلامت جامعه
              </AppText>
            </View>

            <AppText variant="bodyMd" weight="bold" align="right" color="primary" style={{ marginBottom: 4 }}>
              {post.poll_data.question}
            </AppText>

            <View style={{ gap: 10, marginTop: 8 }}>
              {post.poll_data.options.map((opt) => {
                const total = post.poll_data?.total_votes || 1;
                const percent = Math.round((opt.votes_count / (total || 1)) * 100);
                const isSelected = post.poll_data?.my_voted_option_id === opt.id;
                const hasVoted = Boolean(post.poll_data?.my_voted_option_id);

                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleVotePoll(opt.id)}
                    style={[
                      styles.pollOptionBox,
                      {
                        borderColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        backgroundColor: isSelected
                          ? theme.isDark ? "rgba(13, 148, 136, 0.08)" : "#F0FDFA"
                          : theme.colors.background.surface,
                      },
                    ]}
                  >
                    {/* Background Progress Fill Bar */}
                    {hasVoted ? (
                      <View
                        style={[
                          styles.pollFillBar,
                          {
                            width: `${percent}%`,
                            backgroundColor: isSelected
                              ? "rgba(13, 148, 136, 0.20)"
                              : "rgba(13, 148, 136, 0.08)",
                          },
                        ]}
                      />
                    ) : null}

                    {/* Content Row: Text on the RIGHT, Percentage & Selected Badge on the LEFT */}
                    <View style={styles.pollRowContent}>
                      {/* RIGHT: Option Text */}
                      <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 12 }}>
                        <AppText
                          variant="bodySm"
                          weight={isSelected ? "bold" : "medium"}
                          color={isSelected ? "primary" : "secondary"}
                        >
                          {opt.text}
                        </AppText>
                      </View>

                      {/* LEFT: Selected Badge + Percentage */}
                      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8 }}>
                        {isSelected && (
                          <View style={styles.myChoiceBadge}>
                            <AppIcon name="Check" size={11} color="#FFFFFF" strokeWidth={3} />
                            <AppText variant="captionSm" weight="bold" style={{ color: "#FFFFFF", fontSize: 11 }}>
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
                            {toPersianDigits(percent)}٪
                          </AppText>
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Poll Footer Row: Total Votes on Right, Re-Vote on Left */}
            <View style={styles.pollFooterRow}>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
                <AppIcon name="Users" size={14} color={theme.colors.text.tertiary} />
                <AppText variant="captionSm" color="tertiary">
                  {`مجموع آرا: ${toPersianDigits(post.poll_data.total_votes || 0)} نفر`}
                </AppText>
              </View>

              {Boolean(post.poll_data.my_voted_option_id) && (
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
        )}

        {/* Scientific Review Attribution Card (Footer) */}
        {isArticle && post.scientific_review?.status === "COMPLETED" && (
          <View
            style={[
              styles.scientificReviewCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.xs,
              },
            ]}
          >
            <View style={styles.reviewCardHeader}>
              <View style={[styles.reviewShieldWrap, { backgroundColor: theme.colors.action.primarySoft }]}>
                <AppIcon name="ShieldCheck" size={20} color={theme.colors.action.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="labelSm" weight="bold" color="primary" align="right">
                  بازبینی علمی و ارزیابی شواهد
                </AppText>
                <AppText variant="captionSm" color="secondary" align="right">
                  این مقاله بر مبنای پروتکل‌های بالینی مورد بازبینی قرار گرفته است.
                </AppText>
              </View>
            </View>

            <Pressable
              onPress={() => post.scientific_review?.reviewer_user_id && navigateToProfile(post.scientific_review.reviewer_user_id)}
              style={[styles.reviewerRow, { backgroundColor: theme.colors.background.secondary }]}
            >
              <View style={styles.reviewerMetaCol}>
                <AppText variant="bodySm" weight="bold" color="primary" align="right">
                  {post.scientific_review.reviewer_name || "دکتر متخصص ناظر"}
                </AppText>
                <AppText variant="captionSm" color="secondary" align="right">
                  {post.scientific_review.reviewer_specialty || "فوق تخصص و بازبین علمی یارا"}
                </AppText>
              </View>
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                مشاهده پروفایل بازبین ←
              </AppText>
            </Pressable>
          </View>
        )}

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Floating Bottom Interactions Bar */}
      <View
        style={[
          styles.bottomInteractionBar,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
            ...theme.shadows.md,
          },
        ]}
      >
        {/* Like */}
        <Pressable onPress={handleToggleLike} style={styles.barActionItem} hitSlop={6}>
          <AppIcon
            name={post.has_liked ? "Heart" : "Heart"}
            size={20}
            color={post.has_liked ? theme.colors.status.error : theme.colors.text.secondary}
          />
          <AppText variant="captionSm" color={post.has_liked ? "error" : "secondary"}>
            {toPersianDigits(post.likes_count || 0)}
          </AppText>
        </Pressable>

        {/* 3 Emoji Reactions */}
        <View style={styles.reactionsGroup}>
          <Pressable
            onPress={() => handleToggleReaction("CLAP")}
            style={[
              styles.emojiPill,
              post.my_reaction === "CLAP" && { backgroundColor: theme.colors.action.primarySoft },
            ]}
          >
            <AppText variant="bodySm">👏</AppText>
            {post.reaction_clap_count > 0 && (
              <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                {toPersianDigits(post.reaction_clap_count)}
              </AppText>
            )}
          </Pressable>

          <Pressable
            onPress={() => handleToggleReaction("INSIGHT")}
            style={[
              styles.emojiPill,
              post.my_reaction === "INSIGHT" && { backgroundColor: theme.colors.action.primarySoft },
            ]}
          >
            <AppText variant="bodySm">💡</AppText>
            {post.reaction_insight_count > 0 && (
              <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                {toPersianDigits(post.reaction_insight_count)}
              </AppText>
            )}
          </Pressable>

          <Pressable
            onPress={() => handleToggleReaction("HEART")}
            style={[
              styles.emojiPill,
              post.my_reaction === "HEART" && { backgroundColor: theme.colors.action.primarySoft },
            ]}
          >
            <AppText variant="bodySm">❤️</AppText>
            {post.reaction_heart_count > 0 && (
              <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                {toPersianDigits(post.reaction_heart_count)}
              </AppText>
            )}
          </Pressable>
        </View>

        {/* Bookmark & Share */}
        <View style={styles.barRightGroup}>
          <Pressable onPress={handleToggleBookmark} style={styles.barActionItem} hitSlop={6}>
            <AppIcon
              name={post.has_bookmarked ? "BookmarkCheck" : "Bookmark"}
              size={20}
              color={post.has_bookmarked ? theme.colors.action.primary : theme.colors.text.secondary}
            />
          </Pressable>
        </View>
      </View>

      {/* Report Modal */}
      <Modal visible={reportModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.reportModalCard, { backgroundColor: theme.colors.background.surface }]}>
            <AppText variant="headingSm" weight="bold" align="right" color="primary">
              گزارش تخلف یا محتوای نادرست
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right">
              دلیل گزارش محتوا را انتخاب کنید تا توسط تیم بازبینی یارا بررسی شود:
            </AppText>

            {reportSubmitted ? (
              <View style={styles.successReportWrap}>
                <AppIcon name="CheckCircle" size={32} color={theme.colors.status.success} />
                <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.status.success }}>
                  گزارش شما با موفقیت ثبت شد و پیگیری می‌شود.
                </AppText>
              </View>
            ) : (
              <>
                <View style={styles.categoryRadioStack}>
                  {[
                    { key: "HEALTH_MISINFORMATION" as ViolationCategory, label: "اطلاعات نادرست یا گمراه‌کننده پزشکی" },
                    { key: "PRIVACY_VIOLATION" as ViolationCategory, label: "نقض حریم خصوصی و افشای اطلاعات بیمار" },
                    { key: "INAPPROPRIATE" as ViolationCategory, label: "تبلیغات نامناسب یا محتوای توهین‌آمیز" },
                    { key: "SPAM" as ViolationCategory, label: "اسپم یا مطالب نامرتبط" },
                  ].map((cat) => (
                    <Pressable
                      key={cat.key}
                      onPress={() => setReportCategory(cat.key)}
                      style={[
                        styles.categoryRadioBtn,
                        reportCategory === cat.key && {
                          backgroundColor: theme.colors.action.primarySoft,
                          borderColor: theme.colors.action.primary,
                        },
                      ]}
                    >
                      <AppText variant="bodySm" color={reportCategory === cat.key ? "primary" : "secondary"}>
                        {cat.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.modalButtonsRow}>
                  <Button
                    title="ثبت گزارش"
                    variant="primary"
                    size="md"
                    style={{ flex: 1 }}
                    onPress={handleSubmitReport}
                  />
                  <Button
                    title="انصراف"
                    variant="outline"
                    size="md"
                    style={{ flex: 1 }}
                    onPress={() => setReportModalVisible(false)}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background.surface,
    },
    topHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    headerBackBtn: {
      padding: 4,
    },
    headerRightActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 16,
    },
    scrollContent: {
      padding: 16,
      gap: 14,
    },
    authorCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
    },
    authorMainPressable: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    authorAvatarCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    authorMetaCol: {
      gap: 2,
    },
    authorNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    detailFeaturedImage: {
      width: "100%",
      height: 220,
      borderRadius: 16,
    },
    metaBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    tagBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
    },
    articleTitle: {
      lineHeight: 32,
    },
    summaryBox: {
      padding: 14,
      borderRadius: 14,
      borderRightWidth: 3,
      borderRightColor: theme.colors.action.primary,
    },
    articleBodyText: {
      lineHeight: 28,
    },
    pollCard: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 10,
    },
    pollHeaderBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-end",
      backgroundColor: theme.colors.action.primaryFaint,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      marginBottom: 4,
    },
    pollOptionBox: {
      borderRadius: 12,
      borderWidth: 1.2,
      paddingVertical: 12,
      paddingHorizontal: 14,
      position: "relative",
      overflow: "hidden",
      justifyContent: "center",
      minHeight: 48,
    },
    pollFillBar: {
      position: "absolute",
      top: 0,
      bottom: 0,
      right: 0,
      borderRadius: 10,
    },
    pollRowContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      zIndex: 2,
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
    pollFooterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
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
    scientificReviewCard: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 12,
      marginTop: 8,
    },
    reviewCardHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    reviewShieldWrap: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    reviewerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      borderRadius: 12,
    },
    reviewerMetaCol: {
      gap: 2,
    },
    bottomInteractionBar: {
      position: "absolute",
      bottom: 16,
      left: 16,
      right: 16,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 24,
      borderWidth: 1,
    },
    barActionItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    reactionsGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    emojiPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    barRightGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    reportModalCard: {
      width: "100%",
      maxWidth: 400,
      borderRadius: 20,
      padding: 20,
      gap: 14,
    },
    categoryRadioStack: {
      gap: 8,
    },
    categoryRadioBtn: {
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    modalButtonsRow: {
      flexDirection: "row-reverse",
      gap: 10,
      marginTop: 8,
    },
    successReportWrap: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 20,
      gap: 10,
    },
  });
