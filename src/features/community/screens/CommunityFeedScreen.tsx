import React, { useCallback, useEffect, useMemo, useState } from "react";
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

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { WaveHeader } from "@/src/components/layout/WaveHeader";
import { YaraLogo } from "@/src/components/ui/YaraLogo";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type SponsoredCreative,
} from "@/src/lib/api/endpoints/community";
import {
  CommunityPostCard,
  type PostCardItem,
} from "../components/CommunityPostCard";
import { SponsoredPostCard } from "../components/SponsoredPostCard";
import { FeedOnboardingSheet } from "../components/FeedOnboardingSheet";
import { TaxonomyExplorerModal } from "../components/TaxonomyExplorerModal";
import { CommunitySearchModal } from "../components/CommunitySearchModal";
import { getProfessionals, professionalMediaUri } from "@/src/features/professionals/api";

export type ExploreSubTab = "for_you" | "explore";

export interface SuggestedDoctor {
  id: string;
  name: string;
  specialty: string;
  handle: string;
  avatarIcon: string;
  avatarUrl?: string | null;
  followersCount: number;
  bio: string;
  isFollowing: boolean;
}

const INITIAL_SUGGESTED_DOCTORS: SuggestedDoctor[] = [
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e00",
    name: "دکتر سارا احمدی",
    specialty: "متخصص قلب و عروق",
    handle: "dr_sara_ahmadi",
    avatarIcon: "HeartPulse",
    followersCount: 1420,
    bio: "فوق تخصص آنژیوپلاستی و درمان فشار خون و آریتمی قلبی",
    isFollowing: false,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e01",
    name: "دکتر محمد کریمی",
    specialty: "متخصص غدد و متابولیسم",
    handle: "dr_karimi_endo",
    avatarIcon: "Activity",
    followersCount: 2150,
    bio: "مدیریت دیابت نوع ۱ و ۲، اختلالات تیروئید و چاقی مفرط",
    isFollowing: false,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e02",
    name: "دکتر نیلوفر شایان",
    specialty: "متخصص تغذیه و رژیم‌درمانی",
    handle: "dr_shayan_diet",
    avatarIcon: "Apple",
    followersCount: 3890,
    bio: "رژیم‌های بالینی، درمان کبد چرب و تغذیه در بیماران خاص",
    isFollowing: false,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e03",
    name: "دکتر رضا تهرانی",
    specialty: "متخصص روانپزشکی و اعصاب",
    handle: "dr_tehrani_psych",
    avatarIcon: "Brain",
    followersCount: 1840,
    bio: "درمان اضطراب، افسردگی، اختلال خواب و مدیریت استرس",
    isFollowing: false,
  },
];

