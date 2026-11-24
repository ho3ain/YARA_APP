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

export function PublicProfessionalScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [communityFilter, setCommunityFilter] = useState<string>("ALL");
  const [isCommunityJoined, setIsCommunityJoined] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);

  const query = usePublicProfessional(route.params.profileId);
  const status = (query.error as { status?: number } | null)?.status;
  const revoked = status === 404 || status === 403;
  const ownerId = useAuthStore((state) => state.user?.user_id);

  useEffect(() => {
    if (ownerId && query.data?.role === "doctor" && !query.isError && !revoked) {
      useRecentDoctors.getState().record(ownerId, query.data.id);
    }
  }, [ownerId, query.data?.id, query.data?.role, query.isError, revoked]);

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

  const fullCommunityFeed = [
    {
      id: "full-1",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      title: "راهنمای جامع مدیریت و کنترل پرفشاری خون در منزل",
      summary:
        "پرفشاری خون یکی از مهم‌ترین عوامل خطر بیماری‌های قلبی است. این راهنما اصول استاندارد اندازه‌گیری و اصلاح سبک زندگی را شرح می‌دهد.",
      specialty: "قلب و عروق",
      readingTime: "۵ دقیقه",
      views: 2450,
      likes: 184,
      clap: 48,
      insight: 36,
      heart: 29,
      hasReview: true,
      reviewerName: "دکتر مریم صادقی",
      reviewerSpecialty: "داروسازی بالینی",
      publishedAt: "۲ روز پیش",
    },
    {
      id: "full-2",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      title: "تداخلات شایع مکمل‌های کلسیم و ویتامین D با داروهای قلبی",
      summary:
        "بررسی بالینی تداخلات احتمالی کلسیم و ویتامین D با گلیکوزیدهای قلبی، بلوک‌کننده‌های کانال کلسیم و دیورتیک‌ها.",
      specialty: "داروسازی بالینی",
      readingTime: "۴ دقیقه",
      views: 1890,
      likes: 142,
      clap: 35,
      insight: 42,
      heart: 20,
      hasReview: true,
      reviewerName: "دکتر احسان باقری",
      reviewerSpecialty: "قلب و عروق",
      publishedAt: "۳ روز پیش",
    },
    {
      id: "full-3",
      type: "POLL",
      typeLabel: "نظرسنجی سلامت",
      title: "نظرسنجی: میانگین ساعت خواب شبانه شما در طول هفته چند ساعت است؟",
      summary:
        "کیفیت و مدت زمان خواب شبانه نقش تعیین‌کننده‌ای در سلامت قلب، حافظه و سیستم ایمنی بدن دارد.",
      specialty: "مغز و اعصاب",
      readingTime: "۱ دقیقه",
      views: 1250,
      likes: 78,
      totalVotes: 168,
      publishedAt: "۴ روز پیش",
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
      title: "نکته مهم: لزوم مصرف کامل دوره آنتی‌بیوتیک حتی پس از بهبود علائم",
      summary:
        "قطع زودهنگام آنتی‌بیوتیک عامل اصلی بروز مقاومت میکروبی در جامعه است. همیشه دوره تجویزی را تا پایان ادامه دهید.",
      specialty: "داروسازی بالینی",
      readingTime: "۲ دقیقه",
      views: 920,
      likes: 95,
      clap: 22,
      insight: 30,
      heart: 16,
      hasReview: false,
      publishedAt: "۵ روز پیش",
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
          {/* Top Segmented Tab Header Bar */}
          <View
            style={[
              styles.topTabHeaderBar,
              {
                paddingTop: Math.max(insets.top, 10),
                backgroundColor: theme.colors.background.surface,
                borderBottomColor: theme.colors.border.secondary,
              },
            ]}
          >
            <Pressable
              onPress={() => navigation.goBack()}
              hitSlop={12}
              style={styles.headerBackBtn}
            >
              <AppIcon name="ChevronLeft" size={22} color={theme.colors.text.primary} />
            </Pressable>

            {/* Segmented Controls: Profile vs Community */}
            <View
              style={[
                styles.segmentedTabsContainer,
                { backgroundColor: theme.colors.background.tinted },
              ]}
            >
              <Pressable
                onPress={() => setActiveTab("profile")}
                style={[
                  styles.segmentTabItem,
                  activeTab === "profile" && [
                    styles.segmentTabItemActive,
                    {
                      backgroundColor: theme.colors.background.surface,
                      ...theme.shadows.xs,
                    },
                  ],
                ]}
              >
                <AppText
                  variant="bodySm"
                  weight={activeTab === "profile" ? "bold" : "medium"}
                  color={activeTab === "profile" ? "action" : "secondary"}
                >
                  پروفایل و خدمات
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => setActiveTab("community")}
                style={[
                  styles.segmentTabItem,
                  activeTab === "community" && [
                    styles.segmentTabItemActive,
                    {
                      backgroundColor: theme.colors.background.surface,
                      ...theme.shadows.xs,
                    },
                  ],
                ]}
              >
                <AppText
                  variant="bodySm"
                  weight={activeTab === "community" ? "bold" : "medium"}
                  color={activeTab === "community" ? "action" : "secondary"}
                >
                  انجمن تخصصی
                </AppText>
              </Pressable>
            </View>

            <View style={{ width: 36 }} />
          </View>

          <ScrollView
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

            {activeTab === "profile" ? (
              <ProfessionalProfileView
                profile={query.data}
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
            ) : (
              /* ============================================================= */
              /* تب دوم: نمایش جامع انجمن سلامت با مطالب و فیلترها             */
              /* ============================================================= */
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
                    title={
                      isCommunityJoined
                        ? "عضو این انجمن هستید"
                        : "عضویت در انجمن تخصصی"
                    }
                    variant={isCommunityJoined ? "secondary" : "primary"}
                    size="md"
                    leftIcon={isCommunityJoined ? "Check" : "UserPlus"}
                    onPress={() => setIsCommunityJoined((prev) => !prev)}
                  />
                </View>

                {/* Filter Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipsScroll}
                >
                  {[
                    { id: "ALL", label: "همه مطالب" },
                    { id: "ARTICLE", label: "مقالات بازبینی‌شده" },
                    { id: "POST", label: "نکات بالینی" },
                    { id: "POLL", label: "نظرسنجی‌ها" },
                  ].map((chip) => {
                    const isSelected = communityFilter === chip.id;
                    return (
                      <Pressable
                        key={chip.id}
                        onPress={() => setCommunityFilter(chip.id)}
                        style={[
                          styles.filterChipItem,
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
                            color: isSelected
                              ? "#FFFFFF"
                              : theme.colors.text.secondary,
                          }}
                        >
                          {chip.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Full Posts Feed */}
                <View style={styles.communityPostsStack}>
                  {filteredPosts.map((post) => (
                    <Pressable
                      key={post.id}
                      onPress={() => handleOpenCommunity(post.id)}
                      style={[
                        styles.fullPostCard,
                        {
                          backgroundColor: theme.colors.background.surface,
                          borderColor: theme.colors.border.secondary,
                        },
                      ]}
                    >
                      {/* Post Header */}
                      <View style={styles.fullPostTopRow}>
                        <AppText variant="captionSm" color="secondary">
                          {post.publishedAt}
                        </AppText>

                        <View style={styles.fullPostBadgeWrap}>
                          {post.hasReview && (
                            <View style={styles.fullScientificPill}>
                              <AppIcon
                                name="BadgeCheck"
                                size={12}
                                color="#059669"
                              />
                              <AppText
                                variant="captionSm"
                                weight="bold"
                                color="success"
                              >
                                بازبینی‌شده توسط {post.reviewerName}
                              </AppText>
                            </View>
                          )}
                          <View
                            style={[
                              styles.fullPostTypeTag,
                              {
                                backgroundColor:
                                  theme.colors.action.primaryFaint,
                              },
                            ]}
                          >
                            <AppText
                              variant="captionSm"
                              weight="bold"
                              color="brand"
                            >
                              {post.typeLabel}
                            </AppText>
                          </View>
                        </View>
                      </View>

                      {/* Post Title & Summary */}
                      <AppText
                        variant="bodyMd"
                        weight="bold"
                        color="primary"
                        align="right"
                        style={styles.fullPostTitle}
                      >
                        {post.title}
                      </AppText>

                      <AppText
                        variant="bodySm"
                        color="secondary"
                        align="right"
                        style={{ lineHeight: 22 }}
                      >
                        {post.summary}
                      </AppText>

                      {/* Poll Render if Poll */}
                      {post.type === "POLL" && post.options && (
                        <View style={styles.pollOptionsContainer}>
                          {post.options.map((opt, oIdx) => (
                            <View
                              key={opt.text + oIdx}
                              style={[
                                styles.pollOptionBar,
                                {
                                  backgroundColor:
                                    theme.colors.background.tinted,
                                  borderColor: theme.colors.border.secondary,
                                },
                              ]}
                            >
                              <AppText
                                variant="captionSm"
                                weight="bold"
                                color="brand"
                              >
                                {opt.percent}
                              </AppText>
                              <AppText
                                variant="captionMd"
                                color="primary"
                                align="right"
                              >
                                {opt.text}
                              </AppText>
                            </View>
                          ))}
                        </View>
                      )}

                      {/* Interactions Bar */}
                      <View style={styles.fullPostInteractionsRow}>
                        <View style={styles.interactionsLeftGroup}>
                          <View style={styles.interactionMiniPill}>
                            <AppIcon
                              name="Heart"
                              size={14}
                              color="#EF4444"
                            />
                            <AppText variant="captionSm" color="secondary">
                              {toPersianDigits(post.likes)}
                            </AppText>
                          </View>

                          <View style={styles.interactionMiniPill}>
                            <AppIcon
                              name="Eye"
                              size={14}
                              color={theme.colors.text.secondary}
                            />
                            <AppText variant="captionSm" color="secondary">
                              {toPersianDigits(post.views)}
                            </AppText>
                          </View>
                        </View>

                        <AppText variant="captionSm" color="secondary">
                          {post.readingTime} مطالعه
                        </AppText>
                      </View>
                    </Pressable>
                  ))}
                </View>

                {/* Bottom Spacer */}
                <View style={{ height: 110 }} />
              </View>
            )}
          </ScrollView>

          {/* Floating Dark Capsule Bottom Pill Bar (Taller, lower, enhanced shadow) */}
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
  topTabHeaderBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    zIndex: 20,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentedTabsContainer: {
    flexDirection: "row-reverse",
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  segmentTabItem: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentTabItemActive: {
    elevation: 2,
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
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  communityHeroStatsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.15)",
  },
  heroMiniStat: {
    alignItems: "center",
    gap: 2,
  },
  heroMiniStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(148, 163, 184, 0.2)",
  },
  filterChipsScroll: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 2,
  },
  filterChipItem: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  communityPostsStack: {
    gap: 14,
  },
  fullPostCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  fullPostTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fullPostBadgeWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  fullScientificPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  fullPostTypeTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  fullPostTitle: {
    lineHeight: 22,
  },
  pollOptionsContainer: {
    gap: 6,
    marginTop: 4,
  },
  pollOptionBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  fullPostInteractionsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.15)",
  },
  interactionsLeftGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  interactionMiniPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
  },
  // Floating Dark Capsule Action Bar (Taller, lower, enhanced shadow)
  floatingDarkPillBar: {
    position: "absolute",
    left: 20,
    right: 20,
    height: 60,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0F172A",
    borderRadius: 30,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.48,
    shadowRadius: 18,
    elevation: 14,
    zIndex: 30,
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
    height: 26,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    marginHorizontal: 4,
  },
});
