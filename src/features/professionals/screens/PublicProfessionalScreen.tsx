import React, { useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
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
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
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

export function PublicProfessionalScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [communityFilter, setCommunityFilter] = useState<string>("ALL");
  const [isCommunityJoined, setIsCommunityJoined] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);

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

  const toggleLike = (postId: string) => {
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
  };

  const toggleBookmark = (postId: string) => {
    setBookmarksState((prev) => ({
      ...prev,
      [postId]: !prev[postId],
    }));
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
  const authorHandle = "dr_sadeghi";

  const fullCommunityFeed = [
    {
      id: "full-1",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      authorName,
      authorHandle,
      isVerified: true,
      timeAgo: "۲ ساعت پیش",
      title: "راهنمای جامع مدیریت و کنترل پرفشاری خون در منزل",
      text: "پرفشاری خون یکی از مهم‌ترین عوامل خطر بیماری‌های قلبی است. اندازه‌گیری منظم روزانه، ثبت در جدول پایش و اصلاح الگوی مصرف نمک گام اول کنترل است. #سلامت_قلب #پیشگیری #template",
      specialty: "قلب و عروق",
      replies: 82,
      reposts: 45,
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
      timeAgo: "۱ روز پیش",
      title: "تداخلات شایع مکمل‌های کلسیم و ویتامین D با داروهای قلبی",
      text: "بررسی بالینی نشان می‌دهد مصرف هم‌زمان مکمل کلسیم با برخی داروهای فشار خون نیازمند فاصله حداقل ۳ ساعته است. حتماً قبل از مصرف با پزشک مشورت نمایید. #تداخل_دارویی #داروسازی",
      specialty: "داروسازی بالینی",
      replies: 34,
      reposts: 28,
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
      timeAgo: "۳ روز پیش",
      title: "نظرسنجی: میانگین ساعت خواب شبانه شما در طول هفته چند ساعت است؟",
      text: "کیفیت و مدت زمان خواب شبانه نقش تعیین‌کننده‌ای در سلامت قلب، تقویت حافظه و تنظیم فشار خون دارد. میانگین خواب شما چقدر است؟ #نظرسنجی_سلامت",
      specialty: "مغز و اعصاب",
      replies: 120,
      reposts: 64,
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
      timeAgo: "۵ روز پیش",
      title: "لزوم مصرف کامل دوره آنتی‌بیوتیک حتی پس از بهبود علائم",
      text: "قطع زودهنگام آنتی‌بیوتیک پس از رفع تب یا درد، عامل اصلی بروز مقاومت میکروبی در جامعه است. دوره تجویزی را دقیقاً تا پایان ادامه دهید. #نکته_بالینی #آنتی_بیوتیک",
      specialty: "داروسازی بالینی",
      replies: 19,
      reposts: 31,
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

      {/* Feed List: Twitter-Style Cards Matching the Attached Design */}
      <View style={{ gap: 14 }}>
        {filteredPosts.map((post) => {
          const currentLike = likesState[post.id] || { liked: false, count: post.likes };
          const isBookmarked = Boolean(bookmarksState[post.id]);

          return (
            <Pressable
              key={post.id}
              onPress={() => handleOpenCommunity(post.id)}
              style={({ pressed }) => [
                styles.twitterCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                },
                pressed && { opacity: 0.96 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`پست ${post.authorName}: ${post.title}`}
            >
              {/* Header: Avatar, Name, Verified Badge, Handle, Dot, Timestamp, More Options */}
              <View style={styles.twitterHeaderRow}>
                <View style={styles.twitterAuthorGroup}>
                  {/* Twitter Blue Avatar */}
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
                        {post.timeAgo}
                      </AppText>
                    </View>
                  </View>
                </View>

                {/* More options (Three Dots) */}
                <Pressable
                  hitSlop={8}
                  onPress={() => {}}
                  style={styles.moreOptionsBtn}
                  accessibilityRole="button"
                  accessibilityLabel="گزینه‌های بیشتر"
                >
                  <AppIcon
                    name="MoreHorizontal"
                    size={18}
                    color={theme.colors.text.secondary}
                  />
                </Pressable>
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

              {/* Twitter Bottom Action Row: Replies, Reposts, Likes, Bookmarks, Views, Share */}
              <View style={styles.twitterActionsRow}>
                {/* 1. Replies */}
                <Pressable
                  hitSlop={8}
                  onPress={() => handleOpenCommunity(post.id)}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="پاسخ‌ها"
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

                {/* 2. Reposts */}
                <Pressable
                  hitSlop={8}
                  onPress={() => {}}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="بازنشر"
                >
                  <AppIcon
                    name="Repeat2"
                    size={17}
                    color={theme.colors.text.secondary}
                  />
                  <AppText variant="captionSm" color="secondary">
                    {toPersianDigits(post.reposts)}
                  </AppText>
                </Pressable>

                {/* 3. Likes (Red Heart) */}
                <Pressable
                  hitSlop={8}
                  onPress={() => toggleLike(post.id)}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="پسندیدن"
                >
                  <AppIcon
                    name="Heart"
                    size={17}
                    color={currentLike.liked ? "#EF4444" : theme.colors.text.secondary}
                  />
                  <AppText
                    variant="captionSm"
                    style={{
                      color: currentLike.liked
                        ? "#EF4444"
                        : theme.colors.text.secondary,
                      fontWeight: currentLike.liked ? "bold" : "normal",
                    }}
                  >
                    {toPersianDigits(currentLike.count)}
                  </AppText>
                </Pressable>

                {/* 4. Bookmarks */}
                <Pressable
                  hitSlop={8}
                  onPress={() => toggleBookmark(post.id)}
                  style={styles.twitterActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="ذخیره"
                >
                  <AppIcon
                    name="Bookmark"
                    size={17}
                    color={
                      isBookmarked
                        ? theme.colors.action.primary
                        : theme.colors.text.secondary
                    }
                  />
                  <AppText
                    variant="captionSm"
                    style={{
                      color: isBookmarked
                        ? theme.colors.action.primary
                        : theme.colors.text.secondary,
                      fontWeight: isBookmarked ? "bold" : "normal",
                    }}
                  >
                    {toPersianDigits(post.bookmarks)}
                  </AppText>
                </Pressable>

                {/* 5. Impressions / Analytics */}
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

                {/* 6. Share */}
                <Pressable
                  hitSlop={8}
                  onPress={() => {}}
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
  // Twitter-Style Post Card matching the attached design template
  twitterCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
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
  moreOptionsBtn: {
    padding: 4,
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