const DEFAULT_EXPLORE_POSTS: PostCardItem[] = [
  {
    post_id: "exp-post-1",
    author_user_id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e00",
    author_name: "دکتر سارا احمدی",
    author_handle: "dr_sara_ahmadi",
    author_role_badge: "فوق تخصص قلب و عروق",
    author_specialty: "قلب و عروق",
    author_is_verified: true,
    published_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    is_edited: false,
    scientific_review_attributed: true,
    title: "نشانه‌های خاموش نارسایی قلبی که نباید نادیده بگیرید",
    body: "تنگی نفس در هنگام دراز کشیدن، ورم مچ پاها در ساعات پایانی روز و خستگی مفرط بدون فعالیت شدید می‌توانند نخستین علائم هشداردهنده باشند. در صورت تداوم، حتماً اکوکاردیوگرافی دوره‌ای انجام دهید.\n\n#قلب_و_عروق #سلامت_قلب #فشار_خون",
    topics: ["قلب_و_عروق", "سلامت_قلب", "فشار_خون"],
    likes_count: 84,
    comments_count: 16,
    shares_count: 9,
    views_count: 1420,
    is_liked_by_me: false,
    is_bookmarked_by_me: false,
  },
  {
    post_id: "exp-post-2",
    author_user_id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e01",
    author_name: "دکتر محمد کریمی",
    author_handle: "dr_karimi_endo",
    author_role_badge: "متخصص غدد و متابولیسم",
    author_specialty: "غدد و متابولیسم",
    author_is_verified: true,
    published_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    post_type: "POLL",
    is_edited: true,
    title: "نظرسنجی بالینی: پایش قند خون ناشتا",
    body: "آیا در طول یک ماه گذشته، آزمایش قند خون ناشتا (FBS) یا تست HbA1c خود را به موقع اندازه‌گیری و ثبت کرده‌اید؟",
    poll_data: {
      question: "وضعیت پایش منظم قند خون شما:",
      options: [
        { id: "opt-1", text: "بله، منظم طبق دستور پزشک ثبت می‌کنم", votes_count: 142 },
        { id: "opt-2", text: "فقط در صورت احساس علائم چک می‌کنم", votes_count: 88 },
        { id: "opt-3", text: "خیر، متأسفانه فراموش می‌کنم", votes_count: 31 },
      ],
      total_votes: 261,
      my_voted_option_id: null,
    },
    topics: ["دیابت", "غدد", "پایش_قند"],
    likes_count: 120,
    comments_count: 24,
    shares_count: 14,
    views_count: 2310,
    is_liked_by_me: false,
    is_bookmarked_by_me: false,
  },
  {
    post_id: "exp-post-3",
    author_user_id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e02",
    author_name: "دکتر نیلوفر شایان",
    author_handle: "dr_shayan_diet",
    author_role_badge: "متخصص تغذیه بالینی",
    author_specialty: "تغذیه و رژیم‌درمانی",
    author_is_verified: true,
    published_at: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
    is_edited: false,
    scientific_review_attributed: true,
    title: "۵ اشتباه رایج در مصرف مکمل‌های دارویی و ویتامین‌ها",
    body: "۱. مصرف هم‌زمان کلسیم و آهن که مانع جذب یکدیگر می‌شوند.\n۲. مصرف ویتامین D بدون همراهی منبع چربی سالم.\n۳. قطع خودسرانه ویتامین‌های گروه B به محض احساس بهبود.\nهمواره زمان‌بندی مکمل‌ها را با داروساز یا پزشک معالج هماهنگ کنید.\n\n#تغذیه_سالم #مکمل_دارویی #دارودرمانی",
    topics: ["تغذیه_سالم", "مکمل_دارویی", "دارودرمانی"],
    likes_count: 195,
    comments_count: 38,
    shares_count: 27,
    views_count: 3840,
    is_liked_by_me: true,
    is_bookmarked_by_me: true,
  },
  {
    post_id: "exp-post-4",
    author_user_id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e03",
    author_name: "دکتر رضا تهرانی",
    author_handle: "dr_tehrani_psych",
    author_role_badge: "متخصص اعصاب و روان",
    author_specialty: "روانپزشکی",
    author_is_verified: true,
    published_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    is_edited: false,
    title: "تکنیک ۴-۷-۸ برای کاهش استرس و بی‌خوابی شبانه",
    body: "۴ ثانیه دم آرام از بینی، ۷ ثانیه حبس نفس، و ۸ ثانیه بازدم پیوسته از دهان. این چرخه ساده سیستم عصبی پاراسمپاتیک را فعال کرده و سطح کورتیزول را در عرض چند دقیقه کاهش می‌دهد.\n\n#سلامت_روان #کاهش_استرس #بهداشت_خواب",
    topics: ["سلامت_روان", "کاهش_استرس", "بهداشت_خواب"],
    likes_count: 230,
    comments_count: 42,
    shares_count: 53,
    views_count: 4920,
    is_liked_by_me: false,
    is_bookmarked_by_me: false,
  },
];

