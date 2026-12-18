import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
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
import { Header } from "@/src/components/layout/Header";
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
import {
  SponsoredPostCard,
} from "../components/SponsoredPostCard";
import type { SponsoredCreative } from "@/src/lib/api/endpoints/community";

export type ExploreSubTab = "global" | "following";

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

  // 2 main explore sub-tabs: 1. Global Explore, 2. Following Feed
  const [activeTab, setActiveTab] = useState<ExploreSubTab>("global");
  const [posts, setPosts] = useState<PostCardItem[]>([]);
  const [trendingTags, setTrendingTags] = useState<any[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggested doctors for empty following state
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
        communityApi.listHashtags({ featured_only: false, limit: 12 }),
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
      if (activeTab === "global") {
        res = await communityApi.getForYouFeed();
        // Load targeted sponsored ad creative for explore feed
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
        res = await communityApi.getFollowingFeed();
        setSponsoredAd(null);
      }

      if (res?.data?.items && res.data.items.length > 0) {
        setPosts(res.data.items);
      } else {
        // High quality fallback feed for rich initial experience
        if (activeTab === "global") {
          setPosts(DEFAULT_EXPLORE_POSTS);
        } else {
          // Check if any doctors are followed
          const followedDocs = suggestedDoctors.filter((d) => d.isFollowing);
          if (followedDocs.length > 0) {
            const followedIds = new Set(followedDocs.map((d) => d.id));
            const filtered = DEFAULT_EXPLORE_POSTS.filter((p) =>
              followedIds.has(p.author_user_id || "")
            );
            setPosts(filtered.length > 0 ? filtered : [DEFAULT_EXPLORE_POSTS[0]]);
          } else {
            setPosts([]);
          }
        }
      }
    } catch {
      if (activeTab === "global") {
        setPosts(DEFAULT_EXPLORE_POSTS);
      } else {
        setPosts([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, suggestedDoctors]);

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
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.author_name.toLowerCase().includes(q) ||
          p.author_specialty?.toLowerCase().includes(q) ||
          p.title?.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q)
      );
    }

    return result;
  }, [posts, selectedTag, searchQuery]);

  return (
    <Screen scrollable={false}>
      {/* Global Transparent Backdrop for Dismissing Open Dropdowns */}
      {openMenuPostId ? (
        <Pressable
          style={StyleSheet.absoluteFillObject}
          onPress={() => setOpenMenuPostId(null)}
          zIndex={90}
        />
      ) : null}

      {/* ── Top Header ── */}
      <Header
        title="اکسپلور سلامت"
        showBack={false}
        trailing={
          <Pressable
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Community.Preferences);
            }}
            style={({ pressed }) => [
              styles.headerActionBtn,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="تنظیمات علایق فید"
          >
            <AppIcon
              name="SlidersHorizontal"
              size={18}
              color={theme.colors.action.primary}
            />
          </Pressable>
        }
      />

      {/* ── Search Bar ── */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchInputWrapper}>
          <AppIcon
            name="Search"
            size={18}
            color={theme.colors.text.tertiary}
            style={styles.searchIcon}
          />
          <TextInput
            placeholder="جستجوی موضوعات پزشکی، مقالات و پزشکان..."
            placeholderTextColor={theme.colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: theme.colors.text.primary }]}
            textAlign="right"
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery("")}
              hitSlop={8}
              style={styles.clearSearchBtn}
            >
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* ── 2 Main Explore Sub-Tabs (100% RTL) ── */}
      <View style={styles.tabBar}>
        {/* Tab 1: اکسپلور کلی (Global Explore) */}
        <Pressable
          style={({ pressed }) => [
            styles.tabButton,
            activeTab === "global" && styles.activeTabButton,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            setActiveTab("global");
          }}
        >
          <View style={styles.tabContentRow}>
            <AppIcon
              name="Compass"
              size={18}
              color={
                activeTab === "global"
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="labelMd"
              weight={activeTab === "global" ? "bold" : "medium"}
              style={{
                color:
                  activeTab === "global"
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary,
              }}
            >
              اکسپلور کلی
            </AppText>
          </View>
        </Pressable>

        {/* Tab 2: دنبال‌شده‌ها (Following Feed) */}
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
              size={18}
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
      </View>

      {/* ── Trending Hashtags & Topics Carousel ── */}
      {trendingTags.length > 0 ? (
        <View style={styles.tagsCarouselContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tagsCarousel}
          >
            {/* "All" chip */}
            <Pressable
              style={({ pressed }) => [
                styles.trendingChip,
                selectedTag === null && styles.activeTrendingChip,
                { opacity: pressed ? theme.motion.pressed.opacity : 1 },
              ]}
              onPress={() => {
                haptics.selection();
                setSelectedTag(null);
              }}
            >
              <AppText
                variant="captionMd"
                weight={selectedTag === null ? "bold" : "medium"}
                style={{
                  color:
                    selectedTag === null
                      ? "#FFFFFF"
                      : theme.colors.text.secondary,
                }}
              >
                همه موضوعات
              </AppText>
            </Pressable>

            {trendingTags.map((tag) => {
              const tagText = tag.display_name.replace(/^#/, "");
              const isSelected = selectedTag === tagText;
              return (
                <Pressable
                  key={tag.hashtag_id}
                  style={({ pressed }) => [
                    styles.trendingChip,
                    isSelected && styles.activeTrendingChip,
                    { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setSelectedTag(isSelected ? null : tagText);
                  }}
                >
                  <AppText
                    variant="captionMd"
                    weight={isSelected ? "bold" : "medium"}
                    style={{
                      color: isSelected
                        ? "#FFFFFF"
                        : theme.colors.action.primary,
                    }}
                  >
                    #{tagText}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* ── Main Feed Content ── */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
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
            ListEmptyComponent={
              activeTab === "following" ? (
                <View style={styles.emptyFollowingContainer}>
                  <EmptyState
                    title="هنوز هیچ پزشکی را دنبال نکرده‌اید"
                    message="برای مشاهده جدیدترین مقالات و توصیه‌های بالینی، متخصصان برتر زیر را دنبال کنید:"
                  />

                  {/* ── Suggested Doctors List ── */}
                  <View style={styles.suggestedSection}>
                    <View style={styles.suggestedHeader}>
                      <AppText variant="headingSm" weight="bold" color="primary">
                        👨‍⚕️ پزشکان و متخصصان پیشنهادی
                      </AppText>
                    </View>

                    {suggestedDoctors.map((doc) => (
                      <View key={doc.id} style={styles.suggestedDoctorCard}>
                        <View style={styles.doctorInfoRow}>
                          <View
                            style={[
                              styles.docAvatar,
                              { backgroundColor: theme.colors.action.primaryFaint },
                            ]}
                          >
                            <AppIcon
                              name="Stethoscope"
                              size={22}
                              color={theme.colors.action.primary}
                            />
                          </View>

                          <View style={styles.docTextCol}>
                            <View style={styles.docNameLine}>
                              <AppText
                                variant="bodyMd"
                                weight="bold"
                                color="primary"
                              >
                                {doc.name}
                              </AppText>
                              <AppIcon
                                name="BadgeCheck"
                                size={16}
                                color="#0284C7"
                              />
                            </View>
                            <AppText variant="captionSm" color="secondary">
                              {doc.specialty}
                            </AppText>
                            <AppText
                              variant="captionSm"
                              color="tertiary"
                              style={{ marginTop: 2 }}
                            >
                              {doc.followersCount.toLocaleString("fa-IR")} دنبال‌کننده
                            </AppText>
                          </View>
                        </View>

                        <Pressable
                          onPress={() => handleToggleFollowDoctor(doc)}
                          style={[
                            styles.followButton,
                            doc.isFollowing
                              ? styles.followingButton
                              : styles.notFollowingButton,
                          ]}
                        >
                          <AppText
                            variant="captionMd"
                            weight="bold"
                            style={{
                              color: doc.isFollowing
                                ? theme.colors.text.secondary
                                : "#FFFFFF",
                            }}
                          >
                            {doc.isFollowing ? "دنبال‌شده ✓" : "دنبال کردن"}
                          </AppText>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                <EmptyState
                  title="مطلبی با این عنوان یافت نشد"
                  message="می‌توانید عبارت جستجو را تغییر دهید یا فیلتر دسته‌بندی را حذف نمایید."
                />
              )
            }
            renderItem={({ item, index }) => (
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
            )}
          />
        )}
      </View>

      {/* ── Floating Action Button (New Post / Question) ── */}
      <Pressable
        style={({ pressed }) => [
          styles.fabButton,
          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
        ]}
        onPress={() => {
          haptics.selection();
          navigation.navigate(Routes.Community.CreatePost, {
            communityId: "global",
          });
        }}
        accessibilityRole="button"
        accessibilityLabel="ثبت مطلب یا پرسش جدید"
      >
        <AppIcon name="PenTool" size={18} color="#FFFFFF" />
        <AppText variant="labelMd" style={styles.fabText}>
          ثبت مطلب جدید
        </AppText>
      </Pressable>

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
  return StyleSheet.create({
    headerActionBtn: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[4],
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primaryFaint,
      justifyContent: "center",
      alignItems: "center",
    },
    searchBarContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.background.surface,
    },
    searchInputWrapper: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.md,
      height: 42,
    },
    searchIcon: {
      marginLeft: theme.spacing.xs,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      paddingVertical: 0,
    },
    clearSearchBtn: {
      padding: 4,
    },
    tabBar: {
      flexDirection: "row-reverse",
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tabButton: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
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
    tagsCarouselContainer: {
      backgroundColor: theme.colors.background.surface,
      paddingVertical: theme.spacing.xs,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tagsCarousel: {
      flexDirection: "row-reverse",
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xs,
    },
    trendingChip: {
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.pill,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 6,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    activeTrendingChip: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    listContainer: {
      paddingTop: theme.spacing.md,
      paddingBottom: 90,
    },
    emptyFollowingContainer: {
      paddingTop: theme.spacing.md,
    },
    suggestedSection: {
      marginTop: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    suggestedHeader: {
      marginBottom: theme.spacing.xs,
      alignItems: "flex-end",
    },
    suggestedDoctorCard: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    doctorInfoRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    docAvatar: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.pill,
      justifyContent: "center",
      alignItems: "center",
    },
    docTextCol: {
      flex: 1,
      alignItems: "flex-end",
    },
    docNameLine: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    followButton: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      minWidth: 84,
      alignItems: "center",
      justifyContent: "center",
    },
    notFollowingButton: {
      backgroundColor: theme.colors.action.primary,
    },
    followingButton: {
      backgroundColor: theme.colors.background.tinted,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    fabButton: {
      position: "absolute",
      bottom: 24,
      left: 20,
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.action.primary,
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: theme.radius.pill,
      gap: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    fabText: {
      color: "#FFFFFF",
      fontWeight: "bold",
    },
  });
}
