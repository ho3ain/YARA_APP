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
import { SpecialtyIcon } from "@/src/components/ui/SpecialtyIcon";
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
}: ProfessionalProfileViewProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = makeStyles(theme);

  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activeFaqIndex, setActiveFaqIndex] = useState<number | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [failedBanner, setFailedBanner] = useState<string | undefined>();

  const bannerUri = professionalMediaUri(profile.banner_url);
  const isDoctor = profile.role === "doctor";
  const primarySpecialty = profile.specialties?.[0] || (isDoctor ? "قلب و عروق" : "داروسازی بالینی");

  // 4 Services structured in a 2x2 grid
  const gridServices = isDoctor
    ? [
        {
          id: "text-consult",
          title: "مشاوره متنی آنلاین",
          status: "فعال و پاسخ‌گو",
          slotInfo: "پاسخ زیر ۳۰ دقیقه",
          priceLabel: "۱۵۰,۰۰۰ تومان",
          icon: "MessagesSquare" as const,
        },
        {
          id: "voice-consult",
          title: "مشاوره تلفنی مستقیم",
          status: "فعال",
          slotInfo: "تماس ۱۵ دقیقه‌ای",
          priceLabel: "۲۰۰,۰۰۰ تومان",
          icon: "PhoneCall" as const,
        },
        {
          id: "in-person",
          title: "نوبت ویزیت حضوری",
          status: "پذیرش فعال",
          slotInfo: "امروز ۱۸:۳۰",
          priceLabel: "۲۵۰,۰۰۰ تومان",
          icon: "Building2" as const,
        },
        {
          id: "lab-review",
          title: "تحلیل آزمایش و تصویر",
          status: "فعال",
          slotInfo: "پاسخ در همان روز",
          priceLabel: "۱۲۰,۰۰۰ تومان",
          icon: "FlaskConical" as const,
        },
      ]
    : [
        {
          id: "drug-consult",
          title: "مشاوره دارویی و عوارض",
          status: "فعال",
          slotInfo: "پاسخ زیر ۲۰ دقیقه",
          priceLabel: "رایگان / سلامت یارا",
          icon: "Pill" as const,
        },
        {
          id: "interaction-check",
          title: "ارزیابی تداخلات دارویی",
          status: "فعال",
          slotInfo: "پاسخ آنی و سیستمی",
          priceLabel: "رایگان",
          icon: "ShieldAlert" as const,
        },
        {
          id: "pharmacy-pickup",
          title: "تحویل نسخه از داروخانه",
          status: "داروخانه فعال",
          slotInfo: "آماده‌سازی فوری",
          priceLabel: "طبق نرخ مصوب",
          icon: "Building2" as const,
        },
        {
          id: "supplement-guide",
          title: "راهنمای مکمل و ویتامین",
          status: "فعال",
          slotInfo: "بررسی بالینی",
          priceLabel: "رایگان",
          icon: "HeartHandshake" as const,
        },
      ];

  // Horizontal patient reviews
  const patientReviews = [
    {
      id: "rev-1",
      initials: "م.ر",
      name: "مهدی ر.",
      tag: "مراجع تأییدشده",
      date: "۳ روز پیش",
      rating: "۵.۰",
      serviceTag: "مشاوره متنی",
      text: "بسیار صبور و دقیق بودند. نسخه قبلی و آزمایش من را به دقت دیدند و داروی جایگزینی تجویز کردند که مشکلم کاملاً برطرف شد.",
      subScores: "برخورد: ۵.۰ · دقت: ۵.۰ · زمان‌بندی: ۴.۹",
    },
    {
      id: "rev-2",
      initials: "س.م",
      name: "سارا م.",
      tag: "مراجع تأییدشده",
      date: "هفته گذشته",
      rating: "۵.۰",
      serviceTag: "ویزیت حضوری",
      text: "برخورد عالی و زمان‌بندی بدون معطلی در مطب. تشخیص فوق‌العاده و پیگیری بسیار منظم تیم پزشکی.",
      subScores: "برخورد: ۵.۰ · دقت: ۴.۹ · زمان‌بندی: ۵.۰",
    },
    {
      id: "rev-3",
      initials: "ع.ک",
      name: "علی ک.",
      tag: "مراجع تأییدشده",
      date: "۲ هفته پیش",
      rating: "۴.۸",
      serviceTag: "بررسی آزمایش",
      text: "توضیحات بسیار روان و کاربردی در خصوص نتیجه آزمایش خون ارائه دادند. ممنون از پاسخ‌گویی سریع.",
      subScores: "برخورد: ۴.۸ · دقت: ۵.۰ · زمان‌بندی: ۴.۷",
    },
  ];

  // FAQs
  const faqs = isDoctor
    ? [
        {
          q: "آیا در مشاوره آنلاین امکان تجویز دارو یا نسخه الکترونیک وجود دارد؟",
          a: "بله، در صورت نیاز پزشک می‌تواند پس از بررسی علائم و سابقه، نسخه الکترونیک معتبر بیمه سلامت و تأمین اجتماعی صادر کند.",
        },
        {
          q: "چه مدارکی را باید قبل از شروع ویزیت ارسال کنم؟",
          a: "ارسال برگه آزمایش‌های اخیر، سوابق بیماری‌های زمینه‌ای، لیست داروهای مصرفی فعلی و تصاویر ضایعه (در صورت وجود) به تسریع و دقت تشخیص کمک شایانی می‌کند.",
        },
        {
          q: "شرایط تغییر زمان یا لغو نوبت چگونه است؟",
          a: "تا ۳ ساعت پیش از موعد مقرر نوبت، امکان لغو کامل با استرداد وجه و یا تغییر زمان از طریق بخش پیگیری نوبت‌ها فراهم است.",
        },
      ]
    : [
        {
          q: "آیا بررسی تداخل داروها شامل مکمل‌های غذایی هم می‌شود؟",
          a: "بله، داروساز تداخل میان داروهای تجویزی با انواع مکمل‌های ویتامینی، گیاهی و رژیمی را با دقت ارزیابی می‌کند.",
        },
        {
          q: "در صورت فراموشی مصرف یک دوز دارو چه باید کرد؟",
          a: "با توجه به نوع دارو دستورالعمل متفاوت است؛ از طریق پیام متنی نام دارو و ساعت فراموشی را بفرستید تا راهنمایی دقیق دریافت کنید.",
        },
      ];

  // Clean career timeline with graduation / degree years only
  const educationTimeline = profile.education?.length
    ? profile.education
    : [
        {
          title: isDoctor ? "فلوشیپ اقدامات مداخله‌ای (اینترونشن)" : "دوره تکمیلی داروسازی بیمارستانی",
          organization: "دانشگاه علوم پزشکی تهران",
          period: "۱۴۰۰",
          description: "",
        },
        {
          title: isDoctor ? "دکترای تخصصی (بورد تخصصی)" : "دکترای حرفه‌ای داروسازی",
          organization: "دانشگاه علوم پزشکی شهید بهشتی",
          period: "۱۳۹۶",
          description: "",
        },
        {
          title: isDoctor ? "دکترای حرفه‌ای پزشکی عمومی" : "کارشناسی ارشد فارماکولوژی",
          organization: "دانشگاه علوم پزشکی",
          period: "۱۳۹۰",
          description: "",
        },
      ];

  return (
    <View style={styles.container} testID="professional-public-profile">
      {/* ========================================================================= */}
      {/* لایه ۱: هدر بنر سراسری Edge-to-Edge با دکمه بازگشت در سمت چپ (هماهنگ با اپ) */}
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

        {/* Floating Top Nav: Back button on the LEFT (left-aligned matching app standard) */}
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
      {/* مشخصات هویتی و ۴ باکس همسان زیر نام (بدون تکرار نام یا متن اضافی)            */}
      {/* ========================================================================= */}
      <View style={styles.identitySection}>
        {/* Avatar and Action Buttons Row under Banner */}
        <View style={styles.avatarAndActionsRow}>
          {/* Avatar overlapping banner border */}
          <View style={styles.avatarWrap}>
            <ProfessionalAvatar
              profile={profile}
              size={98}
            />
            {profile.identity_verified ? (
              <View style={styles.verifiedFloatingBadge}>
                <AppIcon name="BadgeCheck" size={22} color={theme.colors.action.primary} />
              </View>
            ) : null}
            <View style={styles.onlineFloatingDot} />
          </View>

          {/* Bookmark & Share Buttons placed cleanly UNDER the banner image */}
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
                    ? theme.colors.action.primarySoft
                    : theme.colors.background.surface,
                  borderColor: isBookmarked
                    ? theme.colors.action.primary
                    : theme.colors.border.secondary,
                },
                pressed && { opacity: 0.75 },
              ]}
            >
              <AppIcon
                name={isBookmarked ? "BookmarkCheck" : "Bookmark"}
                size={18}
                color={isBookmarked ? theme.colors.action.primary : theme.colors.text.primary}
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
                pressed && { opacity: 0.75 },
              ]}
            >
              <AppIcon name="Share2" size={18} color={theme.colors.text.primary} />
            </Pressable>
          </View>
        </View>

        {/* Doctor Name - Clear, Bold, No Repeated text underneath */}
        <View style={styles.nameHeaderWrap}>
          <AppText variant="headingLg" weight="bold" align="right" color="primary">
            {profile.display_name}
          </AppText>
        </View>

        {/* ۴ باکس همسان زیر نام: تخصص (کلیک‌خور با آیکن استاندارد)، نظام پزشکی، سابقه، نظرات */}
        <View style={styles.heroFourBadgesRow}>
          {/* ۱. تخصص (با آیکن استاندارد و قابلیت کلیک جهت هدایت به جستجوی پزشکان) */}
          <Pressable
            onPress={() => onBrowseArea(primarySpecialty)}
            style={({ pressed }) => [
              styles.heroMetricBox,
              {
                backgroundColor: theme.colors.action.primarySoft,
                borderColor: theme.colors.action.primary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <SpecialtyIcon specialty={primarySpecialty} size={20} color={theme.colors.action.primary} />
            <AppText
              variant="labelSm"
              weight="bold"
              align="center"
              numberOfLines={1}
              style={{ color: theme.colors.action.primary }}
            >
              {primarySpecialty}
            </AppText>
          </Pressable>

          {/* ۲. کد نظام پزشکی */}
          <View
            style={[
              styles.heroMetricBox,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <AppIcon name="IdCard" size={18} color={theme.colors.action.primary} />
            <AppText variant="labelSm" weight="medium" color="secondary" align="center" numberOfLines={1}>
              {`نظام: ${toPersianDigits(profile.license_number)}`}
            </AppText>
          </View>

          {/* ۳. سابقه حرفه‌ای */}
          <View
            style={[
              styles.heroMetricBox,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <AppIcon name="Clock" size={18} color={theme.colors.action.primary} />
            <AppText variant="labelSm" weight="medium" color="secondary" align="center" numberOfLines={1}>
              {`${toPersianDigits(12)} سال سابقه`}
            </AppText>
          </View>

          {/* ۴. امتیاز و نظرات */}
          <Pressable
            onPress={onOpenReviews}
            style={({ pressed }) => [
              styles.heroMetricBox,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <AppIcon name="Star" size={18} color="#D97706" />
            <AppText variant="labelSm" weight="bold" align="center" numberOfLines={1} style={{ color: "#D97706" }}>
              {`۴.۹ (${toPersianDigits(128)})`}
            </AppText>
          </Pressable>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* خدمات قابل دریافت: ۴ باکس ۲ در ۲ با وضعیت فعال، زمان نوبت و قیمت            */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            خدمات قابل دریافت
          </AppText>
        </View>

        <View style={styles.servicesGrid2x2}>
          {gridServices.map((srv) => (
            <Pressable
              key={srv.id}
              onPress={() => onBookAppointment?.(srv.id)}
              style={({ pressed }) => [
                styles.serviceGridCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                },
                pressed && { borderColor: theme.colors.action.primary, opacity: 0.9 },
              ]}
            >
              {/* Card Header: Icon & Active Status Pill */}
              <View style={styles.gridCardHeaderRow}>
                <View
                  style={[
                    styles.gridCardIconWrap,
                    { backgroundColor: theme.colors.action.primarySoft },
                  ]}
                >
                  <AppIcon name={srv.icon} size={20} color={theme.colors.action.primary} />
                </View>

                <View style={styles.gridStatusRow}>
                  <View style={[styles.microGreenDot, { backgroundColor: theme.colors.status.success }]} />
                  <AppText variant="captionSm" style={{ color: theme.colors.status.success, fontSize: 11 }}>
                    {srv.status}
                  </AppText>
                </View>
              </View>

              {/* Title */}
              <AppText variant="bodySm" weight="bold" align="right" color="primary" numberOfLines={1}>
                {srv.title}
              </AppText>

              {/* Earliest Slot / Duration Info */}
              <View style={[styles.slotInfoBadge, { backgroundColor: theme.colors.background.secondary }]}>
                <AppIcon name="Clock" size={12} color={theme.colors.text.secondary} />
                <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                  {srv.slotInfo}
                </AppText>
              </View>

              {/* Price */}
              <AppText
                variant="labelSm"
                weight="bold"
                align="right"
                style={{ color: theme.colors.action.primary, marginTop: 2 }}
              >
                {srv.priceLabel}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* درباره من و رویکرد حرفه‌ای                                               */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            درباره من و رویکرد حرفه‌ای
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
            "پزشک متخصص با سابقه فعالیت بالینی در مراکز دانشگاهی و بیمارستانی تخصصی. رویکرد ما مبتنی بر تشخیص زودهنگام، ارائه مشاوره‌های دقیق و درمان‌های مبتنی بر شواهد علمی به منظور حفظ و بهبود مستمر سلامت بیماران و خانواده‌های گرامی می‌باشد."}
        </AppText>

        <Pressable
          onPress={() => setAboutExpanded((prev) => !prev)}
          style={styles.expandTextLink}
        >
          <AppText
            variant="labelSm"
            weight="bold"
            style={{ color: theme.colors.action.primary }}
          >
            {aboutExpanded ? "نمایش کمتر ↑" : "مشاهده متن کامل معرفی ↓"}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* سوابق و مدارک تحصیلی (نمایش فقط سال گرفتن مدرک)                            */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            سوابق تحصیلی و مدارک
          </AppText>
        </View>

        <View style={styles.timelineStack}>
          {educationTimeline.map((item, idx, arr) => (
            <View key={`${item.title}-${idx}`} style={styles.timelineItemRow}>
              {/* Timeline Indicator Line & Dot */}
              <View style={styles.timelineGraphicColumn}>
                <View
                  style={[
                    styles.timelineDot,
                    { backgroundColor: theme.colors.action.primary },
                  ]}
                />
                {idx < arr.length - 1 && (
                  <View
                    style={[
                      styles.timelineLine,
                      { backgroundColor: theme.colors.border.secondary },
                    ]}
                  />
                )}
              </View>

              {/* Timeline Content - Degree Title, University & Year Only */}
              <View style={styles.timelineTextColumn}>
                <View style={styles.timelineHeaderRow}>
                  <AppText variant="bodySm" weight="bold" align="right" color="primary" style={{ flex: 1 }}>
                    {item.title}
                  </AppText>
                  {item.period ? (
                    <View style={[styles.yearBadge, { backgroundColor: theme.colors.action.primarySoft }]}>
                      <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                        {toPersianDigits(item.period)}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <AppText variant="captionMd" color="secondary" align="right">
                  {item.organization}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* بخش کامیونیتی و انجمن تخصصی پزشک (Care Community)                        */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            انجمن و آموزش‌های تخصصی
          </AppText>
          <View style={[styles.communityBadgePill, { backgroundColor: theme.colors.action.primarySoft }]}>
            <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
              یارا کامیونیتی
            </AppText>
          </View>
        </View>

        <View
          style={[
            styles.communityCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              ...theme.shadows.xs,
            },
          ]}
        >
          <View style={styles.communityTopRow}>
            <View
              style={[
                styles.communityIconWrap,
                { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppIcon name="Users" size={24} color={theme.colors.action.primary} />
            </View>
            <View style={styles.communityTextCol}>
              <AppText variant="bodySm" weight="bold" align="right" color="primary">
                {`انجمن تخصصی ${primarySpecialty} ${profile.display_name}`}
              </AppText>
              <AppText variant="captionSm" color="secondary" align="right">
                {`+${toPersianDigits(1250)} عضو · پرسش و پاسخ‌های بالینی و نکات مراقبت`}
              </AppText>
            </View>
          </View>

          <AppText variant="captionMd" color="secondary" align="right" style={{ lineHeight: 20 }}>
            در این انجمن مقالات آموزشی، توصیه‌های پیشگیرانه و پاسخ به پرتکرارترین سؤالات بیماران به اشتراک گذاشته می‌شود.
          </AppText>

          <Button
            title="مشاهده و عضویت در انجمن"
            variant="outline"
            size="sm"
            leftIcon="ArrowLeft"
            onPress={() => onOpenCommunity?.(profile.id)}
          />
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* نظرات و تجربه مراجعین (اسکرول افقی با امکان مشاهده همه)                    */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            نظرات مراجعین
          </AppText>
          <Pressable onPress={onOpenReviews} hitSlop={8} style={styles.viewAllReviewsBtn}>
            <AppText variant="labelSm" weight="bold" style={{ color: theme.colors.action.primary }}>
              {`مشاهده همه (${toPersianDigits(128)}) ←`}
            </AppText>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalReviewsScroll}
        >
          {patientReviews.map((rev) => (
            <View
              key={rev.id}
              style={[
                styles.horizontalReviewCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                },
              ]}
            >
              <View style={styles.reviewHeaderRow}>
                <View style={styles.reviewUserInfo}>
                  <View
                    style={[
                      styles.reviewAvatarCircle,
                      { backgroundColor: theme.colors.action.primarySoft },
                    ]}
                  >
                    <AppText variant="labelSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                      {rev.initials}
                    </AppText>
                  </View>
                  <View>
                    <AppText variant="labelSm" weight="bold" align="right" color="primary">
                      {rev.name}
                    </AppText>
                    <AppText variant="captionSm" color="tertiary" align="right">
                      {`${rev.serviceTag} · ${rev.date}`}
                    </AppText>
                  </View>
                </View>
                <View style={styles.ratingBadge}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                    {`${rev.rating} ★`}
                  </AppText>
                </View>
              </View>

              <AppText variant="bodySm" color="secondary" align="right" numberOfLines={3} style={styles.reviewQuote}>
                {`«${rev.text}»`}
              </AppText>

              <View style={[styles.subScoresWrap, { borderTopColor: theme.colors.border.subtle }]}>
                <AppText variant="captionSm" color="tertiary" align="right" style={{ fontSize: 11 }}>
                  {rev.subScores}
                </AppText>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* مطب و محل ارائه خدمت حضوری                                                */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            مطب و محل ارائه خدمت حضوری
          </AppText>
        </View>

        <View
          style={[
            styles.clinicCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              ...theme.shadows.xs,
            },
          ]}
        >
          <View style={styles.clinicTopRow}>
            <View
              style={[
                styles.clinicIconWrap,
                { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppIcon name="Building2" size={22} color={theme.colors.action.primary} />
            </View>
            <View style={styles.clinicTitleWrap}>
              <AppText variant="bodySm" weight="bold" align="right" color="primary">
                {isDoctor ? "کلینیک تخصصی و مطب سلامت یارا" : "داروخانه تخصصی یارا"}
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                {profile.practice_address || "تهران، خیابان ولیعصر، نرسیده به میدان ونک، پلاک ۱۲، طبقه سوم"}
              </AppText>
            </View>
          </View>

          <View style={styles.clinicScheduleRow}>
            <AppIcon name="Clock" size={14} color={theme.colors.action.primary} />
            <AppText variant="captionSm" color="secondary" align="right">
              ساعات حضور: شنبه تا چهارشنبه ۱۶:۰۰ الی ۲۰:۰۰
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* سؤالات متداول مراجعین                                                    */}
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

      {/* Bottom spacer for floating action bar */}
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
    // Banner edge-to-edge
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
    // Identity Section Overlapping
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
      marginBottom: 12,
    },
    // 4 Equal Badges / Boxes under name
    heroFourBadgesRow: {
      flexDirection: "row-reverse",
      gap: 8,
      justifyContent: "space-between",
    },
    heroMetricBox: {
      flex: 1,
      borderRadius: 16,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 70,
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
    // 2x2 Services Grid
    servicesGrid2x2: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 10,
      justifyContent: "space-between",
    },
    serviceGridCard: {
      width: "48.2%",
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    gridCardHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    gridCardIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    gridStatusRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    microGreenDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    slotInfoBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 6,
      alignSelf: "flex-start",
    },
    aboutText: {
      lineHeight: 24,
    },
    expandTextLink: {
      alignSelf: "flex-end",
      paddingVertical: 4,
    },
    timelineStack: {
      gap: 0,
    },
    timelineItemRow: {
      flexDirection: "row-reverse",
      gap: 14,
    },
    timelineGraphicColumn: {
      alignItems: "center",
      width: 18,
    },
    timelineDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginTop: 6,
    },
    timelineLine: {
      width: 2,
      flex: 1,
      marginVertical: 4,
    },
    timelineTextColumn: {
      flex: 1,
      paddingBottom: 18,
      gap: 4,
    },
    timelineHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    yearBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    // Community Card
    communityBadgePill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    communityCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    communityTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    communityIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    communityTextCol: {
      flex: 1,
      gap: 2,
    },
    // Horizontal Reviews
    viewAllReviewsBtn: {
      paddingVertical: 4,
    },
    horizontalReviewsScroll: {
      flexDirection: "row-reverse",
      gap: 12,
      paddingVertical: 4,
    },
    horizontalReviewCard: {
      width: 280,
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    reviewHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    reviewUserInfo: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    reviewAvatarCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    ratingBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: "#FEF3C7",
    },
    reviewQuote: {
      lineHeight: 20,
    },
    subScoresWrap: {
      paddingTop: 8,
      borderTopWidth: 1,
    },
    clinicCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    clinicTopRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 12,
    },
    clinicIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    clinicTitleWrap: {
      flex: 1,
      gap: 4,
    },
    clinicScheduleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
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
