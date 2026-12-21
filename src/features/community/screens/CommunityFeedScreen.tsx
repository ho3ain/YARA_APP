import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { WaveHeader } from "@/src/components/ui/WaveHeader";
import { YaraLogo } from "@/src/components/brand/YaraLogo";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import { communityApi } from "@/src/lib/api/endpoints/community";
import { FeedOnboardingSheet } from "../components/FeedOnboardingSheet";
import {
  CommunityPostCard,
  type PostCardItem,
} from "../components/CommunityPostCard";
import { SponsoredPostCard } from "../components/SponsoredPostCard";
import type { SponsoredCreative } from "@/src/lib/api/endpoints/community";
import { normalizePersianText } from "@/src/utils/persianNormalizer";

export type ExploreSubTab = "for_you" | "following" | "latest";

interface SuggestedDoctor {
  id: string;
  name: string;
  specialty: string;
  handle: string;
  avatarIcon: string;
  followersCount: number;
  bio: string;
  isFollowing: boolean;
}

const INITIAL_SUGGESTED_DOCTORS: SuggestedDoctor[] = [
  {
    id: "doc-1",
    name: "دکتر سارا احمدی",
    specialty: "متخصص قلب و عروق",
    handle: "dr_sara_ahmadi",
    avatarIcon: "HeartPulse",
    followersCount: 1420,
    bio: "فوق تخصص آنژیوپلاستی و درمان فشار خون و آریتمی قلبی",
    isFollowing: false,
  },
  {
    id: "doc-2",
    name: "دکتر محمد کریمی",
    specialty: "متخصص غدد و متابولیسم",
    handle: "dr_karimi_endo",
    avatarIcon: "Activity",
    followersCount: 2150,
    bio: "مدیریت دیابت نوع ۱ و ۲، اختلالات تیروئید و چاقی مفرط",
    isFollowing: false,
  },
  {
    id: "doc-3",
    name: "دکتر نیلوفر شایان",
    specialty: "متخصص تغذیه و رژیم‌درمانی",
    handle: "dr_shayan_diet",
    avatarIcon: "Apple",
    followersCount: 3890,
    bio: "رژیم‌های بالینی، درمان کبد چرب و تغذیه در بیماران خاص",
    isFollowing: false,
  },
  {
    id: "doc-4",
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
    author_user_id: "doc-1",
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
    author_user_id: "doc-2",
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
    author_user_id: "doc-3",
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
    author_user_id: "doc-4",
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

  // 3 main explore sub-tabs: 1. For You, 2. Following, 3. Latest
  const [activeTab, setActiveTab] = useState<ExploreSubTab>("for_you");
  const [posts, setPosts] = useState<PostCardItem[]>([]);
  const [trendingTags, setTrendingTags] = useState<any[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchSubmitted, setIsSearchSubmitted] = useState(false);
  const [isTopicModalVisible, setIsTopicModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggested doctors list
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

  const checkOnboardingAndTags = async () => {
    try {
      const [onbRes, tagsRes] = await Promise.all([
        communityApi.getOnboardingData(),
        communityApi.listHashtags({ featured_only: false, limit: 16 }),
      ]);
      setOnboardingData(onbRes.data);
      if (tagsRes.data && tagsRes.data.length > 0) {
        setTrendingTags(tagsRes.data);
      } else {
        setTrendingTags([
          { hashtag_id: "t1", display_name: "قلب_و_عروق", slug: "cardiology" },
          { hashtag_id: "t2", display_name: "دیابت_و_غدد", slug: "diabetes" },
          { hashtag_id: "t3", display_name: "تغذیه_سالم", slug: "nutrition" },
          { hashtag_id: "t4", display_name: "سلامت_روان", slug: "mental-health" },
          { hashtag_id: "t5", display_name: "دارودرمانی", slug: "pharmacology" },
          { hashtag_id: "t6", display_name: "ورزش_درمانی", slug: "fitness" },
          { hashtag_id: "t7", display_name: "پوست_و_زیبایی", slug: "dermatology" },
          { hashtag_id: "t8", display_name: "سلامت_کودکان", slug: "pediatrics" },
        ]);
      }
      if (onbRes.data && !onbRes.data.has_completed_onboarding) {
        setShowOnboarding(true);
      }
    } catch {
      setTrendingTags([
        { hashtag_id: "t1", display_name: "قلب_و_عروق", slug: "cardiology" },
        { hashtag_id: "t2", display_name: "دیابت_و_غدد", slug: "diabetes" },
        { hashtag_id: "t3", display_name: "تغذیه_سالم", slug: "nutrition" },
        { hashtag_id: "t4", display_name: "سلامت_روان", slug: "mental-health" },
        { hashtag_id: "t5", display_name: "دارودرمانی", slug: "pharmacology" },
      ]);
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
      } else if (activeTab === "following") {
        res = await communityApi.getFollowingFeed();
        setSponsoredAd(null);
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
    checkOnboardingAndTags();
  }, []);

  useEffect(() => {
    setLoading(true);
    setOpenMenuPostId(null);
    loadFeed();
  }, [loadFeed]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeed();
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

  // Filter posts by search query and selected hashtag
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

    if (searchQuery.trim()) {
      const q = normalizePersianText(searchQuery.trim());
      result = result.filter(
        (p) =>
          normalizePersianText(p.author_name).includes(q) ||
          normalizePersianText(p.author_specialty || "").includes(q) ||
          normalizePersianText(p.title || "").includes(q) ||
          normalizePersianText(p.body).includes(q)
      );
    }

    return result;
  }, [posts, selectedTag, searchQuery]);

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
      {!isSearchSubmitted ? (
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
      ) : (
        <WaveHeader
          tone="secondary"
          variant="flat"
          corners="none"
          titleNode={
            <View style={styles.headerTitleContainer}>
              <AppText variant="headingSm" weight="bold" style={styles.headerTitleText}>
                {`نتایج: "${searchQuery}"`}
              </AppText>
            </View>
          }
          titleLabel={`نتایج جستجو برای ${searchQuery}`}
          right={
            <Pressable
              onPress={() => {
                setIsSearchSubmitted(false);
                setSearchQuery("");
              }}
              style={styles.headerIconButton}
              hitSlop={theme.accessibility.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="بازگشت به فید اصلی"
            >
              <AppIcon name="ChevronRight" size={24} color={band.foreground} />
            </Pressable>
          }
          left={
            <Pressable
              onPress={() => {
                setSearchQuery("");
                setIsSearchSubmitted(false);
              }}
              style={styles.headerIconButton}
              hitSlop={theme.accessibility.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="پاک‌سازی جستجو"
            >
              <AppIcon name="X" size={20} color={band.foreground} />
            </Pressable>
          }
        />
      )}

      {/* ── Top Search Bar & Topic Picker Row ── */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchInputWrapper}>
          <AppIcon
            name="Search"
            size={18}
            color={theme.colors.text.tertiary}
            style={styles.searchIcon}
          />
          <TextInput
            placeholder="جستجوی بیماری‌ها، علائم، داروها و متخصصان..."
            placeholderTextColor={theme.colors.text.tertiary}
            value={searchQuery}
            onChangeText={(t) => {
              setSearchQuery(t);
              if (t.trim().length === 0) {
                setIsSearchSubmitted(false);
              }
            }}
            onSubmitEditing={() => {
              if (searchQuery.trim().length > 0) {
                haptics.selection();
                setIsSearchSubmitted(true);
              }
            }}
            style={[styles.searchInput, { color: theme.colors.text.primary }]}
            textAlign="right"
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => {
                setSearchQuery("");
                setIsSearchSubmitted(false);
              }}
              hitSlop={8}
              style={styles.clearSearchBtn}
            >
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>

        {/* Filter Popup Trigger Button */}
        <Pressable
          onPress={() => {
            haptics.selection();
            setIsTopicModalVisible(true);
          }}
          style={({ pressed }) => [
            styles.topicFilterBtn,
            selectedTag ? styles.activeTopicFilterBtn : null,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
        >
          <AppIcon
            name="LayoutGrid"
            size={17}
            color={selectedTag ? "#FFFFFF" : theme.colors.action.primary}
          />
          <AppText
            variant="captionMd"
            weight="bold"
            style={{
              color: selectedTag ? "#FFFFFF" : theme.colors.action.primary,
            }}
          >
            {selectedTag ? `#${selectedTag}` : "موضوعات"}
          </AppText>
        </Pressable>
      </View>

      {/* ── 3 Main Explore Sub-Tabs (100% RTL) ── */}
      {!isSearchSubmitted ? (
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

          {/* Tab 2: دنبال‌شده‌ها */}
          <Pressable
            style={({ pressed }) => [
              styles.tabButton,
              activeTab === "following" && styles.activeTabButton,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            onPress={() => {
              haptics.selection();
              setActiveTab("following");
            }}
          >
            <View style={styles.tabContentRow}>
              <AppIcon
                name="Users"
                size={17}
                color={
                  activeTab === "following"
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelMd"
                weight={activeTab === "following" ? "bold" : "medium"}
                style={{
                  color:
                    activeTab === "following"
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary,
                }}
              >
                دنبال‌شده‌ها
              </AppText>
            </View>
          </Pressable>

          {/* Tab 3: جدیدترین‌ها */}
          <Pressable
            style={({ pressed }) => [
              styles.tabButton,
              activeTab === "latest" && styles.activeTabButton,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            onPress={() => {
              haptics.selection();
              setActiveTab("latest");
            }}
          >
            <View style={styles.tabContentRow}>
              <AppIcon
                name="Clock"
                size={17}
                color={
                  activeTab === "latest"
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelMd"
                weight={activeTab === "latest" ? "bold" : "medium"}
                style={{
                  color:
                    activeTab === "latest"
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary,
                }}
              >
                جدیدترین‌ها
              </AppText>
            </View>
          </Pressable>
        </View>
      ) : null}

      {/* ── Main Feed Content ── */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.md }}>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={loadFeed} />
        ) : (
          <FlatList
            data={filteredPosts}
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
              !isSearchSubmitted && activeTab === "for_you" ? (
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
                            <AppIcon
                              name="Stethoscope"
                              size={20}
                              color={theme.colors.action.primary}
                            />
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
              ) : null
            }
            ListEmptyComponent={
              <EmptyState
                title="مطلبی یافت نشد"
                message="می‌توانید عبارت جستجو را تغییر دهید یا فیلتر موضوعی را حذف نمایید."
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

      {/* ── Topic / Hashtag Selection Modal Bottom Sheet ── */}
      <Modal
        visible={isTopicModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsTopicModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setIsTopicModalVisible(false)}
        >
          <Pressable style={styles.modalSheetCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeaderRow}>
              <AppText variant="headingSm" weight="bold" color="primary">
                🏷️ انتخاب حوزه و برچسب سلامت
              </AppText>
              <Pressable
                onPress={() => setIsTopicModalVisible(false)}
                hitSlop={8}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalTopicsGrid}
              showsVerticalScrollIndicator={false}
            >
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setSelectedTag(null);
                  setIsTopicModalVisible(false);
                }}
                style={[
                  styles.modalTopicPill,
                  selectedTag === null ? styles.modalTopicPillActive : null,
                ]}
              >
                <AppText
                  variant="bodySm"
                  weight={selectedTag === null ? "bold" : "medium"}
                  style={{
                    color: selectedTag === null ? "#FFFFFF" : theme.colors.text.primary,
                  }}
                >
                  همه موضوعات سلامت
                </AppText>
              </Pressable>

              {trendingTags.map((tag) => {
                const tagText = tag.display_name.replace(/^#/, "");
                const isSelected = selectedTag === tagText;
                return (
                  <Pressable
                    key={tag.hashtag_id}
                    onPress={() => {
                      haptics.selection();
                      setSelectedTag(isSelected ? null : tagText);
                      setIsTopicModalVisible(false);
                    }}
                    style={[
                      styles.modalTopicPill,
                      isSelected ? styles.modalTopicPillActive : null,
                    ]}
                  >
                    <AppText
                      variant="bodySm"
                      weight={isSelected ? "bold" : "medium"}
                      style={{
                        color: isSelected ? "#FFFFFF" : theme.colors.text.primary,
                      }}
                    >
                      #{tagText}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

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
      gap: 8,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.background.surface,
    },
    searchInputWrapper: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.sm,
      height: 40,
    },
    searchIcon: {
      marginLeft: theme.spacing.xs,
    },
    searchInput: {
      flex: 1,
      fontSize: 13.5,
      paddingVertical: 0,
    },
    clearSearchBtn: {
      padding: 4,
    },
    topicFilterBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      height: 40,
      paddingHorizontal: 12,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    activeTopicFilterBtn: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    tabBar: {
      flexDirection: "row-reverse",
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 10,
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
      gap: 5,
    },
    listContainer: {
      paddingTop: theme.spacing.sm,
      paddingBottom: 40,
    },
    suggestedCarouselSection: {
      marginBottom: theme.spacing.sm,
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
      width: 138,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 10,
      alignItems: "center",
      gap: 4,
    },
    docAvatarCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.action.primaryFaint,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 2,
    },
    docNameBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
    },
    instaFollowBtn: {
      marginTop: 4,
      paddingVertical: 5,
      paddingHorizontal: 12,
      borderRadius: theme.radius.pill,
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
    },
    instaNotFollowingBtn: {
      backgroundColor: theme.colors.action.primary,
    },
    instaFollowingBtn: {
      backgroundColor: theme.colors.background.tinted,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    modalSheetCard: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.xl,
      borderTopRightRadius: theme.radius.xl,
      padding: theme.spacing.lg,
      maxHeight: "75%",
    },
    modalHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.md,
    },
    modalCloseBtn: {
      padding: 4,
    },
    modalTopicsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
      paddingBottom: 24,
    },
    modalTopicPill: {
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    modalTopicPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
  });
}
