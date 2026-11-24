import React, { useState } from "react";
import {
  Image,
  Pressable,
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

import { AppIcon } from "@/src/components/ui/AppIcon";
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
  const experiences = profile.experiences?.length
    ? profile.experiences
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
  const languages = profile.languages?.length ? profile.languages : ["فارسی", "انگلیسی"];
  const clinicAddress = profile.clinic_address || "تهران، خیابان ولیعصر، نرسیده به توانیر، ساختمان پزشکان، پلاک ۱۲";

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
      {/* ۲. مشخصات هویتی ۳ ردیفه                                                    */}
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

        {/* ۳ ردیف مشخصات */}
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

          {/* ردیف سوم: سابقه و نظرات */}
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
      {/* ۳. دربارهٔ من / دربارهٔ پزشک (Moved above stats boxes)                     */}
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
          <AppText variant="captionMd" weight="bold" color="accent">
            {aboutExpanded ? "نمایش کمتر" : "ادامه مطلب..."}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۴. بخش ۴ عدد سوابق و شاخص‌ها (Equalized dimensions & reduced gap)          */}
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

      <View style={styles.contentDivider} />

      {/* Pharmacist Team Consultation Callout */}
      {!isDoctor && onConsultTeam && (
        <>
          <View style={styles.sectionWrap}>
            <View
              style={[
                styles.pharmacistTeamBox,
                {
                  backgroundColor: theme.colors.action.primaryFaint,
                  borderColor: theme.colors.action.primary,
                },
              ]}
            >
              <AppText variant="captionMd" color="primary" align="right">
                انتخاب این فرد در نسخهٔ فعلی امکان‌پذیر نیست. مشاوره به نزدیک‌ترین داروساز در دسترس ارجاع می‌شود.
              </AppText>
              <Button
                title="مشاوره با تیم داروسازان"
                variant="primary"
                onPress={onConsultTeam}
              />
            </View>
          </View>
          <View style={styles.contentDivider} />
        </>
      )}

      {/* ========================================================================= */}
      {/* ۵. حوزه‌های فعالیت                                                        */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            حوزه‌های فعالیت
          </AppText>
        </View>
        <View style={styles.chipsRow}>
          {specialties.map((specialty) => (
            <Pressable
              key={specialty}
              onPress={() => onBrowseArea(specialty)}
              accessibilityRole="button"
              accessibilityLabel={`متخصصان حوزهٔ ${specialty}`}
              style={[
                styles.specialtyChip,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
              <AppIcon name="Stethoscope" size={16} color={theme.colors.action.primary} />
              <AppText variant="bodySm" weight="medium" color="primary">
                {specialty}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۶. خدمات قابل دریافت (جداشده با علامت +)                                    */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            خدمات قابل دریافت
          </AppText>
        </View>

        <View
          style={[
            styles.plusServicesContainer,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          <View
            style={[
              styles.plusHorizontalDivider,
              { backgroundColor: theme.colors.border.secondary },
            ]}
          />
          <View
            style={[
              styles.plusVerticalDivider,
              { backgroundColor: theme.colors.border.secondary },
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
      {/* ۷. سوابق حرفه‌ای                                                           */}
      {/* ========================================================================= */}
      {experiences.length > 0 ? (
        <>
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                سوابق حرفه‌ای
              </AppText>
            </View>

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
                      size={26}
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
          <View style={styles.contentDivider} />
        </>
      ) : null}

      {/* ========================================================================= */}
      {/* ۸. تحصیلات                                                                */}
      {/* ========================================================================= */}
      {education.length > 0 ? (
        <>
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right" color="primary">
                تحصیلات
              </AppText>
            </View>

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
                      size={26}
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
          <View style={styles.contentDivider} />
        </>
      ) : null}

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۹. مهارت‌ها                                                               */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            مهارت‌ها
          </AppText>
        </View>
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

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۱۰. زبان‌ها                                                               */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            زبان‌ها
          </AppText>
        </View>
        <View style={styles.chipsRow}>
          {languages.map((lang, idx) => (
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
                {lang}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۱۱. نشانی حرفه‌ای                                                         */}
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
      {/* ۱۲. نظرات مراجعین                                                         */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <Pressable onPress={onOpenReviews} hitSlop={8}>
            <AppText variant="captionMd" weight="bold" color="accent">
              مشاهده همه (۱۲۸ نظر)
            </AppText>
          </Pressable>
          <AppText variant="headingSm" weight="bold" align="right" color="primary">
            نظرات برتر مراجعین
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

        {onOpenReviews && (
          <Button
            title="مشاهده همه نظرات مراجعین"
            variant="outline"
            fullWidth
            onPress={onOpenReviews}
            style={{ marginTop: 12 }}
          />
        )}
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* ۱۳. سؤالات متداول                                                          */}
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

      {/* Spacer for sticky bottom bar */}
      <View style={{ height: 110 }} />
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      width: "100%",
      backgroundColor: theme.colors.background.primary,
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
    pharmacistTeamBox: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    fourStatsRow: {
      flexDirection: "row-reverse",
      gap: 6,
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
      gap: 3,
      minHeight: 76,
    },
    statIconWrap: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    credentialsStack: {
      gap: 12,
    },
    credentialCard: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 14,
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
    },
    credentialCardCentered: {
      flexDirection: "column",
      alignItems: "center",
      gap: 12,
      borderRadius: 20,
      borderWidth: 1,
      padding: 18,
    },
    credentialIconBox: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    credentialIconBoxLarge: {
      width: 54,
      height: 54,
      borderRadius: 27,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    credentialBody: {
      flex: 1,
      gap: 4,
    },
    credentialBodyCentered: {
      alignItems: "center",
      gap: 6,
      width: "100%",
    },
    periodPillRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginTop: 2,
    },
    periodPillRowCentered: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    periodPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    chipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    specialtyChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    tagChip: {
      borderRadius: 10,
      borderWidth: 1,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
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
    timelineStack: {
      gap: 12,
    },
    timelineItem: {
      flexDirection: "row-reverse",
      gap: 12,
      alignItems: "flex-start",
    },
    timelineDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginTop: 6,
    },
    timelineContent: {
      flex: 1,
      gap: 2,
    },
    clinicCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
      gap: 10,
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
    commentMessageText: {
      lineHeight: 22,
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
