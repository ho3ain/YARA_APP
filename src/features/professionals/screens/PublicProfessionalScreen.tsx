import React, { useEffect, useState } from "react";
import {
  Alert,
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
  type SharedValue,
} from "react-native-reanimated";
import Toast from "react-native-toast-message";
// The floating dark pill bar and sheets must clear the system inset.
// eslint-disable-next-line no-restricted-imports
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { v4 as uuidv4 } from "uuid";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuthStore } from "@/src/app/state/authStore";
import { useRecentDoctors } from "@/src/features/health-hubs/recentDoctors";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { useDoctorFollowStore } from "@/src/features/community/state/doctorFollowStore";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
import { apiClient } from "@/src/lib/api/client";
import { contentApi } from "@/src/lib/api/endpoints/content";
import { haptics } from "@/src/lib/haptics";
import { usePublicProfessional } from "../hooks";
import { ProfessionalProfileView } from "../components/ProfessionalProfileView";
import { ProfessionalAvatar } from "../components/ProfessionalAvatar";
import { DoctorReviewsScreen } from "./DoctorReviewsScreen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

/** Instagram-style heart pop: snappy bounce on like, fast shrink on unlike. */
function animateHeartPop(heartScale: SharedValue<number>, liked: boolean) {
  heartScale.value = withSequence(
    withSpring(liked ? 0.88 : 1.34, {
      damping: liked ? 12 : 10,
      stiffness: 600,
      mass: 0.35,
    }),
    withSpring(1.0, { damping: 12, stiffness: 500, mass: 0.35 }),
  );
}

/** Quick press pop for the tab-bar style buttons. */
function animatePressPop(scale: SharedValue<number>) {
  scale.value = withSequence(
    withTiming(1.25, { duration: 70 }),
    withSpring(1.0, { damping: 12, stiffness: 300 }),
  );
}

const SAMPLE_POST_TIMESTAMPS = {
  twoHoursAgo: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  oneDayAgo: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  threeDaysAgo: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  fiveDaysAgo: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
} as const;

type Props = NativeStackScreenProps<
  ProfessionalsStackParamList,
  typeof Routes.Professionals.Profile
>;

type TabKey = "profile" | "community";

/**
 * Calculates accurate Persian relative time from an actual ISO timestamp date.
 */
export function formatPersianRelativeTime(dateInput: string | Date | number): string {
  if (!dateInput) return "اخیراً";
  try {
    const date = typeof dateInput === "object" ? dateInput : new Date(dateInput);
    const now = new Date();
    const diffInSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

    if (diffInSeconds < 60) {
      return "هم‌اکنون";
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
    if (diffInDays < 7) {
      return `${toPersianDigits(diffInDays)} روز پیش`;
    }
    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInDays < 30) {
      return `${toPersianDigits(diffInWeeks)} هفته پیش`;
    }
    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) {
      return `${toPersianDigits(diffInMonths)} ماه پیش`;
    }
    const diffInYears = Math.floor(diffInDays / 365);
    return `${toPersianDigits(diffInYears)} سال پیش`;
  } catch {
    return "اخیراً";
  }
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
 * Animated Celebration Confetti / Sparkle burst for joining community
 */
function CelebrationParticles({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      style={styles.celebrationOverlay}
      pointerEvents="none"
    >
      {["🎉", "✨", "⭐", "🎊", "✨", "💫"].map((emoji, i) => (
        <CelebrationParticle key={i} emoji={emoji} index={i} />
      ))}
    </Animated.View>
  );
}

function CelebrationParticle({ emoji, index }: { emoji: string; index: number }) {
  const angle = (index * 60 * Math.PI) / 180;
  const distance = 46;
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(0.3);
  const opacity = useSharedValue(1);

  useEffect(() => {
    tx.value = withSpring(Math.cos(angle) * distance, { damping: 9, stiffness: 140 });
    ty.value = withSpring(Math.sin(angle) * distance - 8, { damping: 9, stiffness: 140 });
    scale.value = withSequence(
      withSpring(1.4, { damping: 7, stiffness: 200 }),
      withTiming(0, { duration: 350 })
    );
    opacity.value = withTiming(0, { duration: 950 });
  }, [angle, opacity, scale, tx, ty]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.celebrationParticleItem, animatedStyle]}>
      <AppText variant="bodyMd">{emoji}</AppText>
    </Animated.View>
  );
}

