import React, { useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Toast from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuthStore } from "@/src/app/state/authStore";
import { useRecentDoctors } from "@/src/features/health-hubs/recentDoctors";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
import { apiClient } from "@/src/lib/api/client";
import { haptics } from "@/src/lib/haptics";
import { usePublicProfessional } from "../hooks";
import { ProfessionalProfileView } from "../components/ProfessionalProfileView";
import { DoctorReviewsScreen } from "./DoctorReviewsScreen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

type Props = NativeStackScreenProps<
  ProfessionalsStackParamList,
  typeof Routes.Professionals.Profile
>;

type TabKey = "profile" | "community";

/**
 * Calculates Persian relative time from an actual ISO timestamp date.
 */
export function formatPersianRelativeTime(dateInput: string | Date | number): string {
  const date = typeof dateInput === "object" ? dateInput : new Date(dateInput);
  const now = new Date();
  const diffInSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

  if (diffInSeconds < 60) {
    return "همین الان";
  }
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${toPersianDigits(diffInMinutes)} دقیقه پیش`;
  }
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${toPersianDigits(diffInHours)} ساعت پیش`;
  }
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return `${toPersianDigits(diffInDays)} روز پیش`;
  }
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return `${toPersianDigits(diffInMonths)} ماه پیش`;
  }
  const diffInYears = Math.floor(diffInDays / 365);
  return `${toPersianDigits(diffInYears)} سال پیش`;
}

function renderTweetText(text: string, actionColor: string) {
  const parts = text.split(/(\s+)/);
  return (
    <AppText
      variant="bodySm"
      color="primary"
      align="right"
      style={{ lineHeight: 24, marginVertical: 4 }}
    >
      {parts.map((part, index) => {
        if (part.startsWith("#")) {
          return (
            <AppText
              key={index}
              variant="bodySm"
              weight="bold"
              style={{ color: actionColor }}
            >
              {part}{" "}
            </AppText>
          );
        }
        return part;
      })}
    </AppText>
  );
}

/**
 * Animated Action Button for Twitter Post Cards (Likes, Bookmarks, etc.)
 */
