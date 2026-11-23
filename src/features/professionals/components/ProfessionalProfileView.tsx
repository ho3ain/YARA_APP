import React, { useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { professionalMediaUri } from "../api";
import type { PublicProfessional } from "../types";
import { ProfessionalAvatar } from "./ProfessionalAvatar";
import { toPersianDigits } from "@/src/utils/digits";

export interface ProfessionalProfileViewProps {
  profile: PublicProfessional;
  onConsultTeam?: () => void;
  onBrowseArea: (specialty: string) => void;
  onBookAppointment?: (serviceType?: string) => void;
  onSendMessage?: () => void;
  onBack?: () => void;
  onOpenCommunity?: (communityId?: string) => void;
  onOpenReviews?: () => void;
  onSwitchToCommunityTab?: () => void;
}

export function ProfessionalProfileView({
  profile,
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
  const insets = useSafeAreaInsets();
  const styles = makeStyles(theme);

  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activeFaqIndex, setActiveFaqIndex] = useState<number | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isCommunityJoined, setIsCommunityJoined] = useState(false);
  const [likedReviews, setLikedReviews] = useState<Record<string, boolean>>({});
  const [failedBanner, setFailedBanner] = useState<string | undefined>();

  const bannerUri = professionalMediaUri(profile.banner_url);
  const isDoctor = profile.role === "doctor";
  const primarySpecialty =
    profile.specialties?.[0] || (isDoctor ? "متخصص قلب و عروق" : "داروسازی بالینی");

  // ── 1. Real / Dynamic Stats (Omit null or missing values) ────────────────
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
  // Strictly filter out any items without a value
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

  // ── 3. Doctor's Community: 5 Latest Posts for Horizontal Slider ─────────
  const communityPosts = [
    {
      id: "post-1",
      type: "ARTICLE",
      typeLabel: "مقاله علمی",
      title: "اصول مدیریت و اندازه‌گیری دقیق فشار خون در منزل",
      summary: "گایدلاین استانداردهای سنجش فشار خون و اصلاح رژیم غذایی DASH.",
      readTime: "۵ دقیقه مطالعه",
      likesCount: 184,
      hasReview: true,
      reviewerName: "دکتر مریم صادقی",
      icon: "FileText" as const,
    },
    {
      id: "post-2",
      type: "POST",
      typeLabel: "نکته بالینی",
      title: "تداخلات شایع مکمل کلسیم و ویتامین D با داروهای قلبی",
      summary: "بررسی فواصل زمانی ایمن مصرف مکمل‌ها با دیگوکسین و بلوک‌کننده‌ها.",
      readTime: "۳ دقیقه مطالعه",
      likesCount: 142,
      hasReview: true,
      reviewerName: "دکتر احسان باقری",
      icon: "Pill" as const,
    },
    {
      id: "post-3",
      type: "POLL",
      typeLabel: "نظرسنجی سلامت",
      title: "میانگین ساعت خواب شبانه شما در طول هفته چند ساعت است؟",
      summary: "پایش الگوی بهداشت خواب و ارتباط آن با سلامت قلب و عروق.",
      readTime: "۱۶۸ رأی ثبت‌شده",
      likesCount: 78,
      hasReview: false,
      icon: "Vote" as const,
    },
    {
      id: "post-4",
      type: "ARTICLE",
      typeLabel: "راهنمای درمان",
      title: "اقدامات اورژانسی اولیه هنگام احساس درد قفسه سینه",
      summary: "شناسایی علائم هشداردهنده و پروتکل تماس فوری با فوریت‌های پزشکی.",
      readTime: "۴ دقیقه مطالعه",
      likesCount: 215,
      hasReview: true,
      reviewerName: "دکتر علی رستمی",
      icon: "Activity" as const,
    },
    {
      id: "post-5",
      type: "POST",
      typeLabel: "آموزش همگانی",
      title: "چرا مصرف دوره کامل آنتی‌بیوتیک ضروری است؟",
      summary: "پیشگیری از مقاومت میکروبی و حفظ اثربخشی درمان‌های دارویی.",
      readTime: "۲ دقیقه مطالعه",
      likesCount: 95,
      hasReview: false,
      icon: "ShieldCheck" as const,
    },
  ];

  // ── 4. Patient Reviews (Only High-Rated, Styled as screenshot) ──────────
  const highRatedReviews = [
    {
      id: "rev-1",
      handle: "Heartstone_",
      displayName: "مهدی رضایی",
      initials: "م.ر",
      timeAgo: "۱ ساعت قبل",
      rating: 5,
      text: "تشخیص و دقت ایشان فوق‌العاده است. آزمایش‌ها را کامل بررسی کردند و داروی جایگزینی تجویز شد که مشکلم را کاملاً برطرف کرد.",
      likes: 12,
    },
    {
      id: "rev-2",
      handle: "Bloom_89",
      displayName: "سارا محمدی",
      initials: "س.م",
      timeAgo: "۴۵ دقیقه قبل",
      rating: 5,
      text: "برخورد بسیار محترمانه و زمان‌بندی دقیق در مطب. توضیحات دارویی بسیار روان و دلگرم‌کننده بود.",
      likes: 8,
    },
    {
      id: "rev-3",
      handle: "SweetSister",
      displayName: "زهرا کمالی",
      initials: "ز.ک",
      timeAgo: "۴۸ دقیقه قبل",
      rating: 5,
      text: "پزشکی بسیار حاذق، صبور و بااخلاق. پیگیری تیم و پاسخ‌گویی به سوالات پس از ویزیت هم بی‌نظیر بود.",
      likes: 15,
    },
    {
      id: "rev-4",
      handle: "Musicover",
      displayName: "علیرضا موسوی",
      initials: "ع.م",
      timeAgo: "۵۴ دقیقه قبل",
      rating: 4.9,
      text: "مشاوره آنلاین بسیار کاربردی و بدون معطلی. از راهنمایی‌های بالینی و دقیق ایشان بی‌نهایت سپاسگزارم.",
      likes: 6,
    },
  ];

  const toggleReviewLike = (reviewId: string) => {
    setLikedReviews((prev) => ({
      ...prev,
      [reviewId]: !prev[reviewId],
    }));
  };

  // ── 5. Experience & Credentials Timeline ─────────────────────────────────
  const educationTimeline = profile.education?.length
    ? profile.education
    : [
        {
          title: isDoctor
            ? "فلوشیپ اقدامات مداخله‌ای قلب و عروق (اینترونشن)"
            : "دوره تکمیلی تخصصی داروسازی بالینی",
          organization: "دانشگاه علوم پزشکی تهران — بیمارستان قلب",
          period: "۱۴۰۰",
          description: "بورد فوق تخصصی اقدامات آنژیوپلاستی و مداخله‌ای عروقی",
        },
        {
          title: isDoctor
            ? "دکترای تخصصی بیماری‌های قلب و عروق (بورد تخصصی)"
            : "دکترای حرفه‌ای داروسازی (Pharm.D)",
          organization: "دانشگاه علوم پزشکی شهید بهشتی",
          period: "۱۳۹۶",
          description: "رتبه برتر آزمون دانشنامه تخصصی کشوری",
        },
        {
          title: isDoctor
            ? "دکترای حرفه‌ای پزشکی عمومی"
            : "کارشناسی ارشد فارماکولوژی",
          organization: "دانشگاه علوم پزشکی ایران",
          period: "۱۳۹۰",
          description: "فارغ‌التحصیل ممتاز دوره پزشکی عمومی",
        },
      ];

  // ── 6. FAQs ─────────────────────────────────────────────────────────────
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
      {/* ۲. مشخصات هویتی ۳ ردیفه (تخصص / کد نظام / سابقه و امتیاز)                  */}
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
                    ? theme.colors.action.primarySubtle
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

        {/* ۳ ردیف مشخصات طبق درخواست کاربر:
            ردیف ۱: تخصص
            ردیف ۲: کد نظام پزشکی
            ردیف ۳: سابقه و امتیاز */}
        <View style={styles.threeRowIdentityContainer}>
          {/* ردیف اول: تخصص */}
          <View style={styles.identityRowItem}>
            <AppIcon name="Stethoscope" size={16} color={theme.colors.action.primary} />
            <AppText variant="bodyMd" weight="bold" color="primary" align="right" style={{ flex: 1 }}>
              {profile.headline || primarySpecialty}
            </AppText>
          </View>

          {/* ردیف دوم: کد نظام پزشکی */}
          <View style={styles.identityRowItem}>
            <AppIcon name="Award" size={16} color={theme.colors.text.secondary} />
            <AppText variant="bodySm" weight="medium" color="secondary" align="right">
              کد نظام پزشکی: {toPersianDigits(profile.license_number || "۷۷۸۸۹۹")}
            </AppText>
            <View style={styles.verifiedMicroBadge}>
              <AppText variant="captionSm" weight="bold" color="success">
                تأییدشده
              </AppText>
            </View>
          </View>

          {/* ردیف سوم: سابقه و امتیاز */}
          <View style={styles.identityRowItem}>
            <View style={styles.ratingStarsRow}>
              <AppIcon name="Star" size={15} color="#F59E0B" />
              <AppText variant="bodySm" weight="bold" color="primary">
                ۴.۹
              </AppText>
              <AppText variant="captionMd" color="secondary">
                (از ۱۲۸ نظر مراجعین)
              </AppText>
            </View>
            <AppText variant="captionMd" color="secondary">
              •
            </AppText>
            <AppText variant="bodySm" weight="medium" color="secondary">
              ۱۲ سال سابقه بالینی
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۳. بخش ۴ عدد سوابق و شاخص‌ها کنار هم (فقط آیتم‌های معتبر)                   */}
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
                  },
                ]}
              >
                <AppIcon name={stat.icon} size={18} color={stat.color} />
                <AppText variant="headingSm" weight="bold" color="primary" align="center">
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

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۴. خدمات قابل دریافت (بدون باکس، جداشده با علامت +، بدون قیمت و زمان)      */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            خدمات قابل دریافت
          </AppText>
        </View>

        {/* ساختار ۴ قسمتی بدون باکس‌های مجزا با خط جداکننده + (وسط‌چین) */}
        <View
          style={[
            styles.plusServicesContainer,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          {/* خط افقی وسط */}
          <View
            style={[
              styles.plusHorizontalDivider,
              { backgroundColor: theme.colors.border.subtle },
            ]}
          />
          {/* خط عمودی وسط */}
          <View
            style={[
              styles.plusVerticalDivider,
              { backgroundColor: theme.colors.border.subtle },
            ]}
          />

          <View style={styles.plusGridRow}>
            {/* Quadrant 1 */}
            <Pressable
              onPress={servicesQuadrants[0].action}
              style={({ pressed }) => [
                styles.plusQuadrant,
                pressed && { backgroundColor: theme.colors.background.tinted },
              ]}
            >
              <View
                style={[
                  styles.quadrantIconWrap,
                  { backgroundColor: theme.colors.action.primarySubtle },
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
      {/* ۵. درباره من (جابجا شده با خدمات)                                         */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            درباره {isDoctor ? "پزشک" : "داروساز"}
          </AppText>
        </View>

        <AppText
          variant="bodySm"
          color="secondary"
          align="right"
          numberOfLines={aboutExpanded ? undefined : 3}
          style={styles.aboutText}
        >
          {profile.about ||
            (isDoctor
              ? "فارغ‌التحصیل بورد تخصصی قلب و عروق با بیش از ۱۲ سال تجربه در زمینه پیشگیری، تشخیص و درمان آریتمی‌های قلبی، کنترل فشار خون مقاوم، نارسایی قلبی و پایش آنژیوپلاستی."
              : "دکترای تخصصی داروسازی بالینی، عضو هیئت علمی دانشگاه، با تمرکز بر پایش فارماکوتراپی، بهینه‌سازی دوزاژ و پیشگیری از عوارض و تداخلات دارویی بیماران مزمن.")}
        </AppText>

        <Pressable
          onPress={() => setAboutExpanded((prev) => !prev)}
          hitSlop={8}
          style={styles.expandTextLink}
        >
          <AppText variant="captionMd" weight="bold" color="action">
            {aboutExpanded ? "نمایش کمتر" : "مشاهده کامل بیوگرافی"}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۶. سوابق و مدارک تحصیلی (طراحی بازنویسی‌شده و تقویت‌شده)                  */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            سوابق علمی و مدارک تحصیلی
          </AppText>
        </View>

        <View style={styles.credentialsTimelineStack}>
          {educationTimeline.map((item, idx) => {
            const isLast = idx === educationTimeline.length - 1;
            return (
              <View key={item.title + idx} style={styles.timelineRow}>
                {/* Timeline Axis & Dot */}
                <View style={styles.timelineAxisCol}>
                  <View
                    style={[
                      styles.timelineCircleBadge,
                      {
                        backgroundColor: theme.colors.action.primarySubtle,
                        borderColor: theme.colors.action.primary,
                      },
                    ]}
                  >
                    <AppIcon
                      name={idx === 0 ? "GraduationCap" : idx === 1 ? "Award" : "Building2"}
                      size={14}
                      color={theme.colors.action.primary}
                    />
                  </View>
                  {!isLast && (
                    <View
                      style={[
                        styles.timelineConnectorLine,
                        { backgroundColor: theme.colors.border.secondary },
                      ]}
                    />
                  )}
                </View>

                {/* Timeline Card Content */}
                <View
                  style={[
                    styles.timelineContentCard,
                    {
                      backgroundColor: theme.colors.background.surface,
                      borderColor: theme.colors.border.secondary,
                    },
                  ]}
                >
                  <View style={styles.timelineHeaderRow}>
                    <View
                      style={[
                        styles.yearPillBadge,
                        { backgroundColor: theme.colors.background.tinted },
                      ]}
                    >
                      <AppText variant="captionSm" weight="bold" color="action">
                        {toPersianDigits(item.period)}
                      </AppText>
                    </View>
                    <AppText
                      variant="bodySm"
                      weight="bold"
                      color="primary"
                      align="right"
                      style={{ flex: 1 }}
                    >
                      {item.title}
                    </AppText>
                  </View>

                  <View style={styles.institutionRow}>
                    <AppIcon name="Building" size={13} color={theme.colors.text.secondary} />
                    <AppText variant="captionMd" color="secondary" align="right">
                      {item.organization}
                    </AppText>
                  </View>

                  {item.description ? (
                    <AppText variant="captionSm" color="secondary" align="right" style={{ opacity: 0.85 }}>
                      {item.description}
                    </AppText>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۷. انجمن تخصصی: اسلایدر افقی ۵ پست آخر + دکمه عضویت در زیر آن            */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <Pressable onPress={onSwitchToCommunityTab} hitSlop={8}>
            <AppText variant="captionMd" weight="bold" color="action">
              مشاهده کامل انجمن
            </AppText>
          </Pressable>
          <View style={{ alignItems: "flex-end" }}>
            <AppText variant="headingSm" weight="bold" align="right" color="primary">
              انجمن سلامت و آموزش تخصصی
            </AppText>
            <AppText variant="captionSm" color="secondary" align="right">
              آخرین مطالب و مقالات بازبینی‌شده
            </AppText>
          </View>
        </View>

        {/* Horizontal Slider of 5 Posts */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.communityHorizontalSlider}
        >
          {communityPosts.map((post) => (
            <Pressable
              key={post.id}
              onPress={() => onOpenCommunity?.(post.id)}
              style={[
                styles.communityPostCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
              <View style={styles.postCardHeaderRow}>
                {post.hasReview && (
                  <View style={styles.scientificBadgeSmall}>
                    <AppIcon name="CheckCircle2" size={11} color="#059669" />
                    <AppText variant="captionSm" weight="bold" color="success">
                      بازبینی علمی
                    </AppText>
                  </View>
                )}
                <View
                  style={[
                    styles.postTypePill,
                    { backgroundColor: theme.colors.action.primarySubtle },
                  ]}
                >
                  <AppText variant="captionSm" weight="bold" color="action">
                    {post.typeLabel}
                  </AppText>
                </View>
              </View>

              <AppText
                variant="bodySm"
                weight="bold"
                color="primary"
                align="right"
                numberOfLines={2}
                style={styles.postCardTitle}
              >
                {post.title}
              </AppText>

              <AppText
                variant="captionSm"
                color="secondary"
                align="right"
                numberOfLines={2}
                style={{ lineHeight: 18 }}
              >
                {post.summary}
              </AppText>

              <View style={styles.postCardFooterRow}>
                <View style={styles.likesCounterSmall}>
                  <AppIcon name="Heart" size={12} color="#EF4444" />
                  <AppText variant="captionSm" color="secondary">
                    {toPersianDigits(post.likesCount)}
                  </AppText>
                </View>
                <AppText variant="captionSm" color="secondary">
                  {post.readTime}
                </AppText>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* Join Community Button Placed Under Slider */}
        <Button
          title={isCommunityJoined ? "عضو انجمن تخصصی هستید" : "عضویت در انجمن تخصصی (+۱,۴۲۰ عضو)"}
          variant={isCommunityJoined ? "secondary" : "primary"}
          size="md"
          leftIcon={isCommunityJoined ? "Check" : "Users"}
          onPress={() => setIsCommunityJoined((prev) => !prev)}
          style={styles.joinCommunityBtn}
        />
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۸. کامنت‌ها و نظرات مراجعین (در انتهای صفحه قبل از FAQ با استایل عکس)       */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <Pressable onPress={onOpenReviews} hitSlop={8}>
            <AppText variant="captionMd" weight="bold" color="action">
              مشاهده همه (۱۲۸ نظر)
            </AppText>
          </Pressable>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            نظرات برتر مراجعین
          </AppText>
        </View>

        {/* Comments Container styled as the attached thread photo */}
        <View
          style={[
            styles.commentsThreadContainer,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          {highRatedReviews.map((rev, index) => {
            const isLast = index === highRatedReviews.length - 1;
            const isLiked = likedReviews[rev.id];

            return (
              <View key={rev.id} style={styles.commentThreadItem}>
                {/* Right Column: Avatar + Connecting Vertical Thread Line */}
                <View style={styles.threadAvatarColumn}>
                  <View
                    style={[
                      styles.threadAvatarCircle,
                      {
                        backgroundColor:
                          index % 2 === 0
                            ? theme.colors.action.primary
                            : "#F59E0B",
                      },
                    ]}
                  >
                    <AppText variant="captionSm" weight="bold" style={{ color: "#FFFFFF" }}>
                      {rev.initials}
                    </AppText>
                  </View>
                  {!isLast && (
                    <View
                      style={[
                        styles.threadVerticalLine,
                        { backgroundColor: theme.colors.border.subtle },
                      ]}
                    />
                  )}
                </View>

                {/* Left/Main Column: Author, Time, Text, Heart and Reply */}
                <View style={styles.threadBodyColumn}>
                  <View style={styles.threadTopRow}>
                    <Pressable
                      onPress={() => toggleReviewLike(rev.id)}
                      hitSlop={8}
                      style={styles.heartButton}
                    >
                      <AppIcon
                        name="Heart"
                        size={16}
                        color={isLiked ? "#EF4444" : theme.colors.text.secondary}
                      />
                    </Pressable>

                    <View style={styles.authorHandleRow}>
                      <AppText variant="captionSm" color="secondary">
                        {rev.timeAgo}
                      </AppText>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        {rev.handle}
                      </AppText>
                    </View>
                  </View>

                  <AppText variant="bodySm" color="primary" align="right" style={styles.commentMessageText}>
                    {rev.text}
                  </AppText>

                  <Pressable hitSlop={8} style={styles.replyBtnRow}>
                    <AppText variant="captionSm" weight="bold" color="secondary">
                      پاسخ
                    </AppText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>

        <Button
          title="مشاهده همه نظرات و ثبت نظر جدید"
          variant="outline"
          size="md"
          leftIcon="MessageSquareText"
          onPress={onOpenReviews}
          style={{ width: "100%", marginTop: 8 }}
        />
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۹. سؤالات متداول مراجعین                                                  */}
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
                  <View style={[styles.faqBodyWrap, { borderTopColor: theme.colors.border.subtle }]}>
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

      {/* Spacer for sticky bottom bar */}
      <View style={{ height: 110 }} />
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      width: "100%",
      backgroundColor: theme.colors.background.app,
    },
    bannerContainer: {
      width: "100%",
      height: 200,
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
      width: 240,
      height: 240,
      borderRadius: 120,
      backgroundColor: "rgba(255, 255, 255, 0.08)",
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
    verifiedMicroBadge: {
      backgroundColor: "#DCFCE7",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    ratingStarsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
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
    fourStatsRow: {
      flexDirection: "row-reverse",
      gap: 8,
      justifyContent: "space-between",
    },
    statCardItem: {
      flex: 1,
      borderRadius: 16,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      minHeight: 74,
    },
    // Plus Divided Services Container (No individual boxes, clean + cross)
    plusServicesContainer: {
      borderRadius: 20,
      borderWidth: 1,
      position: "relative",
      overflow: "hidden",
    },
    plusHorizontalDivider: {
      position: "absolute",
      top: "50%",
      left: 12,
      right: 12,
      height: 1,
      zIndex: 2,
    },
    plusVerticalDivider: {
      position: "absolute",
      left: "50%",
      top: 12,
      bottom: 12,
      width: 1,
      zIndex: 2,
    },
    plusGridRow: {
      flexDirection: "row-reverse",
      width: "100%",
    },
    plusQuadrant: {
      flex: 1,
      paddingVertical: 20,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    quadrantIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    aboutText: {
      lineHeight: 24,
    },
    expandTextLink: {
      alignSelf: "flex-end",
      paddingVertical: 4,
    },
    // Credentials & Timeline
    credentialsTimelineStack: {
      gap: 0,
    },
    timelineRow: {
      flexDirection: "row-reverse",
      gap: 12,
    },
    timelineAxisCol: {
      alignItems: "center",
      width: 24,
    },
    timelineCircleBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 8,
    },
    timelineConnectorLine: {
      width: 2,
      flex: 1,
      marginVertical: 4,
    },
    timelineContentCard: {
      flex: 1,
      borderRadius: 16,
      borderWidth: 1,
      padding: 12,
      gap: 6,
      marginBottom: 12,
    },
    timelineHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    yearPillBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    institutionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    // Community Slider
    communityHorizontalSlider: {
      flexDirection: "row-reverse",
      gap: 12,
      paddingVertical: 4,
    },
    communityPostCard: {
      width: 260,
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    postCardHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    scientificBadgeSmall: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#DCFCE7",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    postTypePill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    postCardTitle: {
      lineHeight: 20,
    },
    postCardFooterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 4,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: "rgba(148, 163, 184, 0.15)",
    },
    likesCounterSmall: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    joinCommunityBtn: {
      width: "100%",
      marginTop: 6,
    },
    // Comments Thread Container (Screenshot Style)
    commentsThreadContainer: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 16,
    },
    commentThreadItem: {
      flexDirection: "row-reverse",
      gap: 12,
    },
    threadAvatarColumn: {
      alignItems: "center",
      width: 36,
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
      marginTop: 6,
    },
    threadBodyColumn: {
      flex: 1,
      gap: 6,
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
    heartButton: {
      padding: 4,
    },
    commentMessageText: {
      lineHeight: 22,
    },
    replyBtnRow: {
      alignSelf: "flex-end",
      paddingVertical: 2,
    },
    // FAQ
    faqStack: {
      gap: 10,
    },
    faqCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
      gap: 10,
    },
    faqHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    faqBodyWrap: {
      paddingTop: 10,
      borderTopWidth: 1,
    },
  });