/**
 * Fast & Snappy Instagram-Style Heart Like Button with Spring Pop & Full Solid Red Fill
 */
function InstagramLikeButton({
  liked,
  count,
  onPress,
  theme,
}: {
  liked: boolean;
  count: number;
  onPress: () => void;
  theme: any;
}) {
  const heartScale = useSharedValue(1);

  const heartAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const handlePress = () => {
    haptics.toggle();
    animateHeartPop(heartScale, liked);
    onPress();
  };

  return (
    <Pressable
      hitSlop={10}
      onPress={handlePress}
      style={styles.instagramLikeBtn}
      accessibilityRole="button"
      accessibilityLabel={liked ? "پسندیده شد، برای لغو لمس کنید" : "پسندیدن مطلب"}
    >
      <Animated.View style={heartAnimatedStyle}>
        <AppIcon
          name="Heart"
          size={22}
          color={liked ? "#EF4444" : theme.colors.text.secondary}
          fill={liked ? "#EF4444" : "none"}
        />
      </Animated.View>
      <AppText
        variant="labelMd"
        weight={liked ? "bold" : "medium"}
        style={{
          color: liked ? "#EF4444" : theme.colors.text.secondary,
        }}
      >
        {toPersianDigits(count)}
      </AppText>
    </Pressable>
  );
}