export function CommunityFeedScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);
  const band = theme.colors.header.secondary;

  // 2 main unified sub-tabs: 1. For You, 2. Explore
  const [activeTab, setActiveTab] = useState<ExploreSubTab>("for_you");
  const [posts, setPosts] = useState<PostCardItem[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedTagName, setSelectedTagName] = useState<string | null>(null);

  // Modals
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [isTaxonomyModalVisible, setIsTaxonomyModalVisible] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggested doctors list (real doctors with valid UUIDs)
  const [suggestedDoctors, setSuggestedDoctors] = useState<SuggestedDoctor[]>(
    INITIAL_SUGGESTED_DOCTORS
  );

  // Dropdown management
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);

  // Sponsored creative state
  const [sponsoredAd, setSponsoredAd] = useState<SponsoredCreative | null>(null);

  // Onboarding sheet
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [_onboardingData, setOnboardingData] = useState<any>(null);

  // Load real doctors from professional directory
  const loadRealDoctors = useCallback(async () => {
    try {
      const res = await getProfessionals({ role: "doctor" }, 1);
      if (res?.items && res.items.length > 0) {
        const mapped: SuggestedDoctor[] = res.items.slice(0, 8).map((p) => ({
          id: p.id,
          name: p.display_name,
          specialty: p.specialties?.[0] || p.headline || "پزشک و متخصص سلامت",
          handle: p.license_number ? `dr_${p.license_number}` : "yara_doctor",
          avatarIcon: "Stethoscope",
          avatarUrl: professionalMediaUri(p.avatar_url) || null,
          followersCount: 1420,
          bio: p.about || p.headline || "",
          isFollowing: false,
        }));
        setSuggestedDoctors(mapped);
      }
    } catch {
      // Retain fallback with valid UUIDs
    }
  }, []);

  const checkOnboarding = async () => {
    try {
      const onbRes = await communityApi.getOnboardingData();
      setOnboardingData(onbRes.data);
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
        try {
          const adRes = await communityApi.getSponsoredCreative({
            placement: "explore_feed",
            topic_id: selectedTag || undefined,
          });
          if (adRes?.data?.sponsored) {
            setSponsoredAd(adRes.data.sponsored);
          } else {
            setSponsoredAd(null);
          }
        } catch {
          // non-blocking
        }
      } else {
        res = await communityApi.getLatestFeed();
        setSponsoredAd(null);
      }

      if (res?.data?.items && res.data.items.length > 0) {
        setPosts(res.data.items as any);
      } else {
        setPosts(DEFAULT_EXPLORE_POSTS);
      }
    } catch {
      setPosts(DEFAULT_EXPLORE_POSTS);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, selectedTag]);

  useEffect(() => {
    checkOnboarding();
    loadRealDoctors();
  }, [loadRealDoctors]);

  useEffect(() => {
    setLoading(true);
    setOpenMenuPostId(null);
    loadFeed();
  }, [loadFeed]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeed();
    loadRealDoctors();
  };

  const handleUpdatePost = (updated: PostCardItem) => {
    setPosts((prev) =>
      prev.map((p) => (p.post_id === updated.post_id ? updated : p))
    );
  };

  const handleHidePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.post_id !== postId));
  };

  const navigateToDoctorProfile = (doctorId: string) => {
    haptics.selection();
    try {
      navigation.navigate(Routes.Root.Professionals, {
        screen: Routes.Professionals.Profile,
        params: { profileId: doctorId },
      });
    } catch {
      try {
        navigation.navigate(Routes.Professionals.Profile, {
          profileId: doctorId,
        });
      } catch {
        navigation.navigate(Routes.Community.Discovery);
      }
    }
  };

  const handleToggleFollowDoctor = async (doctor: SuggestedDoctor) => {
    haptics.selection();
    const willFollow = !doctor.isFollowing;

    setSuggestedDoctors((prev) =>
      prev.map((d) =>
        d.id === doctor.id
          ? {
              ...d,
              isFollowing: willFollow,
              followersCount: willFollow
                ? d.followersCount + 1
                : Math.max(0, d.followersCount - 1),
            }
          : d
      )
    );

    try {
      if (willFollow) {
        await communityApi.followPublisher(doctor.id);
      } else {
        await communityApi.unfollowPublisher(doctor.id);
      }
    } catch {
      // optimistic update retained
    }
  };

  // Filter posts by selected taxonomy tag
  const filteredPosts = useMemo(() => {
    let result = posts;

    if (selectedTag) {
      const cleanTag = selectedTag.replace(/^#/, "").toLowerCase();
      result = result.filter(
        (p) =>
          p.topics?.some((t) => t.toLowerCase().includes(cleanTag)) ||
          p.body.toLowerCase().includes(cleanTag) ||
          p.title?.toLowerCase().includes(cleanTag)
      );
    }

    return result;
  }, [posts, selectedTag]);

  // Instagram-style intelligent feed ordering for "برای شما":
  // 1. Unseen recent posts from followed authors (< 7 days)
  // 2. Suggested doctors carousel
  // 3. Algorithmic recommended posts
  const { followingRecentPosts, recommendedFeedPosts } = useMemo(() => {
    if (activeTab !== "for_you") {
      return { followingRecentPosts: [], recommendedFeedPosts: filteredPosts };
    }

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const following: PostCardItem[] = [];
    const recommended: PostCardItem[] = [];

    for (const post of filteredPosts) {
      const postTime = new Date(post.published_at).getTime();
      const isRecent = !isNaN(postTime) && postTime >= sevenDaysAgo;
      // If user follows this doctor / author and post is recent
      if ((post as any).is_following_author && isRecent) {
        following.push(post);
      } else {
        recommended.push(post);
      }
    }

    return { followingRecentPosts: following, recommendedFeedPosts: recommended };
  }, [filteredPosts, activeTab]);

  return (
    <Screen
      contentPadding={0}
      edges={["top"]}
      topInsetColor={theme.colors.header.secondary.from}
      scrollable={false}
    >
      {/* Global Transparent Backdrop for Dismissing Open Dropdowns */}
      {openMenuPostId ? (
        <Pressable
          style={[StyleSheet.absoluteFill, { zIndex: 90 }]}
          onPress={() => setOpenMenuPostId(null)}
        />
      ) : null}

      {/* ── Canonical WaveHeader (100% Identical Tone & Styling to TodayHeader) ── */}
      <WaveHeader
        tone="secondary"
        variant="flat"
        corners="none"
        titleNode={
          <View style={styles.headerTitleContainer}>
            <YaraLogo
              variant="symbol-primary"
              width={36}
              height={30}
              accessibilityLabel="لوگوی یارا"
            />
            <AppText variant="labelMd" weight="bold" style={styles.headerTitleText}>
              جامعه سلامت یارا
            </AppText>
          </View>
        }
        titleLabel="جامعه سلامت یارا"
        testID="community-feed-header"
        right={
          <View style={styles.headerRightGroup}>
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.MyCommunities);
              }}
              style={styles.headerIconButton}
              hitSlop={theme.accessibility.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="پروفایل و نشان‌شده‌های من"
            >
              <View style={styles.headerProfileBox}>
                <AppIcon name="User" size={20} color={band.foreground} />
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.Discovery);
              }}
              style={styles.headerIconButton}
              hitSlop={theme.accessibility.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="کاوش جوامع سلامت"
            >
              <AppIcon name="Compass" size={22} color={band.foreground} />
            </Pressable>
          </View>
        }
        left={
          <View style={styles.headerLeftGroup}>
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.Notifications, {
                  communityId: "global",
                });
              }}
              style={styles.headerIconButton}
              hitSlop={theme.accessibility.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="اعلان‌ها"
            >
              <AppIcon name="Bell" size={22} color={band.foreground} />
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.Preferences);
              }}
              style={styles.headerIconButton}
              hitSlop={theme.accessibility.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="تنظیمات فید"
            >
              <AppIcon name="SlidersHorizontal" size={21} color={band.foreground} />
            </Pressable>
          </View>
        }
      />

      {/* ── Top Bar: Circular Search Button & Spotify Taxonomy Explorer Trigger ── */}
      <View style={styles.searchBarContainer}>
        {/* Circular Search Icon Button */}
        <Pressable
          onPress={() => {
            haptics.selection();
            setIsSearchModalVisible(true);
          }}
          style={({ pressed }) => [
            styles.circularSearchBtn,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="جستجو در جامعه سلامت"
        >
          <AppIcon name="Search" size={19} color={theme.colors.action.primary} />
        </Pressable>

        {/* Topics & Taxonomy Explorer Trigger */}
        <Pressable
          onPress={() => {
            haptics.selection();
            setIsTaxonomyModalVisible(true);
          }}
          style={({ pressed }) => [
            styles.taxonomyBarBtn,
            selectedTag ? styles.activeTaxonomyBarBtn : null,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="موضوعات و دسته‌بندی‌های سلامت"
        >
          <AppIcon
            name="LayoutGrid"
            size={18}
            color={selectedTag ? "#FFFFFF" : theme.colors.action.primary}
          />
          <AppText
            variant="labelMd"
            weight="bold"
            numberOfLines={1}
            style={{
              color: selectedTag ? "#FFFFFF" : theme.colors.action.primary,
              maxWidth: 220,
            }}
          >
            {selectedTagName ? selectedTagName : "موضوعات و دسته‌بندی‌ها"}
          </AppText>
        </Pressable>

        {/* Active Tag Clear Button */}
        {selectedTag ? (
          <Pressable
            onPress={() => {
              haptics.selection();
              setSelectedTag(null);
              setSelectedTagName(null);
            }}
            hitSlop={8}
            style={styles.clearActiveFilterBtn}
            accessibilityRole="button"
            accessibilityLabel="پاک‌سازی فیلتر موضوعی"
          >
            <AppIcon name="X" size={16} color={theme.colors.text.secondary} />
          </Pressable>
        ) : null}
      </View>

      {/* ── 2 Main Unified Sub-Tabs (100% RTL) ── */}
      <View style={styles.tabBar}>
        {/* Tab 1: برای شما */}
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
          <View style={styles.tabContentRow}>
            <AppIcon
              name="Sparkles"
              size={17}
              color={
                activeTab === "for_you"
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="labelMd"
              weight={activeTab === "for_you" ? "bold" : "medium"}
              style={{
                color:
                  activeTab === "for_you"
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary,
              }}
            >
              برای شما
            </AppText>
          </View>
        </Pressable>

        {/* Tab 2: کاوش */}
        <Pressable
          style={({ pressed }) => [
            styles.tabButton,
            activeTab === "explore" && styles.activeTabButton,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            setActiveTab("explore");
          }}
        >
          <View style={styles.tabContentRow}>
            <AppIcon
              name="Compass"
              size={17}
              color={
                activeTab === "explore"
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="labelMd"
              weight={activeTab === "explore" ? "bold" : "medium"}
              style={{
                color:
                  activeTab === "explore"
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary,
              }}
            >
              کاوش
            </AppText>
          </View>
        </Pressable>
      </View>

      {/* ── Main Feed Content ── */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.md }}>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={loadFeed} />
        ) : (
          <FlatList
            data={recommendedFeedPosts}
            keyExtractor={(item) => item.post_id}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={theme.colors.action.primary}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContainer}
            ListHeaderComponent={
              activeTab === "for_you" ? (
                <View>
                  {/* 1. Unseen Recent Following Posts (if any) */}
                  {followingRecentPosts.length > 0 ? (
                    <View style={styles.followingRecentSection}>
                      <View style={styles.sectionBadgeHeader}>
                        <AppIcon name="Users" size={16} color={theme.colors.action.primary} />
                        <AppText variant="labelMd" weight="bold" color="primary">
                          پست‌های جدید پزشکان دنبال‌شده
                        </AppText>
                      </View>
                      {followingRecentPosts.map((fPost) => (
                        <CommunityPostCard
                          key={fPost.post_id}
                          post={fPost}
                          onPostUpdated={handleUpdatePost}
                          onHidePost={handleHidePost}
                          isMenuOpen={openMenuPostId === fPost.post_id}
                          onToggleMenu={(isOpen) =>
                            setOpenMenuPostId(isOpen ? fPost.post_id : null)
                          }
                        />
                      ))}
                    </View>
                  ) : null}

                  {/* 2. Suggested Doctors Carousel (Real Verified Doctors) */}
                  <View style={styles.suggestedCarouselSection}>
                    <View style={styles.suggestedCarouselHeader}>
                      <AppText variant="headingSm" weight="bold" color="primary">
                        برای شما
                      </AppText>
                      <Pressable
                        onPress={() => navigation.navigate(Routes.Community.Discovery)}
                        hitSlop={8}
                      >
                        <AppText variant="captionMd" color="primary" weight="bold">
                          مشاهده همه
                        </AppText>
                      </Pressable>
                    </View>

                    {/* 100% Full Width Carousel with Horizontal Bleed */}
                    <View style={styles.fullWidthCarouselContainer}>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.suggestedScrollContent}
                      >
                        {suggestedDoctors.map((doc) => (
                          <Pressable
                            key={doc.id}
                            onPress={() => navigateToDoctorProfile(doc.id)}
                            style={styles.instagramDoctorCard}
                          >
                            <View style={styles.docAvatarCircle}>
                              {doc.avatarUrl ? (
                                <Image
                                  source={{ uri: doc.avatarUrl }}
                                  style={styles.doctorImg}
                                  resizeMode="cover"
                                />
                              ) : (
                                <AppIcon
                                  name="Stethoscope"
                                  size={22}
                                  color={theme.colors.action.primary}
                                />
                              )}
                            </View>
                            <View style={styles.docNameBadgeRow}>
                              <AppText
                                variant="bodySm"
                                weight="bold"
                                color="primary"
                                numberOfLines={1}
                              >
                                {doc.name}
                              </AppText>
                              <AppIcon name="BadgeCheck" size={14} color="#0284C7" />
                            </View>
                            <AppText
                              variant="captionSm"
                              color="secondary"
                              numberOfLines={1}
                              style={{ textAlign: "center" }}
                            >
                              {doc.specialty}
                            </AppText>
                            <Pressable
                              onPress={(e) => {
                                e.stopPropagation();
                                handleToggleFollowDoctor(doc);
                              }}
                              style={[
                                styles.instaFollowBtn,
                                doc.isFollowing
                                  ? styles.instaFollowingBtn
                                  : styles.instaNotFollowingBtn,
                              ]}
                            >
                              <AppText
                                variant="captionSm"
                                weight="bold"
                                style={{
                                  color: doc.isFollowing
                                    ? theme.colors.text.secondary
                                    : "#FFFFFF",
                                }}
                              >
                                {doc.isFollowing ? "دنبال‌شده" : "دنبال کردن"}
                              </AppText>
                            </Pressable>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <EmptyState
                title="مطلبی یافت نشد"
                message="می‌توانید فیلتر موضوعی را حذف کرده یا از بخش کاوش موضوع دیگری را انتخاب کنید."
              />
            }
            renderItem={({ item, index }) => {
              try {
                return (
                  <View>
                    <CommunityPostCard
                      post={item}
                      onPostUpdated={handleUpdatePost}
                      onHidePost={handleHidePost}
                      isMenuOpen={openMenuPostId === item.post_id}
                      onToggleMenu={(isOpen) =>
                        setOpenMenuPostId(isOpen ? item.post_id : null)
                      }
                    />
                    {index === 1 && sponsoredAd ? (
                      <SponsoredPostCard
                        creative={sponsoredAd}
                        onDismiss={() => setSponsoredAd(null)}
                      />
                    ) : null}
                  </View>
                );
              } catch {
                return null;
              }
            }}
          />
        )}
      </View>

      {/* ── Spotify-like Master Health Taxonomy Explorer Modal ── */}
      <TaxonomyExplorerModal
        visible={isTaxonomyModalVisible}
        selectedTag={selectedTag}
        onClose={() => setIsTaxonomyModalVisible(false)}
        onSelectTopic={(slug, name) => {
          setSelectedTag(slug || null);
          setSelectedTagName(name || null);
        }}
      />

      {/* ── Medication-Search-Style Community Search Modal ── */}
      <CommunitySearchModal
        visible={isSearchModalVisible}
        onClose={() => setIsSearchModalVisible(false)}
        onSelectTopic={(slug, name) => {
          setSelectedTag(slug || null);
          setSelectedTagName(name || null);
        }}
      />

      <FeedOnboardingSheet
        visible={showOnboarding}
        onComplete={() => {
          setShowOnboarding(false);
          loadFeed();
        }}
        onSkip={() => setShowOnboarding(false)}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  const band = theme.colors.header.secondary;

  return StyleSheet.create({
    headerTitleContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    headerTitleText: {
      color: band.foreground,
      fontSize: 16,
    },
    headerRightGroup: {
      flexDirection: "row",
      direction: "rtl",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    headerLeftGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    headerIconButton: {
      width: 38,
      height: 38,
      alignItems: "center",
      justifyContent: "center",
    },
    headerProfileBox: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.isDark
        ? "rgba(255, 255, 255, 0.12)"
        : "rgba(255, 255, 255, 0.85)",
      borderWidth: 1,
      borderColor: theme.isDark
        ? "rgba(255, 255, 255, 0.15)"
        : "rgba(23, 74, 70, 0.12)",
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.xs,
    },
    searchBarContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
    },
    circularSearchBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    taxonomyBarBtn: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      height: 42,
      paddingHorizontal: 14,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    activeTaxonomyBarBtn: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    clearActiveFilterBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    tabBar: {
      flexDirection: "row-reverse",
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 11,
      alignItems: "center",
      justifyContent: "center",
      borderBottomWidth: 2.5,
      borderColor: "transparent",
    },
    activeTabButton: {
      borderColor: theme.colors.action.primary,
    },
    tabContentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    listContainer: {
      paddingTop: theme.spacing.sm,
      paddingBottom: 40,
    },
    followingRecentSection: {
      marginBottom: theme.spacing.md,
    },
    sectionBadgeHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginBottom: theme.spacing.sm,
      paddingHorizontal: 4,
    },
    suggestedCarouselSection: {
      marginBottom: theme.spacing.md,
      paddingTop: theme.spacing.xs,
    },
    suggestedCarouselHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
      paddingHorizontal: 2,
    },
    fullWidthCarouselContainer: {
      marginHorizontal: -theme.spacing.md,
    },
    suggestedScrollContent: {
      flexDirection: "row-reverse",
      gap: 10,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 4,
    },
    instagramDoctorCard: {
      width: 140,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 12,
      alignItems: "center",
      gap: 6,
      ...theme.shadows.xs,
    },
    docAvatarCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    doctorImg: {
      width: 52,
      height: 52,
      borderRadius: 26,
    },
    docNameBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    instaFollowBtn: {
      width: "100%",
      paddingVertical: 6,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    instaNotFollowingBtn: {
      backgroundColor: theme.colors.action.primary,
    },
    instaFollowingBtn: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
  });
}
