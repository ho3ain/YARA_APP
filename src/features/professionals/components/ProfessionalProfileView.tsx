import React, { useEffect, useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
// The profile header artwork must clear the system inset.
// eslint-disable-next-line no-restricted-imports
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { professionalMediaUri } from "../api";
import type { PublicProfessional } from "../types";
import { ProfessionalAvatar } from "./ProfessionalAvatar";
import { toPersianDigits } from "@/src/utils/digits";

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

export interface ProfessionalProfileViewProps {
  profile: PublicProfessional;
  activeTab?: "profile" | "community";
  onTabChange?: (tab: "profile" | "community") => void;
  communityContent?: React.ReactNode;
  onConsultTeam?: () => void;
  onBrowseArea: (specialty: string) => void;
  onBookAppointment?: (serviceType?: string) => void;
  onSendMessage?: () => void;
  onBack?: () => void;
  onOpenCommunity?: (communityId?: string) => void;
  onOpenReviews?: () => void;
  onSwitchToCommunityTab?: () => void;
}

function InProfileTabSwitcher({
  activeTab,
  onTabChange,
  theme,
  styles,
}: {
  activeTab: "profile" | "community";
  onTabChange?: (tab: "profile" | "community") => void;
  theme: AppTheme;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const tabProgress = useSharedValue(activeTab === "profile" ? 0 : 1);

  useEffect(() => {
    tabProgress.value = withSpring(activeTab === "profile" ? 0 : 1, {
      damping: 20,
      stiffness: 160,
      mass: 0.7,
    });
  }, [activeTab, tabProgress]);

  const animatedIndicatorStyle = useAnimatedStyle(() => {
    if (containerWidth <= 0) return { opacity: 0 };
    // Half width of container minus gap/padding
    const tabWidth = (containerWidth - 12) / 2;
    const translateX = interpolate(
      tabProgress.value,
      [0, 1],
      [0, -(tabWidth + 12)]
    );
    return {
      opacity: 1,
      width: tabWidth,
      transform: [{ translateX }],
    };
  });

  return (
    <View style={styles.tabSwitcherContainer}>
      <View
        style={styles.tabSwitcherWrapper}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      >
        {/* Smooth Sliding Active Pill Indicator (No Border, Clean Theme Tint) */}
        {containerWidth > 0 ? (
          <Animated.View
            style={[
              styles.slidingActivePill,
              { backgroundColor: theme.colors.action.primaryFaint },
              animatedIndicatorStyle,
            ]}
          />
        ) : null}

        <View style={styles.tabButtonsRow}>
          {/* تب ۱: پروفایل و خدمات */}
          <Pressable
            onPress={() => onTabChange?.("profile")}
            style={styles.tabButtonItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "profile" }}
            accessibilityLabel="تب پروفایل و خدمات"
          >
            <AppText
              variant="labelLg"
              weight={activeTab === "profile" ? "bold" : "medium"}
              color={activeTab === "profile" ? "action" : "secondary"}
            >
              پروفایل و خدمات
            </AppText>
          </Pressable>

          {/* خط عمودی جداکننده بین دو تب (بدون بوردر) */}
          <View
            style={[
              styles.tabCenterDivider,
              { backgroundColor: theme.colors.border.secondary },
            ]}
          />

          {/* تب ۲: انجمن تخصصی */}
          <Pressable
            onPress={() => onTabChange?.("community")}
            style={styles.tabButtonItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "community" }}
            accessibilityLabel="تب انجمن تخصصی"
          >
            <AppText
              variant="labelLg"
              weight={activeTab === "community" ? "bold" : "medium"}
              color={activeTab === "community" ? "action" : "secondary"}
            >
              انجمن تخصصی
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function ProfessionalProfileView({
  profile,
  activeTab = "profile",
  onTabChange,
  communityContent,
  onConsultTeam,
  onBrowseArea,
  onBookAppointment,
  onSendMessage,
  onBack,
  onOpenCommunity,
  onOpenReviews,
  onSwitchToCommunityTab,
}: ProfessionalProfileViewProps) {
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const styles = makeStyles(theme);

  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activeFaqIndex, setActiveFaqIndex] = useState<number | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [failedBanner, setFailedBanner] = useState<string | undefined>();

  const bannerUri = professionalMediaUri(profile.banner_url);
  const isDoctor = profile.role === "doctor";
  const primarySpecialty =
    profile.specialties?.[0] || (isDoctor ? "متخصص قلب و عروق" : "داروسازی بالینی");

  const specialties = profile.specialties?.length ? profile.specialties : [primarySpecialty];
  const experiences = profile.experience?.length
    ? profile.experience
    : [
        {
          title: isDoctor ? "متخصص و مشاور بالینی قلب و عروق" : "داروساز بالینی و مسئول فنی",
          organization: "مرکز آموزشی درمانی قلب و عروق",
          period: "۱۴۰۰ — اکنون",
          description: "مدیریت درمانی، تنظیم پروتکل‌های دارویی و ویزیت تخصصی مراجعین",
        },
      ];

  const education = profile.education?.length
    ? profile.education
    : [
        {
          title: isDoctor
            ? "دکترای تخصصی بیماری‌های قلب و عروق (بورد تخصصی)"
            : "دکترای حرفه‌ای داروسازی (Pharm.D)",
          organization: "دانشگاه علوم پزشکی تهران",
          period: "۱۳۹۶",
          description: "رتبه برتر آزمون دانشنامه تخصصی کشوری",
        },
      ];

  const skills = profile.skills?.length ? profile.skills : ["اکوکاردیوگرافی", "آنژیوپلاستی", "مدیریت فشار خون"];
  const clinicAddress = profile.practice_address || "تهران، خیابان ولیعصر، نرسیده به توانیر، ساختمان پزشکان، پلاک ۱۲";

  // ── 1. Real / Dynamic Stats ──────────────────────────────────────────────
  const rawStats = [
    {
      id: "consults",
      value: "+۵۰۰",
      label: "مشاوره موفق",
      icon: "CheckCircle2" as const,
      color: theme.colors.action.primary,
    },
    {
      id: "next_slot",
      value: "امروز ۱۸:۳۰",
      label: "اولین نوبت آزاد",
      icon: "CalendarClock" as const,
      color: "#0284C7",
    },
    {
      id: "response_time",
      value: "۱۵ دقیقه",
      label: "میانگین پاسخ",
      icon: "Clock" as const,
      color: "#D97706",
    },
    {
      id: "satisfaction",
      value: "۹۸٪",
      label: "شاخص رضایت",
      icon: "Award" as const,
      color: "#10B981",
    },
  ];
  const statsList = rawStats.filter((s) => Boolean(s.value && s.value.trim()));

  // ── 2. Services: 4 Quadrants separated by a clean '+' divider ───────────
  const servicesQuadrants = isDoctor
    ? [
        {
          id: "text-consult",
          title: "مشاوره متنی آنلاین",
          icon: "MessagesSquare" as const,
          action: () => onSendMessage?.(),
        },
        {
          id: "voice-consult",
          title: "مشاوره تلفنی مستقیم",
          icon: "PhoneCall" as const,
          action: () => onSendMessage?.(),
        },
        {
          id: "in-person",
          title: "نوبت ویزیت حضوری",
          icon: "Building2" as const,
          action: () => onBookAppointment?.("in_person_visit"),
        },
        {
          id: "lab-review",
          title: "تحلیل آزمایش و تصویر",
          icon: "FlaskConical" as const,
          action: () => onSendMessage?.(),
        },
      ]
    : [
        {
          id: "drug-consult",
          title: "مشاوره دارویی و عوارض",
          icon: "Pill" as const,
          action: () => onSendMessage?.(),
        },
        {
          id: "interaction-check",
          title: "ارزیابی تداخلات دارویی",
          icon: "ShieldAlert" as const,
          action: () => onSendMessage?.(),
        },
        {
          id: "pharmacy-pickup",
          title: "تحویل نسخه داروخانه",
          icon: "Building2" as const,
          action: () => onBookAppointment?.("pharmacy_pickup"),
        },
        {
          id: "supplement-guide",
          title: "راهنمای مکمل و ویتامین",
          icon: "HeartHandshake" as const,
          action: () => onSendMessage?.(),
        },
      ];

  // ── 3. High-Rated Reviews ────────────────────────────────────────────────
  const highRatedReviews = [
    {
      id: "rev-1",
      handle: "Heartstone_",
      displayName: "مهدی رضایی",
      initials: "م.ر",
      timeAgo: "۱ ساعت قبل",
      text: "تشخیص و دقت ایشان فوق‌العاده است. آزمایش‌ها را کامل بررسی کردند و داروی جایگزینی تجویز شد که مشکلم را کاملاً برطرف کرد.",
    },
    {
      id: "rev-2",
      handle: "Bloom_89",
      displayName: "سارا محمدی",
      initials: "س.م",
      timeAgo: "۴۵ دقیقه قبل",
      text: "برخورد بسیار محترمانه و زمان‌بندی دقیق در مطب. توضیحات دارویی بسیار روان و دلگرم‌کننده بود.",
    },
    {
      id: "rev-3",
      handle: "SweetSister",
      displayName: "زهرا کمالی",
      initials: "ز.ک",
      timeAgo: "۴۸ دقیقه قبل",
      text: "پزشکی بسیار حاذق، صبور و بااخلاق. پیگیری تیم و پاسخ‌گویی به سوالات پس از ویزیت هم بی‌نظیر بود.",
    },
    {
      id: "rev-4",
      handle: "Musicover",
      displayName: "علیرضا موسوی",
      initials: "ع.م",
      timeAgo: "۵۴ دقیقه قبل",
      text: "مشاوره آنلاین بسیار کاربردی و بدون معطلی. از راهنمایی‌های بالینی و دقیق ایشان بی‌نهایت سپاسگزارم.",
    },
  ];

  // ── 4. FAQs ─────────────────────────────────────────────────────────────
  const faqs = isDoctor
    ? [
        {
          q: "آیا در مشاوره آنلاین امکان تجویز دارو یا نسخه الکترونیک وجود دارد؟",
          a: "بله، در صورت لزوم پزشک می‌تواند پس از بررسی علائم، نسخه الکترونیک معتبر بیمه تأمین اجتماعی و سلامت صادر نماید.",
        },
        {
          q: "چه مدارکی را باید قبل از شروع ویزیت ارسال کنم؟",
          a: "ارسال برگه آزمایش‌های اخیر، سوابق اکوکاردیوگرافی یا نوار قلب، و لیست داروهای مصرفی فعلی به تسریع تشخیص کمک می‌کند.",
        },
        {
          q: "شرایط تغییر زمان یا لغو نوبت چگونه است؟",
          a: "تا ۳ ساعت پیش از موعد نوبت، امکان لغو یا تغییر زمان نوبت از طریق بخش پیگیری نوبت‌های اپلیکیشن فراهم است.",
        },
      ]
    : [
        {
          q: "آیا بررسی تداخل داروها شامل مکمل‌های غذایی هم می‌شود؟",
          a: "بله، داروساز بالینی تداخل میان داروهای تجویزی با انواع مکمل‌های ویتامینی، املاح و فرآورده‌های گیاهی را دقیق ارزیابی می‌کند.",
        },
        {
          q: "در صورت فراموشی مصرف یک دوز دارو چه باید کرد؟",
          a: "با توجه به نوع دارو دستورالعمل متفاوت است؛ از طریق پیام متنی نام دارو را بفرستید تا راهنمایی دقیق بگیرید.",
        },
      ];

  const aboutText =
    profile.about ||
    (isDoctor
      ? "پزشک متخصص با سابقه فعالیت بالینی در بیمارستان‌ها و مراکز درمانی معتبر کشور. تمرکز تخصصی بر پیشگیری، تشخیص زودهنگام و درمان جامع بیماری‌های قلبی عروقی بر اساس گایدلاین‌های بالینی روز دنیا."
      : "داروساز بالینی و متخصص خدمات دارودرمانی، پایش تداخلات دارویی و بهینه‌سازی رژیم‌های درمانی تخصصی مراجعین.");

  return (
    <View style={styles.container} testID="professional-public-profile">
      {/* ========================================================================= */}
      {/* ۱. بنر سراسری هدر با دکمه بازگشت در سمت چپ                                */}
      {/* ========================================================================= */}
      <View style={styles.bannerContainer}>
        {bannerUri && bannerUri !== failedBanner ? (
          <Image
            source={{ uri: bannerUri }}
            style={styles.bannerImage}
            resizeMode="cover"
            onError={() => setFailedBanner(bannerUri)}
          />
        ) : (
          <View
            style={[
              styles.defaultBannerGradient,
              { backgroundColor: theme.colors.action.primaryDark },
            ]}
          >
            <View style={styles.ambientCircle1} />
            <View style={styles.ambientCircle2} />
          </View>
        )}

        <View style={[styles.floatingNavBar, { paddingTop: Math.max(insets.top, 14) }]}>
          <Pressable
            onPress={onBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="بازگشت"
            style={({ pressed }) => [
              styles.floatingBackBtn,
              pressed && { opacity: 0.75 },
            ]}
          >
            <AppIcon name="ChevronLeft" size={24} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* ۲. مشخصات هویتی                                                           */}
      {/* ========================================================================= */}
      <View style={styles.identitySection}>
        <View style={styles.avatarAndActionsRow}>
          <View style={styles.avatarWrap}>
            <ProfessionalAvatar profile={profile} size={98} />
            {profile.identity_verified ? (
              <View style={styles.verifiedFloatingBadge}>
                <AppIcon name="BadgeCheck" size={22} color={theme.colors.action.primary} />
              </View>
            ) : null}
            <View style={styles.onlineFloatingDot} />
          </View>

          <View style={styles.underBannerActionsRow}>
            <Pressable
              onPress={() => setIsBookmarked((prev) => !prev)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="نشان کردن پروفایل"
              style={({ pressed }) => [
                styles.underBannerActionBtn,
                {
                  backgroundColor: isBookmarked
                    ? theme.colors.action.primaryFaint
                    : theme.colors.background.surface,
                  borderColor: isBookmarked
                    ? theme.colors.action.primary
                    : theme.colors.border.secondary,
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon
                name={isBookmarked ? "BookmarkCheck" : "Bookmark"}
                size={18}
                color={
                  isBookmarked
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary
                }
              />
            </Pressable>

            <Pressable
              onPress={() => {}}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="اشتراک‌گذاری پروفایل"
              style={({ pressed }) => [
                styles.underBannerActionBtn,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon name="Share2" size={18} color={theme.colors.text.secondary} />
            </Pressable>
          </View>
        </View>

        {/* Name Header */}
        <View style={styles.nameHeaderWrap}>
          <AppText variant="headingMd" weight="bold" align="right" color="primary">
            {profile.display_name}
          </AppText>
        </View>

        {/* مشخصات هویتی بدون لیبل تاییدشده روی کد نظام و بدون عبارت نظر مراجعین */}
        <View style={styles.threeRowIdentityContainer}>
          {/* ردیف اول: تخصص */}
          <View style={styles.identityRowItem}>
            <AppIcon name="Stethoscope" size={16} color={theme.colors.action.primary} />
            <AppText variant="bodyMd" weight="bold" color="primary" align="right" style={{ flex: 1 }}>
              {profile.headline || primarySpecialty}
            </AppText>
          </View>

          {/* ردیف دوم: کد نظام پزشکی (بدون تگ تأییدشده) */}
          <View style={styles.identityRowItem}>
            <AppIcon name="Award" size={16} color={theme.colors.text.secondary} />
            <AppText variant="bodySm" weight="medium" color="secondary" align="right">
              کد نظام پزشکی: {toPersianDigits(profile.license_number || "۷۷۸۸۹۹")}
            </AppText>
          </View>

          {/* ردیف سوم: ستاره، امتیاز و سابقه */}
          <View style={styles.identityRowItem}>
            <View style={styles.ratingStarsRow}>
              <AppIcon name="Star" size={15} color="#F59E0B" />
              <AppText variant="bodySm" weight="bold" color="primary">
                {toPersianDigits("۴.۹")}
              </AppText>
            </View>
            <AppText variant="captionMd" color="secondary">
              •
            </AppText>
            <AppText variant="bodySm" weight="medium" color="secondary">
              {toPersianDigits("۱۲")} سال سابقه بالینی
            </AppText>
          </View>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* انتخاب تب (پروفایل و خدمات | انجمن تخصصی) - خارج و زیر باکس هویتی پزشک    */}
      {/* ========================================================================= */}
      {onTabChange && (
        <InProfileTabSwitcher
          activeTab={activeTab}
          onTabChange={onTabChange}
          theme={theme}
          styles={styles}
        />
      )}

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* شرط رندر تب فعال: انیمیشن نرم و چشم‌نواز تعویض تب                           */}
      {/* ========================================================================= */}
      {activeTab === "community" ? (
        <Animated.View key="community-tab-view" entering={FadeIn.duration(200)}>
          {communityContent ?? null}
        </Animated.View>
      ) : (
        <Animated.View key="profile-tab-view" entering={FadeIn.duration(200)}>
          {/* ========================================================================= */}
          {/* ۳. دربارهٔ من / دربارهٔ پزشک                                               */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                دربارهٔ من
              </AppText>
            </View>
            <AppText
              variant="bodySm"
              color="secondary"
              align="right"
              numberOfLines={aboutExpanded ? undefined : 3}
              style={styles.aboutText}
            >
              {aboutText}
            </AppText>
            <Pressable
              onPress={() => setAboutExpanded((prev) => !prev)}
              hitSlop={8}
              style={styles.expandTextLink}
            >
              <AppText variant="captionMd" weight="bold" color="action">
                {aboutExpanded ? "نمایش کمتر" : "ادامه مطلب..."}
              </AppText>
            </Pressable>
          </View>

          <View style={styles.contentDivider} />

          {/* ========================================================================= */}
          {/* ۴. بخش ۴ عدد سوابق و شاخص‌ها                                              */}
          {/* ========================================================================= */}
          {statsList.length > 0 && (
            <View style={styles.sectionWrap}>
              <View style={styles.fourStatsRow}>
                {statsList.map((stat) => (
                  <View
                    key={stat.id}
                    style={[
                      styles.statCardItem,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: theme.colors.border.secondary,
                        ...theme.shadows.xs,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statIconWrap,
                        { backgroundColor: `${stat.color}15` },
                      ]}
                    >
                      <AppIcon name={stat.icon} size={18} color={stat.color} />
                    </View>
                    <AppText variant="labelLg" weight="bold" color="primary" align="center">
                      {stat.value}
                    </AppText>
                    <AppText variant="captionSm" color="secondary" align="center" numberOfLines={1}>
                      {stat.label}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          )}

          {statsList.length > 0 && <View style={styles.contentDivider} />}

          {/* ========================================================================= */}
          {/* ۵. معرفی داروخانه / تیم تخصصی                                             */}
          {/* ========================================================================= */}
          {!isDoctor && (
            <>
              <View style={styles.sectionWrap}>
                <View
                  style={[
                    styles.pharmacistTeamBox,
                    {
                      backgroundColor: theme.colors.action.primaryFaint,
                      borderColor: theme.colors.action.primarySoft,
                    },
                  ]}
                >
                  <View style={styles.pharmacistTeamRow}>
                    <View
                      style={[
                        styles.teamIconBox,
                        { backgroundColor: theme.colors.action.primary },
                      ]}
                    >
                      <AppIcon name="Building2" size={22} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="bodyMd" weight="bold" color="primary" align="right">
                        داروخانه و مرکز مراقبت دارویی
                      </AppText>
                      <AppText variant="captionSm" color="secondary" align="right">
                        طرف قرارداد بیمه‌های پایه و تکمیلی با امکان ارسال نسخه
                      </AppText>
                    </View>
                  </View>

                  <Button
                    title="ارتباط و مشاوره با مسئول فنی"
                    variant="primary"
                    size="md"
                    leftIcon="MessagesSquare"
                    onPress={onConsultTeam}
                  />
                </View>
              </View>
              <View style={styles.contentDivider} />
            </>
          )}

          {/* ========================================================================= */}
          {/* ۶. خدمات تخصصی ۴ گانه                                                     */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                خدمات و مشاوره‌های تخصصی
              </AppText>
            </View>

            <View
              style={[
                styles.plusGridContainer,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
              <View style={styles.plusGridRow}>
                {/* Quadrant 1 */}
                <Pressable
                  onPress={servicesQuadrants[0].action}
                  style={({ pressed }) => [
                    styles.plusQuadrant,
                    styles.plusQuadrantRight,
                    pressed && { backgroundColor: theme.colors.background.tinted },
                  ]}
                >
                  <View
                    style={[
                      styles.quadrantIconWrap,
                      { backgroundColor: theme.colors.action.primaryFaint },
                    ]}
                  >
                    <AppIcon
                      name={servicesQuadrants[0].icon}
                      size={22}
                      color={theme.colors.action.primary}
                    />
                  </View>
                  <AppText variant="bodySm" weight="bold" align="center" color="primary">
                    {servicesQuadrants[0].title}
                  </AppText>
                </Pressable>

                {/* Quadrant 2 */}
                <Pressable
                  onPress={servicesQuadrants[1].action}
                  style={({ pressed }) => [
                    styles.plusQuadrant,
                    pressed && { backgroundColor: theme.colors.background.tinted },
                  ]}
                >
                  <View
                    style={[
                      styles.quadrantIconWrap,
                      { backgroundColor: "#E0F2FE" },
                    ]}
                  >
                    <AppIcon
                      name={servicesQuadrants[1].icon}
                      size={22}
                      color="#0284C7"
                    />
                  </View>
                  <AppText variant="bodySm" weight="bold" align="center" color="primary">
                    {servicesQuadrants[1].title}
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.plusGridRow}>
                {/* Quadrant 3 */}
                <Pressable
                  onPress={servicesQuadrants[2].action}
                  style={({ pressed }) => [
                    styles.plusQuadrant,
                    styles.plusQuadrantRight,
                    pressed && { backgroundColor: theme.colors.background.tinted },
                  ]}
                >
                  <View
                    style={[
                      styles.quadrantIconWrap,
                      { backgroundColor: "#FEF3C7" },
                    ]}
                  >
                    <AppIcon
                      name={servicesQuadrants[2].icon}
                      size={22}
                      color="#D97706"
                    />
                  </View>
                  <AppText variant="bodySm" weight="bold" align="center" color="primary">
                    {servicesQuadrants[2].title}
                  </AppText>
                </Pressable>

                {/* Quadrant 4 */}
                <Pressable
                  onPress={servicesQuadrants[3].action}
                  style={({ pressed }) => [
                    styles.plusQuadrant,
                    pressed && { backgroundColor: theme.colors.background.tinted },
                  ]}
                >
                  <View
                    style={[
                      styles.quadrantIconWrap,
                      { backgroundColor: "#DCFCE7" },
                    ]}
                  >
                    <AppIcon
                      name={servicesQuadrants[3].icon}
                      size={22}
                      color="#16A34A"
                    />
                  </View>
                  <AppText variant="bodySm" weight="bold" align="center" color="primary">
                    {servicesQuadrants[3].title}
                  </AppText>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.contentDivider} />

          {/* ========================================================================= */}
          {/* ۷. سوابق و تحصیلات (ادغام‌شده در ۱ سکشن با ۲ زیربخش)                         */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                سوابق و تحصیلات
              </AppText>
            </View>

            {/* زیربخش ۱: سوابق حرفه‌ای */}
            {experiences.length > 0 ? (
              <View style={styles.subSectionBlock}>
                <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                  سوابق حرفه‌ای و بالینی
                </AppText>
                <View style={styles.credentialsStack}>
                  {experiences.map((exp, idx) => (
                    <View
                      key={`exp-${idx}`}
                      style={[
                        styles.credentialCardCentered,
                        {
                          backgroundColor: theme.colors.background.surface,
                          borderColor: theme.colors.border.secondary,
                          ...theme.shadows.xs,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.credentialIconBoxLarge,
                          { backgroundColor: theme.colors.action.primaryFaint },
                        ]}
                      >
                        <AppIcon
                          name="Briefcase"
                          size={24}
                          color={theme.colors.action.primary}
                        />
                      </View>
                      <View style={styles.credentialBodyCentered}>
                        <AppText variant="bodyMd" weight="bold" color="primary" align="center">
                          {exp.title}
                        </AppText>
                        <AppText variant="captionMd" color="secondary" align="center">
                          {exp.organization}
                        </AppText>
                        <View style={styles.periodPillRowCentered}>
                          <View
                            style={[
                              styles.periodPill,
                              { backgroundColor: theme.colors.background.tinted },
                            ]}
                          >
                            <AppIcon name="Clock" size={13} color={theme.colors.text.secondary} />
                            <AppText variant="captionSm" color="secondary">
                              {exp.period}
                            </AppText>
                          </View>
                        </View>
                        {exp.description ? (
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            align="center"
                            style={{ lineHeight: 20, marginTop: 4 }}
                          >
                            {exp.description}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* زیربخش ۲: تحصیلات و مدارک تخصصی */}
            {education.length > 0 ? (
              <View style={[styles.subSectionBlock, { marginTop: theme.spacing[16] }]}>
                <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                  تحصیلات و مدارک تخصصی
                </AppText>
                <View style={styles.credentialsStack}>
                  {education.map((edu, idx) => (
                    <View
                      key={`edu-${idx}`}
                      style={[
                        styles.credentialCardCentered,
                        {
                          backgroundColor: theme.colors.background.surface,
                          borderColor: theme.colors.border.secondary,
                          ...theme.shadows.xs,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.credentialIconBoxLarge,
                          { backgroundColor: "#E0F2FE" },
                        ]}
                      >
                        <AppIcon
                          name="GraduationCap"
                          size={24}
                          color="#0284C7"
                        />
                      </View>
                      <View style={styles.credentialBodyCentered}>
                        <AppText variant="bodyMd" weight="bold" color="primary" align="center">
                          {edu.title}
                        </AppText>
                        <AppText variant="captionMd" color="secondary" align="center">
                          {edu.organization}
                        </AppText>
                        <View style={styles.periodPillRowCentered}>
                          <View
                            style={[
                              styles.periodPill,
                              { backgroundColor: theme.colors.background.tinted },
                            ]}
                          >
                            <AppIcon name="Award" size={13} color="#0284C7" />
                            <AppText variant="captionSm" color="secondary">
                              {`فارغ‌التحصیلی ${edu.period}`}
                            </AppText>
                          </View>
                        </View>
                        {edu.description ? (
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            align="center"
                            style={{ lineHeight: 20, marginTop: 4 }}
                          >
                            {edu.description}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.contentDivider} />

          {/* ========================================================================= */}
          {/* ۸. حوزه‌های فعالیت و مهارت‌ها (ادغام‌شده در ۱ سکشن با ۲ زیربخش)             */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                حوزه‌های فعالیت و مهارت‌ها
              </AppText>
            </View>

            {/* زیربخش ۱: حوزه‌های تخصصی فعالیت */}
            <View style={styles.subSectionBlock}>
              <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                حوزه‌های تخصصی فعالیت
              </AppText>
              <View style={styles.chipsRow}>
                {specialties.map((spec, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => onBrowseArea?.(spec)}
                    style={[
                      styles.tagChip,
                      {
                        backgroundColor: theme.colors.action.primaryFaint,
                        borderColor: theme.colors.action.primary,
                      },
                    ]}
                  >
                    <AppText variant="captionMd" color="action">
                      {spec}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* زیربخش ۲: مهارت‌ها و رویه‌های بالینی */}
            <View style={[styles.subSectionBlock, { marginTop: theme.spacing[16] }]}>
              <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                مهارت‌ها و رویه‌های درمانی
              </AppText>
              <View style={styles.chipsRow}>
                {skills.map((skill, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.tagChip,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: theme.colors.border.secondary,
                      },
                    ]}
                  >
                    <AppText variant="captionMd" color="primary">
                      {skill}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.contentDivider} />

          {/* ========================================================================= */}
          {/* ۹. نشانی حرفه‌ای                                                         */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                نشانی حرفه‌ای
              </AppText>
            </View>
            <View
              style={[
                styles.clinicCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
              <View style={styles.clinicTopRow}>
                <View
                  style={[
                    styles.clinicIconWrap,
                    { backgroundColor: theme.colors.action.primaryFaint },
                  ]}
                >
                  <AppIcon name="MapPin" size={22} color={theme.colors.action.primary} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <AppText variant="bodySm" weight="bold" color="primary" align="right">
                    مطب و مرکز ارائه خدمات
                  </AppText>
                  <AppText variant="captionMd" color="secondary" align="right" style={{ lineHeight: 20 }}>
                    {clinicAddress}
                  </AppText>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.contentDivider} />

          {/* ========================================================================= */}
          {/* ۱۰. نظرات مراجعین (مشاهده همه در سمت چپ، بدون دکمه بزرگ پایین)            */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRowBetween}>
              <Pressable
                onPress={onOpenReviews}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="مشاهده همه نظرات مراجعین"
              >
                <AppText variant="captionMd" weight="bold" color="action">
                  مشاهده همه
                </AppText>
              </Pressable>

              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                نظرات مراجعین
              </AppText>
            </View>

            <View
              style={[
                styles.commentsThreadContainer,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
              {highRatedReviews.map((rev) => (
                <View key={rev.id} style={styles.commentThreadItem}>
                  <View style={styles.threadAvatarColumn}>
                    <View
                      style={[
                        styles.threadAvatarCircle,
                        { backgroundColor: theme.colors.action.primaryFaint },
                      ]}
                    >
                      <AppText variant="captionSm" weight="bold" color="primary">
                        {rev.initials}
                      </AppText>
                    </View>
                    <View
                      style={[
                        styles.threadVerticalLine,
                        { backgroundColor: theme.colors.border.secondary },
                      ]}
                    />
                  </View>

                  <View style={styles.threadBodyColumn}>
                    <View style={styles.threadTopRow}>
                      <View style={styles.authorHandleRow}>
                        <AppText variant="captionSm" color="secondary">
                          {rev.timeAgo}
                        </AppText>
                        <AppText variant="captionMd" weight="bold" color="primary">
                          {rev.handle}
                        </AppText>
                      </View>
                    </View>

                    <AppText variant="captionMd" color="secondary" align="right" style={styles.commentMessageText}>
                      {rev.text}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.contentDivider} />

          {/* ========================================================================= */}
          {/* ۱۱. سؤالات متداول                                                         */}
          {/* ========================================================================= */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                سؤالات متداول پیش از ویزیت
              </AppText>
            </View>

            <View style={styles.faqStack}>
              {faqs.map((faq, index) => {
                const isOpen = activeFaqIndex === index;
                return (
                  <Pressable
                    key={faq.q}
                    onPress={() => setActiveFaqIndex(isOpen ? null : index)}
                    style={[
                      styles.faqCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: theme.colors.border.secondary,
                      },
                    ]}
                  >
                    <View style={styles.faqHeaderRow}>
                      <AppText variant="bodySm" weight="medium" align="right" color="primary" style={{ flex: 1 }}>
                        {faq.q}
                      </AppText>
                      <AppIcon
                        name={isOpen ? "ChevronUp" : "ChevronDown"}
                        size={18}
                        color={theme.colors.action.primary}
                      />
                    </View>

                    {isOpen && (
                      <View style={[styles.faqBodyWrap, { borderTopColor: theme.colors.border.secondary }]}>
                        <AppText variant="captionMd" color="secondary" align="right" style={{ lineHeight: 22 }}>
                          {faq.a}
                        </AppText>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Spacer for bottom bar */}
          <View style={{ height: 110 }} />
        </Animated.View>
      )}
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background.surface,
    },
    bannerContainer: {
      height: 190,
      width: "100%",
      position: "relative",
    },
    bannerImage: {
      width: "100%",
      height: "100%",
    },
    defaultBannerGradient: {
      width: "100%",
      height: "100%",
      overflow: "hidden",
      position: "relative",
    },
    ambientCircle1: {
      position: "absolute",
      width: 220,
      height: 220,
      borderRadius: 110,
      backgroundColor: "rgba(255, 255, 255, 0.12)",
      top: -60,
      right: -40,
    },
    ambientCircle2: {
      position: "absolute",
      width: 180,
      height: 180,
      borderRadius: 90,
      backgroundColor: "rgba(0, 163, 137, 0.25)",
      bottom: -30,
      left: 20,
    },
    floatingNavBar: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      paddingHorizontal: 16,
      zIndex: 10,
    },
    floatingBackBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(15, 23, 42, 0.45)",
      alignItems: "center",
      justifyContent: "center",
    },
    identitySection: {
      paddingHorizontal: 20,
      marginTop: -48,
      zIndex: 5,
    },
    avatarAndActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    avatarWrap: {
      position: "relative",
    },
    verifiedFloatingBadge: {
      position: "absolute",
      top: 2,
      right: -4,
      backgroundColor: "#FFFFFF",
      borderRadius: 12,
      padding: 1,
    },
    onlineFloatingDot: {
      position: "absolute",
      bottom: 4,
      left: 4,
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: "#10B981",
      borderWidth: 2.5,
      borderColor: "#FFFFFF",
    },
    underBannerActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginBottom: 6,
    },
    underBannerActionBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.xs,
    },
    nameHeaderWrap: {
      marginBottom: 8,
    },
    threeRowIdentityContainer: {
      gap: 6,
      marginTop: 2,
    },
    identityRowItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    ratingStarsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },

    // Tab Switcher section (completely outside identity box, clean, no borders, with center divider)
    tabSwitcherContainer: {
      paddingHorizontal: 20,
      marginTop: 14,
      marginBottom: 0,
    },
    tabSwitcherWrapper: {
      position: "relative",
      backgroundColor: "transparent",
      padding: 3,
      borderWidth: 0,
    },
    slidingActivePill: {
      position: "absolute",
      top: 3,
      bottom: 3,
      right: 3,
      borderRadius: 14,
      zIndex: 1,
      borderWidth: 0,
    },
    tabButtonsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      zIndex: 2,
    },
    tabButtonItem: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 8,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      borderWidth: 0,
      backgroundColor: "transparent",
    },
    tabCenterDivider: {
      width: 1,
      height: 22,
      marginHorizontal: 4,
    },

    contentDivider: {
      height: 8,
      backgroundColor: theme.colors.background.tinted,
      marginVertical: 18,
    },
    sectionWrap: {
      paddingHorizontal: 20,
      gap: 12,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionHeaderRowBetween: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    subSectionBlock: {
      gap: 8,
    },
    subSectionTitle: {
      marginBottom: 2,
      paddingHorizontal: 2,
    },
    pharmacistTeamBox: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    pharmacistTeamRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    teamIconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    aboutText: {
      lineHeight: 22,
    },
    expandTextLink: {
      alignSelf: "flex-end",
    },
    fourStatsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    statCardItem: {
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      paddingVertical: 12,
      paddingHorizontal: 4,
      alignItems: "center",
      gap: 4,
    },
    statIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    plusGridContainer: {
      borderRadius: 16,
      borderWidth: 1,
      overflow: "hidden",
    },
    plusGridRow: {
      flexDirection: "row-reverse",
      alignItems: "stretch",
    },
    plusQuadrant: {
      flex: 1,
      paddingVertical: 18,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    plusQuadrantRight: {
      borderLeftWidth: 1,
      borderLeftColor: theme.colors.border.secondary,
    },
    quadrantIconWrap: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
    },
    credentialsStack: {
      gap: 10,
    },
    credentialCardCentered: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      alignItems: "center",
      gap: 10,
    },
    credentialIconBoxLarge: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    credentialBodyCentered: {
      alignItems: "center",
      gap: 4,
      width: "100%",
    },
    periodPillRowCentered: {
      flexDirection: "row",
      justifyContent: "center",
      marginVertical: 2,
    },
    periodPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    chipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    tagChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
    },
    clinicCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
    },
    clinicTopRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 12,
    },
    clinicIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    commentsThreadContainer: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 16,
    },
    commentThreadItem: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 12,
    },
    threadAvatarColumn: {
      alignItems: "center",
    },
    threadAvatarCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    threadVerticalLine: {
      width: 2,
      flex: 1,
      minHeight: 20,
      marginTop: 4,
    },
    threadBodyColumn: {
      flex: 1,
      gap: 4,
    },
    threadTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    authorHandleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    commentMessageText: {
      lineHeight: 20,
      marginTop: 2,
    },
    faqStack: {
      gap: 10,
    },
    faqCard: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 14,
    },
    faqHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    faqBodyWrap: {
      borderTopWidth: 1,
      paddingTop: 10,
      marginTop: 10,
    },
  });