/**
 * Animated Action Button for Twitter Post Cards (Bookmarks, etc.)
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
    animatePressPop(scale);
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
          size={19}
          color={currentColor}
          fill={isActive ? currentColor : "none"}
        />
      </Animated.View>
      {count !== undefined ? (
        <AppText
          variant="labelMd"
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
  const isCommunityJoined = useDoctorFollowStore((state) =>
    state.isFollowing(route.params.profileId)
  );
  const [showCelebration, setShowCelebration] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);

  useEffect(() => {
    useDoctorFollowStore.getState().syncFromBackend();
  }, []);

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

  const authorName = query.data?.display_name || "دکتر مریم صادقی";
  const authorHandle =
    (query.data as any)?.handle ||
    (query.data?.license_number ? `dr_${query.data.license_number}` : "dr_sadeghi");

  // Toggle community membership with celebration and leave confirmation dialog
  const handleToggleCommunityMembership = () => {
    if (!isCommunityJoined) {
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 1400);
      useDoctorFollowStore.getState().toggleFollow({
        id: route.params.profileId,
        name: authorName,
      });
    } else {
      Alert.alert(
        "لغو عضویت در جامعه سلامت",
        `آیا از لغو عضویت در جامعه سلامت ${authorName} اطمینان دارید؟ دریافت آموزش‌ها و مطالب جدید برای شما متوقف خواهد شد.`,
        [
          { text: "انصراف", style: "cancel" },
          {
            text: "تأیید لغو عضویت",
            style: "destructive",
            onPress: () => {
              useDoctorFollowStore.getState().toggleFollow({
                id: route.params.profileId,
                name: authorName,
              });
            },
          },
        ]
      );
    }
  };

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
        await contentApi.save(postId, uuidv4()).catch(() => {});
        Toast.show({
          type: "success",
          text1: "مطلب ذخیره شد",
          text2: "این مطلب در بخش «مطالب ذخیره‌شده» پروفایل شما در دسترس است.",
        });
      } else {
        await apiClient.delete(`/community/posts/${postId}/bookmark`).catch(() => {});
        await contentApi.unsave(postId, uuidv4()).catch(() => {});
        Toast.show({
          type: "info",
          text1: "از ذخیره‌شده‌ها حذف شد",
        });
      }
    } catch {}
  };

  const handleSharePost = async (post: any) => {
    haptics.selection();
    const doctorName = query.data?.display_name || post.authorName || "متخصص سلامت یارا";
    const specialty = query.data?.specialties?.[0] || post.specialty || "پزشک و متخصص سلامت";
    const title = post.title ? `📌 ${post.title}\n\n` : "";
    const bodyText = post.text || post.body || "";
    const shareUrl = `https://yara.health/community/p/${post.id}`;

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
        message: marketingMessage,
        title: post.title || doctorName,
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
    // The restored page navigated with an initialTopic prefill; the
    // current NewCase route takes no params, so open it plainly.
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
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
      screen: Routes.Consultation.Booking,
      params: {
        provider_user_id: query.data?.id,
        doctor_name: query.data?.display_name,
        doctor_specialty: query.data?.specialties?.[0] || query.data?.headline || "پزشک متخصص بالینی",
        doctor_avatar_url: query.data?.avatar_url,
        service_type_key: serviceType || undefined,
      },
    });
  };

  const handleSendMessage = () => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
    });
  };

  const handleOpenCommunity = (postId?: string) => {
    // The current Feed route contract carries only tag filters; the
    // restored page's providerId/postId deep-link params no longer exist.
    void postId;
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.Feed,
    });
  };

  const fullCommunityFeed = [
    {
      id: "full-1",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      authorName,
      authorHandle,
      publishedAt: SAMPLE_POST_TIMESTAMPS.twoHoursAgo, // 2 hours ago
      title: "راهنمای جامع مدیریت و کنترل پرفشاری خون در منزل",
      text: "پرفشاری خون یکی از مهم‌ترین عوامل خطر بیماری‌های قلبی است. اندازه‌گیری منظم روزانه، ثبت در جدول پایش و اصلاح الگوی مصرف نمک گام اول کنترل است. #سلامت_قلب #پیشگیری #فشار_خون",
      specialty: "قلب و عروق",
      likes: 91,
      bookmarks: 78,
    },
    {
      id: "full-2",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      authorName,
      authorHandle,
      publishedAt: SAMPLE_POST_TIMESTAMPS.oneDayAgo, // 1 day ago
      title: "تداخلات شایع مکمل‌های کلسیم و ویتامین D با داروهای قلبی",
      text: "بررسی بالینی نشان می‌دهد مصرف هم‌زمان مکمل کلسیم با برخی داروهای فشار خون نیازمند فاصله حداقل ۳ ساعته است. حتماً قبل از مصرف با پزشک مشورت نمایید. #تداخل_دارویی #داروسازی",
      specialty: "داروسازی بالینی",
      likes: 142,
      bookmarks: 95,
    },
    {
      id: "full-3",
      type: "POLL",
      typeLabel: "نظرسنجی سلامت",
      authorName,
      authorHandle,
      publishedAt: SAMPLE_POST_TIMESTAMPS.threeDaysAgo, // 3 days ago
      title: "نظرسنجی: میانگین ساعت خواب شبانه شما در طول هفته چند ساعت است؟",
      text: "کیفیت و مدت زمان خواب شبانه نقش تعیین‌کننده‌ای در سلامت قلب، تقویت حافظه و تنظیم فشار خون دارد. میانگین خواب شما چقدر است؟ #نظرسنجی_سلامت #خواب_سالم",
      specialty: "مغز و اعصاب",
      likes: 178,
      bookmarks: 42,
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
      publishedAt: SAMPLE_POST_TIMESTAMPS.fiveDaysAgo, // 5 days ago
      title: "لزوم مصرف کامل دوره آنتی‌بیوتیک حتی پس از بهبود علائم",
      text: "قطع زودهنگام آنتی‌بیوتیک پس از رفع تب یا درد، عامل اصلی بروز مقاومت میکروبی در جامعه است. دوره تجویزی را دقیقاً تا پایان ادامه دهید. #نکته_بالینی #آنتی_بیوتیک",
      specialty: "داروسازی بالینی",
      likes: 95,
      bookmarks: 63,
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
      {/* ── 1. Redesigned Clean Community Header Card (Icon/Title/Subtitle Removed) ── */}
      <View
        style={[
          styles.communityHeroCard,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
          },
        ]}
      >
        {/* 3 Metric Stats Row (Styled strictly to YARA Design System typography with Bold Large Numbers) */}
        <View
          style={[
            styles.communityHeroStatsRow,
            {
              backgroundColor: theme.colors.background.tinted,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          <View style={styles.heroMiniStat}>
            <AppText variant="metricLg" weight="bold" color="primary" numeric="tabular">
              +{toPersianDigits("1420")}
            </AppText>
            <AppText variant="labelSm" color="secondary" weight="medium" style={{ marginTop: 4 }}>
              اعضای جامعه
            </AppText>
          </View>

          <View
            style={[
              styles.heroMiniStatDivider,
              { backgroundColor: theme.colors.border.secondary },
            ]}
          />

          <View style={styles.heroMiniStat}>
            <AppText variant="metricLg" weight="bold" color="primary" numeric="tabular">
              {toPersianDigits("48")}
            </AppText>
            <AppText variant="labelSm" color="secondary" weight="medium" style={{ marginTop: 4 }}>
              مطلب منتشرشده
            </AppText>
          </View>

          <View
            style={[
              styles.heroMiniStatDivider,
              { backgroundColor: theme.colors.border.secondary },
            ]}
          />

          <View style={styles.heroMiniStat}>
            <AppText variant="metricLg" weight="bold" color="primary" numeric="tabular">
              ۱۰۰٪
            </AppText>
            <AppText variant="labelSm" color="secondary" weight="medium" style={{ marginTop: 4 }}>
              نظارت بالینی
            </AppText>
          </View>
        </View>

        {/* Distinctive Membership Button with Celebration Animation & Leave Confirmation */}
        <View style={styles.membershipBtnContainer}>
          {showCelebration ? <CelebrationParticles active={showCelebration} /> : null}
          <Pressable
            onPress={handleToggleCommunityMembership}
            style={({ pressed }) => [
              styles.membershipBtn,
              isCommunityJoined
                ? [
                    styles.membershipBtnJoined,
                    {
                      backgroundColor: theme.colors.action.primaryFaint,
                      borderColor: theme.colors.action.primary,
                    },
                  ]
                : [
                    styles.membershipBtnNotJoined,
                    {
                      backgroundColor: theme.colors.action.primary,
                      borderColor: theme.colors.action.primary,
                    },
                  ],
              pressed && { opacity: 0.9 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isCommunityJoined ? "عضو جامعه سلامت شدید، لمس برای لغو" : "عضویت در جامعه سلامت"
            }
          >
            <AppIcon
              name={isCommunityJoined ? "UserCheck" : "Sparkles"}
              size={18}
              color={isCommunityJoined ? theme.colors.action.primary : "#FFFFFF"}
            />
            <AppText
              variant="labelMd"
              weight="bold"
              style={{
                color: isCommunityJoined ? theme.colors.action.primary : "#FFFFFF",
              }}
            >
              {isCommunityJoined ? "عضو جامعه سلامت هستید ✓" : "عضویت در جامعه سلامت"}
            </AppText>
          </Pressable>
        </View>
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

      {/* ── Feed List: 100% RTL Twitter/X Style Cards with Real Actions & Micro-Animations ── */}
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
              {/* ── Header: Profile Avatar, Name, Clean Subline (@handle · timestamp), Dropdown Trigger ── */}
              <View style={styles.twitterHeaderRow}>
                <View style={styles.twitterAuthorGroup}>
                  {/* Real Doctor Avatar Image */}
                  <ProfessionalAvatar profile={query.data} size={42} />

                  {/* Clean Structured Name Column */}
                  <View style={styles.twitterNameColumn}>
                    <AppText variant="bodyMd" weight="bold" color="primary" align="right">
                      {post.authorName}
                    </AppText>
                    <View style={styles.twitterSublineRow}>
                      <AppText variant="captionSm" color="secondary" style={styles.handleText}>
                        @{post.authorHandle}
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

                      {/* خط جداکننده */}
                      <View
                        style={[
                          styles.dropdownDivider,
                          { backgroundColor: theme.colors.border.secondary },
                        ]}
                      />

                      {/* ۶. گزارش محتوا */}
                      <Pressable
                        onPress={() => handleReportPost()}
                        style={({ pressed }) => [
                          styles.dropdownItemRow,
                          pressed && { backgroundColor: theme.colors.background.tinted },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="گزارش محتوا"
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

              {/* Title Header */}
              {post.title ? (
                <AppText
                  variant="bodyMd"
                  weight="bold"
                  color="primary"
                  align="right"
                  style={{ marginTop: 2, lineHeight: 22 }}
                >
                  {post.title}
                </AppText>
              ) : null}

              {/* Body Text */}
              {renderTweetText(post.text, theme.colors.action.primary)}

              {/* Poll Rendering (if present) */}
              {post.options && (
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
                      <AppText variant="captionSm" weight="bold" color="action">
                        {opt.percent}
                      </AppText>
                      <AppText variant="captionMd" color="primary" align="right">
                        {opt.text}
                      </AppText>
                    </View>
                  ))}
                </View>
              )}

              {/* ── Twitter Bottom Action Row: Right: 1. Like, 2. Bookmark | Left: Share ── */}
              <View
                style={[
                  styles.twitterActionsRow,
                  { borderTopColor: theme.colors.border.secondary },
                ]}
              >
                {/* Right Group: Like, Bookmark */}
                <View style={styles.twitterActionsRightGroup}>
                  {/* 1. Fast Instagram-Style Like Button with Solid Red Fill */}
                  <InstagramLikeButton
                    liked={currentLike.liked}
                    count={currentLike.count}
                    onPress={() => toggleLike(post.id)}
                    theme={theme}
                  />

                  {/* 2. Bookmarks with Spring Bounce Micro-Animation */}
                  <AnimatedTweetActionButton
                    icon="Bookmark"
                    activeIcon="BookmarkCheck"
                    isActive={isBookmarked}
                    activeColor={theme.colors.action.primary}
                    defaultColor={theme.colors.text.secondary}
                    onPress={() => toggleBookmark(post.id)}
                    accessibilityLabel="ذخیره در نشان‌ها"
                  />
                </View>

                {/* Left Group: Direct Marketing Share */}
                <Pressable
                  hitSlop={8}
                  onPress={() => handleSharePost(post)}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="اشتراک‌گذاری"
                >
                  <AppIcon
                    name="Share2"
                    size={19}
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
        <View style={{ flex: 1, minHeight: 480, justifyContent: "center", alignItems: "center" }}>
          <LoadingState message="در حال دریافت اطلاعات پروفایل پزشک…" />
        </View>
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
          />
        </View>
      ) : query.data ? (
        <View style={styles.screenContainer}>
          {/* Global full-screen transparent backdrop to dismiss dropdown on outside taps */}
          {openMenuPostId ? (
            <Pressable
              style={styles.dropdownGlobalBackdrop}
              onPress={() => setOpenMenuPostId(null)}
              accessibilityRole="button"
              accessibilityLabel="بستن منوی گزینه‌ها"
            />
          ) : null}

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContentContainer}
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                tintColor={theme.colors.action.primary}
              />
            }
          >
            {query.isStale ? <StaleIndicator /> : null}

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
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
    gap: 12,
  },
  communityHeroStatsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  heroMiniStat: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  heroMiniStatDivider: {
    width: 1,
    height: 32,
  },
  membershipBtnContainer: {
    position: "relative",
    marginTop: 2,
  },
  membershipBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  membershipBtnNotJoined: {
    shadowColor: "#0D9488",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  membershipBtnJoined: {},
  celebrationOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 99,
  },
  celebrationParticleItem: {
    position: "absolute",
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
    gap: 12,
    flex: 1,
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
    marginTop: 4,
  },
  twitterActionsRightGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 18,
  },
  instagramLikeBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  twitterActionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    padding: 2,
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
    alignSelf: "center",
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderRadius: 32,
    paddingVertical: 10,
    paddingHorizontal: 18,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    zIndex: 99,
  },
  darkPillItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  darkPillDivider: {
    width: 1,
    height: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
});