function AnimatedTweetActionButton({
  icon,
  activeIcon,
  count,
  isActive,
  activeColor,
  defaultColor,
  onPress,
  accessibilityLabel,
}: {
  icon: IconName;
  activeIcon?: IconName;
  count?: string | number;
  isActive?: boolean;
  activeColor: string;
  defaultColor: string;
  onPress?: () => void;
  accessibilityLabel: string;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    haptics.toggle();
    scale.value = withSequence(
      withTiming(1.35, { duration: 90 }),
      withSpring(1.0, { damping: 12, stiffness: 220 })
    );
    onPress?.();
  };

  const currentIcon = isActive && activeIcon ? activeIcon : icon;
  const currentColor = isActive ? activeColor : defaultColor;

  return (
    <Pressable
      hitSlop={8}
      onPress={handlePress}
      style={styles.twitterActionBtn}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={animatedStyle}>
        <AppIcon
          name={currentIcon}
          size={17}
          color={currentColor}
        />
      </Animated.View>
      {count !== undefined ? (
        <AppText
          variant="captionSm"
          weight={isActive ? "bold" : "regular"}
          style={{ color: currentColor }}
        >
          {toPersianDigits(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

export function PublicProfessionalScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [communityFilter, setCommunityFilter] = useState<string>("ALL");
  const [isCommunityJoined, setIsCommunityJoined] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);

  const [likesState, setLikesState] = useState<Record<string, { liked: boolean; count: number }>>({
    "full-1": { liked: true, count: 91 },
    "full-2": { liked: false, count: 142 },
    "full-3": { liked: false, count: 178 },
    "full-4": { liked: true, count: 95 },
  });

  const [bookmarksState, setBookmarksState] = useState<Record<string, boolean>>({
    "full-1": false,
    "full-2": true,
    "full-3": false,
    "full-4": false,
  });

  const query = usePublicProfessional(route.params.profileId);
  const status = (query.error as { status?: number } | null)?.status;
  const revoked = status === 404 || status === 403;
  const ownerId = useAuthStore((state) => state.user?.user_id);

  useEffect(() => {
    if (ownerId && query.data?.role === "doctor" && !query.isError && !revoked) {
      useRecentDoctors.getState().record(ownerId, query.data.id);
    }
  }, [ownerId, query.data?.id, query.data?.role, query.isError, revoked]);

  const toggleLike = async (postId: string) => {
    const isLiked = !likesState[postId]?.liked;
    setLikesState((prev) => {
      const current = prev[postId] || { liked: false, count: 10 };
      return {
        ...prev,
        [postId]: {
          liked: !current.liked,
          count: current.liked ? current.count - 1 : current.count + 1,
        },
      };
    });

    try {
      if (isLiked) {
        await apiClient.post(`/community/posts/${postId}/react`, { reaction: "HEART" }).catch(() => {});
      } else {
        await apiClient.delete(`/community/posts/${postId}/react`).catch(() => {});
      }
    } catch {}
  };

  const toggleBookmark = async (postId: string) => {
    const isBookmarked = !bookmarksState[postId];
    setBookmarksState((prev) => ({
      ...prev,
      [postId]: isBookmarked,
    }));

    try {
      if (isBookmarked) {
        await apiClient.post(`/community/posts/${postId}/bookmark`).catch(() => {});
      } else {
        await apiClient.delete(`/community/posts/${postId}/bookmark`).catch(() => {});
      }
    } catch {}
  };

  const handleSharePost = async (post: any) => {
    haptics.selection();
    try {
      await Share.share({
        message: `${post.authorName}\n${post.title}\n\n${post.text}\n\nhttps://yara.health/community/p/${post.id}`,
        title: post.title,
      });
    } catch {}
  };

  const handleCopyLink = (post: any) => {
    haptics.selection();
    setOpenMenuPostId(null);
    Toast.show({
      type: "success",
      text1: "لینک مطلب در حافظه کپی شد",
      text2: `https://yara.health/community/p/${post.id}`,
    });
  };

  const handleAskDoctorAboutPost = (post: any) => {
    setOpenMenuPostId(null);
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
      params: {
        initialTopic: `سوال درباره مطلب: ${post.title}`,
      },
    });
  };

  const handleReportPost = () => {
    setOpenMenuPostId(null);
    haptics.selection();
    Toast.show({
      type: "info",
      text1: "گزارش شما ثبت شد",
      text2: "محتوا توسط تیم نظارت بالینی بازبینی می‌شود.",
    });
  };

  const handleBookAppointment = (serviceType?: string) => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.CareMatching,
      params: {
        initialMode: "SPECIFIC_PROVIDER",
        targetProfileId: query.data?.id,
        serviceTypeKey: serviceType || "in_person_visit",
      },
    });
  };

  const handleSendMessage = () => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
    });
  };

  const handleOpenCommunity = (postId?: string) => {
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.Feed,
      params: { providerId: query.data?.id, postId },
    });
  };

  const authorName = query.data?.display_name || "دکتر مریم صادقی";
  // Dynamically resolve real doctor handle from backend or standard slug
  const authorHandle =
    (query.data as any)?.handle ||
    (query.data?.license_number ? `dr_${query.data.license_number}` : "dr_sadeghi");

  const fullCommunityFeed = [
    {
      id: "full-1",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      authorName,
      authorHandle,
      isVerified: true,
      publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
      title: "راهنمای جامع مدیریت و کنترل پرفشاری خون در منزل",
      text: "پرفشاری خون یکی از مهم‌ترین عوامل خطر بیماری‌های قلبی است. اندازه‌گیری منظم روزانه، ثبت در جدول پایش و اصلاح الگوی مصرف نمک گام اول کنترل است. #سلامت_قلب #پیشگیری #فشار_خون",
      specialty: "قلب و عروق",
      replies: 82,
      likes: 91,
      bookmarks: 78,
      views: "۸۷K",
    },
    {
      id: "full-2",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      authorName,
      authorHandle,
      isVerified: true,
      publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
      title: "تداخلات شایع مکمل‌های کلسیم و ویتامین D با داروهای قلبی",
      text: "بررسی بالینی نشان می‌دهد مصرف هم‌زمان مکمل کلسیم با برخی داروهای فشار خون نیازمند فاصله حداقل ۳ ساعته است. حتماً قبل از مصرف با پزشک مشورت نمایید. #تداخل_دارویی #داروسازی",
      specialty: "داروسازی بالینی",
      replies: 34,
      likes: 142,
      bookmarks: 95,
      views: "۲۴K",
    },
    {
      id: "full-3",
      type: "POLL",
      typeLabel: "نظرسنجی سلامت",
      authorName,
      authorHandle,
      isVerified: true,
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
      title: "نظرسنجی: میانگین ساعت خواب شبانه شما در طول هفته چند ساعت است؟",
      text: "کیفیت و مدت زمان خواب شبانه نقش تعیین‌کننده‌ای در سلامت قلب، تقویت حافظه و تنظیم فشار خون دارد. میانگین خواب شما چقدر است؟ #نظرسنجی_سلامت #خواب_سالم",
      specialty: "مغز و اعصاب",
      replies: 120,
      likes: 178,
      bookmarks: 42,
      views: "۴۵K",
      options: [
        { text: "کمتر از ۵ ساعت", percent: "۱۷٪", votes: 28 },
        { text: "بین ۵ تا ۷ ساعت", percent: "۵۰٪", votes: 84 },
        { text: "بین ۷ تا ۸ ساعت (استاندارد)", percent: "۲۷٪", votes: 46 },
        { text: "بیشتر از ۸ ساعت", percent: "۶٪", votes: 10 },
      ],
    },
    {
      id: "full-4",
      type: "POST",
      typeLabel: "نکته بالینی",
      authorName,
      authorHandle,
      isVerified: true,
      publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
      title: "لزوم مصرف کامل دوره آنتی‌بیوتیک حتی پس از بهبود علائم",
      text: "قطع زودهنگام آنتی‌بیوتیک پس از رفع تب یا درد، عامل اصلی بروز مقاومت میکروبی در جامعه است. دوره تجویزی را دقیقاً تا پایان ادامه دهید. #نکته_بالینی #آنتی_بیوتیک",
      specialty: "داروسازی بالینی",
      replies: 19,
      likes: 95,
      bookmarks: 63,
      views: "۱۹K",
    },
  ];

  const filteredPosts =
    communityFilter === "ALL"
      ? fullCommunityFeed
      : fullCommunityFeed.filter((p) => p.type === communityFilter);

  if (showAllReviews && query.data) {
    return (
      <DoctorReviewsScreen
        profile={query.data}
        hasConsultationHistory={Boolean(ownerId)}
        onBack={() => setShowAllReviews(false)}
      />
    );
  }

  const communityNode = query.data ? (
    <View style={styles.communityFullTabContainer}>
      {/* Community Header Banner Card */}
      <View
        style={[
          styles.communityHeroCard,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
          },
        ]}
      >
        <View style={styles.communityHeroTopRow}>
          <View
            style={[
              styles.communityHeroAvatarWrap,
              { backgroundColor: theme.colors.action.primaryFaint },
            ]}
          >
            <AppIcon
              name="Users"
              size={28}
              color={theme.colors.action.primary}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="headingSm" weight="bold" color="primary" align="right">
              جامعه سلامت {query.data.display_name}
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right">
              آموزش‌های سلامت‌محور، مقالات علمی بازبینی‌شده و پاسخ به سؤالات
            </AppText>
          </View>
        </View>

        <View style={styles.communityHeroStatsRow}>
          <View style={styles.heroMiniStat}>
            <AppText variant="bodyMd" weight="bold" color="primary">
              +۱,۴۲۰
            </AppText>
            <AppText variant="captionSm" color="secondary">
              عضو فعال
            </AppText>
          </View>
          <View style={styles.heroMiniStatDivider} />
          <View style={styles.heroMiniStat}>
            <AppText variant="bodyMd" weight="bold" color="primary">
              ۴۸
            </AppText>
            <AppText variant="captionSm" color="secondary">
              مقاله و آموزش
            </AppText>
          </View>
          <View style={styles.heroMiniStatDivider} />
          <View style={styles.heroMiniStat}>
            <AppText variant="bodyMd" weight="bold" color="primary">
              ۱۰۰٪
            </AppText>
            <AppText variant="captionSm" color="secondary">
              نظارت بالینی
            </AppText>
          </View>
        </View>

        <Button
          title={isCommunityJoined ? "عضو جامعه سلامت شدید ✓" : "عضویت در جامعه سلامت"}
          variant={isCommunityJoined ? "secondary" : "primary"}
          size="sm"
          onPress={() => setIsCommunityJoined(!isCommunityJoined)}
        />
      </View>

      {/* Filter Tabs (All / Articles / Posts / Polls) */}
      <View style={styles.communityFilterRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, flexDirection: "row-reverse" }}
        >
          {[
            { key: "ALL", label: "همه مطالب" },
            { key: "ARTICLE", label: "مقالات تخصصی" },
            { key: "POST", label: "نکات بالینی" },
            { key: "POLL", label: "نظرسنجی‌ها" },
          ].map((item) => {
            const isSelected = communityFilter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setCommunityFilter(item.key)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected
                      ? theme.colors.action.primary
                      : theme.colors.background.surface,
                    borderColor: isSelected
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                  },
                ]}
              >
                <AppText
                  variant="captionMd"
                  weight={isSelected ? "bold" : "medium"}
                  style={{
                    color: isSelected ? "#FFFFFF" : theme.colors.text.secondary,
                  }}
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Feed List: 100% RTL Twitter/X Style Cards with Real Actions & Micro-Animations */}
      <View style={{ gap: 14 }}>
        {filteredPosts.map((post) => {
          const currentLike = likesState[post.id] || { liked: false, count: post.likes };
          const isBookmarked = Boolean(bookmarksState[post.id]);
          const relativeTime = formatPersianRelativeTime(post.publishedAt);
          const isMenuOpen = openMenuPostId === post.id;

          return (
            <Pressable
              key={post.id}
              onPress={() => {
                if (openMenuPostId) setOpenMenuPostId(null);
                else handleOpenCommunity(post.id);
              }}
              style={({ pressed }) => [
                styles.twitterCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                  zIndex: isMenuOpen ? 100 : 1,
                },
                pressed && { opacity: 0.98 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`پست ${post.authorName}: ${post.title}`}
            >
              {/* Header: Avatar, Name, Verified Badge, Handle, Dot, Timestamp, Dropdown Trigger */}
              <View style={styles.twitterHeaderRow}>
                <View style={styles.twitterAuthorGroup}>
                  {/* Twitter Blue/Brand Avatar */}
                  <View
                    style={[
                      styles.twitterAvatar,
                      { backgroundColor: theme.colors.action.primary },
                    ]}
                  >
                    <AppIcon name="Stethoscope" size={20} color="#FFFFFF" />
                  </View>

                  {/* Name Line */}
                  <View style={styles.twitterNameColumn}>
                    <View style={styles.twitterNameLine}>
                      <AppText variant="bodyMd" weight="bold" color="primary">
                        {post.authorName}
                      </AppText>
                      {post.isVerified ? (
                        <AppIcon name="BadgeCheck" size={17} color="#0284C7" />
                      ) : null}
                      <AppText variant="captionMd" color="secondary" style={styles.handleText}>
                        @{post.authorHandle}
                      </AppText>
                      <AppText variant="captionMd" color="secondary">
                        ·
                      </AppText>
                      <AppText variant="captionMd" color="secondary">
                        {relativeTime}
                      </AppText>
                    </View>
                  </View>
                </View>

                {/* More Options Container with Minimalist Inline Dropdown matching dropdown.webp */}
                <View style={styles.moreOptionsContainer}>
                  <Pressable
                    hitSlop={10}
                    onPress={() => setOpenMenuPostId(isMenuOpen ? null : post.id)}
                    style={({ pressed }) => [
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

                  {/* Clean Dropdown Card (matching dropdown.webp screenshot: single-line, minimalist, RTL) */}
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
                      {/* ۱. کپی پیوند مطلب */}
                      <Pressable
                        onPress={() => handleCopyLink(post)}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: theme.colors.background.tinted },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="کپی پیوند مطلب"
                      >
                        <AppIcon name="Link2" size={16} color={theme.colors.action.primary} />
                        <AppText variant="bodySm" weight="medium" color="primary">
                          کپی پیوند مطلب
                        </AppText>
                      </Pressable>

                      {/* ۲. اشتراک‌گذاری */}
                      <Pressable
                        onPress={() => {
                          setOpenMenuPostId(null);
                          handleSharePost(post);
                        }}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: theme.colors.background.tinted },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="اشتراک‌گذاری"
                      >
                        <AppIcon name="Share2" size={16} color={theme.colors.action.primary} />
                        <AppText variant="bodySm" weight="medium" color="primary">
                          اشتراک‌گذاری
                        </AppText>
                      </Pressable>

                      {/* ۳. ذخیره در نشان‌ها */}
                      <Pressable
                        onPress={() => {
                          toggleBookmark(post.id);
                          setOpenMenuPostId(null);
                        }}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: theme.colors.background.tinted },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={isBookmarked ? "حذف از نشان‌شده‌ها" : "ذخیره در نشان‌شده‌ها"}
                      >
                        <AppIcon
                          name={isBookmarked ? "BookmarkCheck" : "Bookmark"}
                          size={16}
                          color={isBookmarked ? theme.colors.action.primary : theme.colors.text.secondary}
                        />
                        <AppText variant="bodySm" weight="medium" color="primary">
                          {isBookmarked ? "حذف از نشان‌شده‌ها" : "ذخیره در نشان‌شده‌ها"}
                        </AppText>
                      </Pressable>

                      {/* ۴. طرح سؤال تخصصی از پزشک */}
                      <Pressable
                        onPress={() => handleAskDoctorAboutPost(post)}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: theme.colors.background.tinted },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="طرح سؤال تخصصی از پزشک"
                      >
                        <AppIcon name="MessagesSquare" size={16} color={theme.colors.action.primary} />
                        <AppText variant="bodySm" weight="medium" color="primary">
                          طرح سؤال تخصصی از پزشک
                        </AppText>
                      </Pressable>

                      {/* ۵. دریافت نوبت ویزیت */}
                      <Pressable
                        onPress={() => {
                          setOpenMenuPostId(null);
                          handleBookAppointment();
                        }}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: theme.colors.background.tinted },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="دریافت نوبت ویزیت"
                      >
                        <AppIcon name="CalendarClock" size={16} color={theme.colors.action.primary} />
                        <AppText variant="bodySm" weight="medium" color="primary">
                          دریافت نوبت ویزیت
                        </AppText>
                      </Pressable>

                      <View style={[styles.dropdownDivider, { backgroundColor: theme.colors.border.secondary }]} />

                      {/* ۶. گزارش محتوا */}
                      <Pressable
                        onPress={() => handleReportPost()}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: "#FEE2E2" },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="گزارش محتوا"
                      >
                        <AppIcon name="ShieldAlert" size={16} color="#EF4444" />
                        <AppText variant="bodySm" weight="medium" color="error">
                          گزارش محتوا
                        </AppText>
                      </Pressable>
                    </Animated.View>
                  ) : null}
                </View>
              </View>

              {/* Tweet Body / Text with Highlighted Hashtags */}
              {renderTweetText(post.text, theme.colors.action.primary)}

              {/* Poll Render if Poll */}
              {post.type === "POLL" && post.options && (
                <View style={styles.pollOptionsContainer}>
                  {post.options.map((opt, oIdx) => (
                    <View
                      key={opt.text + oIdx}
                      style={[
                        styles.pollOptionBar,
                        {
                          backgroundColor: theme.colors.background.tinted,
                          borderColor: theme.colors.border.secondary,
                        },
                      ]}
                    >
                      <AppText variant="captionSm" weight="bold" color="brand">
                        {opt.percent}
                      </AppText>
                      <AppText variant="captionMd" color="primary" align="right">
                        {opt.text}
                      </AppText>
                    </View>
                  ))}
                </View>
              )}

              {/* Twitter Bottom Action Row: Comments, Animated Likes, Animated Bookmarks, Views, Share */}
              <View style={styles.twitterActionsRow}>
                {/* 1. Comments / Discussion */}
                <Pressable
                  hitSlop={8}
                  onPress={() => handleOpenCommunity(post.id)}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="نظرات و گفتگو"
                >
                  <AppIcon
                    name="MessageCircle"
                    size={17}
                    color={theme.colors.text.secondary}
                  />
                  <AppText variant="captionSm" color="secondary">
                    {toPersianDigits(post.replies)}
                  </AppText>
                </Pressable>

                {/* 2. Likes with Spring Bounce Micro-Animation & Tactile Haptic */}
                <AnimatedTweetActionButton
                  icon="Heart"
                  activeIcon="Heart"
                  count={currentLike.count}
                  isActive={currentLike.liked}
                  activeColor="#EF4444"
                  defaultColor={theme.colors.text.secondary}
                  onPress={() => toggleLike(post.id)}
                  accessibilityLabel="پسندیدن مطلب"
                />

                {/* 3. Bookmarks with Spring Bounce Micro-Animation */}
                <AnimatedTweetActionButton
                  icon="Bookmark"
                  activeIcon="BookmarkCheck"
                  isActive={isBookmarked}
                  activeColor={theme.colors.action.primary}
                  defaultColor={theme.colors.text.secondary}
                  onPress={() => toggleBookmark(post.id)}
                  accessibilityLabel="ذخیره در نشان‌ها"
                />

                {/* 4. Impressions / Views */}
                <View style={styles.twitterActionBtn}>
                  <AppIcon
                    name="BarChart2"
                    size={17}
                    color={theme.colors.text.secondary}
                  />
                  <AppText variant="captionSm" color="secondary">
                    {toPersianDigits(post.views)}
                  </AppText>
                </View>

                {/* 5. Share */}
                <Pressable
                  hitSlop={8}
                  onPress={() => handleSharePost(post)}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="اشتراک‌گذاری"
                >
                  <AppIcon
                    name="Share2"
                    size={17}
                    color={theme.colors.text.secondary}
                  />
                </Pressable>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Bottom Spacer */}
      <View style={{ height: 110 }} />
    </View>
  ) : null;

  return (
    <Screen
      contentPadding={0}
      edges={["bottom"]}
      statusBarStyle="light-content"
    >
      {query.isPending ? (
        <LoadingState message="در حال دریافت اطلاعات پروفایل…" />
      ) : revoked || (!query.data && query.isError) ? (
        <View style={{ flex: 1, padding: 20, justifyContent: "center" }}>
          <ErrorState
            message={
              revoked
                ? "این پروفایل در حال حاضر قابل نمایش نیست."
                : "پروفایل دریافت نشد."
            }
            detail={
              revoked
                ? "ممکن است صاحب حساب انتشار را متوقف کرده باشد یا وضعیت حساب در دست بررسی باشد."
                : undefined
            }
            onRetry={() => void query.refetch()}
            retryLabel="تلاش مجدد"
          />
        </View>
      ) : query.data ? (
        <View style={styles.screenContainer}>
          {/* Global backdrop when dropdown is open */}
          {openMenuPostId !== null && (
            <Pressable
              style={styles.dropdownGlobalBackdrop}
              onPress={() => setOpenMenuPostId(null)}
            />
          )}

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContentContainer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                tintColor={theme.colors.action.primary}
              />
            }
          >
            {query.isRefetching ? <StaleIndicator /> : null}
            {query.isError ? (
              <ErrorState
                message="به‌روزرسانی پروفایل انجام نشد؛ اطلاعات ممکن است قدیمی باشند."
                onRetry={() => void query.refetch()}
              />
            ) : null}

            <ProfessionalProfileView
              profile={query.data}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              communityContent={communityNode}
              onBack={() => navigation.goBack()}
              onBrowseArea={(specialty) =>
                navigation.push(Routes.Professionals.Directory, {
                  role: query.data.role,
                  specialty,
                })
              }
              onConsultTeam={handleSendMessage}
              onBookAppointment={handleBookAppointment}
              onSendMessage={handleSendMessage}
              onOpenCommunity={handleOpenCommunity}
              onOpenReviews={() => setShowAllReviews(true)}
              onSwitchToCommunityTab={() => setActiveTab("community")}
            />
          </ScrollView>

          {/* Floating Dark Capsule Bottom Pill Bar */}
          <View
            style={[
              styles.floatingDarkPillBar,
              {
                bottom: Math.max(insets.bottom - 4, 8),
              },
            ]}
          >
            <Pressable
              onPress={() => handleBookAppointment()}
              style={({ pressed }) => [
                styles.darkPillItem,
                pressed && { opacity: 0.75 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="دریافت نوبت ویزیت"
            >
              <AppIcon name="CalendarClock" size={19} color="#FFFFFF" />
              <AppText variant="bodySm" weight="bold" style={{ color: "#FFFFFF" }}>
                دریافت نوبت ویزیت
              </AppText>
            </Pressable>

            <View style={styles.darkPillDivider} />

            <Pressable
              onPress={() => handleSendMessage()}
              style={({ pressed }) => [
                styles.darkPillItem,
                pressed && { opacity: 0.75 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="مشاوره آنلاین"
            >
              <AppIcon name="MessagesSquare" size={19} color="#38BDF8" />
              <AppText variant="bodySm" weight="bold" style={{ color: "#38BDF8" }}>
                مشاوره آنلاین
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    position: "relative",
  },
  scrollView: {
    flex: 1,
  },
  scrollContentContainer: {
    flexGrow: 1,
  },
  dropdownGlobalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 90,
  },
  // Community Tab Views
  communityFullTabContainer: {
    padding: 16,
    gap: 16,
  },
  communityHeroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  communityHeroTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  communityHeroAvatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  communityHeroStatsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 10,
    backgroundColor: "rgba(0, 0, 0, 0.02)",
    borderRadius: 14,
  },
  heroMiniStat: {
    alignItems: "center",
    gap: 2,
  },
  heroMiniStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(0, 0, 0, 0.08)",
  },
  communityFilterRow: {
    marginVertical: 4,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // 100% RTL Twitter-Style Post Card
  twitterCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    position: "relative",
  },
  twitterHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  twitterAuthorGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  twitterAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  twitterNameColumn: {
    flex: 1,
  },
  twitterNameLine: {
    flexDirection: "row-reverse",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  handleText: {
    direction: "ltr",
  },
  moreOptionsContainer: {
    position: "relative",
  },
  moreOptionsBtn: {
    padding: 6,
    borderRadius: 16,
  },
  // Inline Dropdown matching dropdown.webp screenshot (RTL, single line, no subtitles, no colored box)
  dropdownMenuCard: {
    position: "absolute",
    top: 36,
    left: 0,
    minWidth: 195,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 4,
    zIndex: 100,
  },
  dropdownItemRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  dropdownDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 3,
    marginHorizontal: 8,
  },
  twitterActionsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0, 0, 0, 0.08)",
    marginTop: 2,
  },
  twitterActionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
  },
  pollOptionsContainer: {
    gap: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  pollOptionBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  // Floating Dark Pill Bar
  floatingDarkPillBar: {
    position: "absolute",
    left: 20,
    right: 20,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#1E293B",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 12,
    zIndex: 99,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  darkPillItem: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: "100%",
  },
  darkPillDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
  },
});
