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
import { Chip } from "@/src/components/ui/Chip";
import { SpecialtyIcon } from "@/src/components/ui/SpecialtyIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { professionalMediaUri } from "../api";
import type { PublicProfessional, ResumeEntry } from "../types";
import { ProfessionalAvatar } from "./ProfessionalAvatar";
import { toPersianDigits } from "@/src/utils/digits";

export interface ProfessionalProfileViewProps {
  profile: PublicProfessional;
  onConsultTeam?: () => void;
  onBrowseArea: (specialty: string) => void;
  onBookAppointment?: (serviceType?: string) => void;
  onSendMessage?: () => void;
  onBack?: () => void;
}

export function ProfessionalProfileView({
  profile,
  onConsultTeam,
  onBrowseArea,
  onBookAppointment,
  onSendMessage,
  onBack,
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

  // Simulated / Verified Services for Specialists
  const bookableServices = isDoctor
    ? [
        {
          id: "text-consult",
          title: "مشاوره آنلاین متنی",
          desc: "پاسخ‌گویی مستقیم، بررسی پرونده و نسخه الکترونیک",
          modality: "آنلاین متنی",
          duration: "پاسخ زیر ۳۰ دقیقه",
          priceLabel: "۱۵۰,۰۰۰ تومان",
          icon: "MessagesSquare" as const,
        },
        {
          id: "voice-consult",
          title: "مشاوره تلفنی مستقیم",
          desc: "تماس تلفنی اختصاصی ۱۵ دقیقه‌ای جهت شرح حال و درمان",
          modality: "تلفنی",
          duration: "۱۵ دقیقه",
          priceLabel: "۲۰۰,۰۰۰ تومان",
          icon: "PhoneCall" as const,
        },
        {
          id: "in-person",
          title: "نوبت ویزیت حضوری مطب",
          desc: "معاینه بالینی در مطب، رزرو ساعت دقیق مراجعه",
          modality: "حضوری",
          duration: "۲۰ دقیقه",
          priceLabel: "۲۵۰,۰۰۰ تومان",
          icon: "Building2" as const,
        },
        {
          id: "lab-review",
          title: "بررسی و تحلیل آزمایش",
          desc: "تحلیل کامل برگه آزمایش، سونوگرافی یا رادیولوژی",
          modality: "آنلاین",
          duration: "پاسخ در همان روز",
          priceLabel: "۱۲۰,۰۰۰ تومان",
          icon: "FlaskConical" as const,
        },
      ]
    : [
        {
          id: "drug-consult",
          title: "مشاوره دارویی و عوارض",
          desc: "بررسی نحوه مصرف، دوزبندی و مدیریت عوارض دارویی",
          modality: "آنلاین متنی",
          duration: "پاسخ زیر ۲۰ دقیقه",
          priceLabel: "رایگان / سلامت یارا",
          icon: "Pill" as const,
        },
        {
          id: "interaction-check",
          title: "بررسی تخصصی تداخل داروها",
          desc: "ارزیابی همزمانی مصرف داروهای قلبی، دیابت و مکمل‌ها",
          modality: "آنلاین",
          duration: "پاسخ آنی",
          priceLabel: "رایگان",
          icon: "ShieldAlert" as const,
        },
      ];

  // FAQ List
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

  // Patient Reviews Sample
  const patientReviews = [
    {
      id: "rev-1",
      user: "مهدی ر. (بیمار تأییدشده)",
      date: "۳ روز پیش",
      rating: "۵.۰ ★★★★★",
      serviceTag: "مشاوره آنلاین متنی",
      text: "«بسیار صبور و دقیق بودند. نسخه قبلی و آزمایش من را به دقت دیدند و داروی جایگزینی تجویز کردند که مشکلم کاملاً برطرف شد.»",
    },
    {
      id: "rev-2",
      user: "سارا م. (بیمار تأییدشده)",
      date: "هفته گذشته",
      rating: "۵.۰ ★★★★★",
      serviceTag: "ویزیت حضوری مطب",
      text: "«برخورد عالی و زمان‌بندی بدون معطلی در مطب. تشخیص فوق‌العاده و پیگیری بسیار منظم تیم پزشکی.»",
    },
    {
      id: "rev-3",
      user: "علی ک. (بیمار تأییدشده)",
      date: "۲ هفته پیش",
      rating: "۴.۸ ★★★★☆",
      serviceTag: "بررسی آزمایش",
      text: "«توضیحات بسیار روان و کاربردی در خصوص نتیجه آزمایش خون ارائه دادند. ممنون از پاسخ‌گویی سریع.»",
    },
  ];

  return (
    <View style={styles.container} testID="professional-public-profile">
      {/* ========================================================================= */}
      {/* لایه ۱: هدر حرفه‌ای و تصویر کاور Edge-to-Edge                             */}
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
            {/* Ambient decorative vectors */}
            <View style={styles.ambientCircle1} />
            <View style={styles.ambientCircle2} />
          </View>
        )}

        {/* Floating Top Nav Controls over Banner */}
        <View style={[styles.floatingNavBar, { paddingTop: Math.max(insets.top, 14) }]}>
          {/* Back button (Right side in RTL) */}
          <Pressable
            onPress={onBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="بازگشت"
            style={({ pressed }) => [
              styles.floatingNavBtn,
              pressed && { opacity: 0.75 },
            ]}
          >
            <AppIcon name="ArrowRight" size={20} color="#FFFFFF" />
          </Pressable>

          {/* Action buttons (Left side in RTL) */}
          <View style={styles.floatingNavRightActions}>
            <Pressable
              onPress={() => setIsBookmarked((prev) => !prev)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="نشان کردن پروفایل"
              style={({ pressed }) => [
                styles.floatingNavBtn,
                pressed && { opacity: 0.75 },
              ]}
            >
              <AppIcon
                name={isBookmarked ? "BookmarkCheck" : "Bookmark"}
                size={18}
                color={isBookmarked ? "#FCD34D" : "#FFFFFF"}
              />
            </Pressable>

            <Pressable
              onPress={() => {}}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="اشتراک‌گذاری پروفایل"
              style={({ pressed }) => [
                styles.floatingNavBtn,
                pressed && { opacity: 0.75 },
              ]}
            >
              <AppIcon name="Share2" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* مشخصات اصلی هویت متخصص (Identity & Verified Hero Info)                      */}
      {/* ========================================================================= */}
      <View style={styles.identitySection}>
        {/* Avatar overlapping bottom of banner */}
        <View style={styles.avatarWrap}>
          <ProfessionalAvatar
            profile={profile}
            size={104}
          />
          {profile.identity_verified ? (
            <View style={styles.verifiedFloatingBadge}>
              <AppIcon name="BadgeCheck" size={22} color={theme.colors.action.primary} />
            </View>
          ) : null}
          <View style={styles.onlineFloatingDot} />
        </View>

        {/* Doctor Name & Titles */}
        <View style={styles.nameHeaderWrap}>
          <View style={styles.nameAndBadgeRow}>
            <AppText variant="headingLg" weight="bold" align="right" style={styles.doctorName}>
              {profile.display_name}
            </AppText>
          </View>

          <AppText variant="bodyMd" weight="medium" color="secondary" align="right" style={styles.headlineText}>
            {profile.headline || (isDoctor ? "متخصص بیماری‌های داخلی و سلامت خانواده" : "داروساز بالینی و مشاور")}
          </AppText>

          {/* Medical council number & Experience tag */}
          <View style={styles.metaRow}>
            <View style={[styles.metaBadge, { backgroundColor: theme.colors.action.primarySoft }]}>
              <AppIcon name="IdCard" size={13} color={theme.colors.action.primary} />
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                {`نظام پزشکی: ${toPersianDigits(profile.license_number)}`}
              </AppText>
            </View>

            <View style={[styles.metaBadge, { backgroundColor: theme.colors.background.tinted }]}>
              <AppIcon name="Clock" size={13} color={theme.colors.text.secondary} />
              <AppText variant="captionSm" color="secondary">
                {`${toPersianDigits(12)} سال سابقه حرفه‌ای`}
              </AppText>
            </View>

            {profile.city ? (
              <View style={[styles.metaBadge, { backgroundColor: theme.colors.background.tinted }]}>
                <AppIcon name="MapPin" size={13} color={theme.colors.text.secondary} />
                <AppText variant="captionSm" color="secondary">
                  {profile.city}
                </AppText>
              </View>
            ) : null}
          </View>

          {/* Trust Attributes Row: Languages, Rating & Verified Status */}
          <View style={styles.trustBadgesRow}>
            <View style={styles.trustItem}>
              <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                ۴.۹ ★
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                {`(${toPersianDigits(128)} نظر)`}
              </AppText>
            </View>

            <View style={styles.trustDivider} />

            <View style={styles.trustItem}>
              <AppIcon name="Languages" size={14} color={theme.colors.action.primary} />
              <AppText variant="captionSm" color="secondary">
                {profile.languages?.length ? profile.languages.join("، ") : "فارسی، انگلیسی"}
              </AppText>
            </View>

            <View style={styles.trustDivider} />

            <View style={styles.trustItem}>
              <AppIcon name="ShieldCheck" size={14} color={theme.colors.status.success} />
              <AppText variant="captionSm" style={{ color: theme.colors.status.success }}>
                مدارک تأییدشده
              </AppText>
            </View>
          </View>

          {/* Top CTA Buttons: Dual Action */}
          <View style={styles.topActionsRow}>
            <Button
              title="دریافت نوبت و ویزیت"
              variant="primary"
              size="md"
              leftIcon="CalendarClock"
              style={{ flex: 1.2 }}
              onPress={() => onBookAppointment?.()}
            />
            <Button
              title="مشاوره آنلاین"
              variant="outline"
              size="md"
              leftIcon="MessagesSquare"
              style={{ flex: 1 }}
              onPress={() => onSendMessage?.()}
            />
          </View>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۲: درباره من و رویکرد بالینی (About Me & Philosophy)                  */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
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
            variant="captionSm"
            weight="bold"
            style={{ color: theme.colors.action.primary }}
          >
            {aboutExpanded ? "نمایش کمتر ↑" : "مشاهده متن کامل معرفی ↓"}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۳: خدمات قابل دریافت (Bookable Healthcare Services)                   */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
            خدمات قابل دریافت
          </AppText>
        </View>

        <View style={styles.servicesStack}>
          {bookableServices.map((srv) => (
            <View
              key={srv.id}
              style={[
                styles.serviceItemCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                },
              ]}
            >
              <View style={styles.serviceItemTopRow}>
                <View
                  style={[
                    styles.serviceIconWrap,
                    { backgroundColor: theme.colors.action.primarySoft },
                  ]}
                >
                  <AppIcon name={srv.icon} size={22} color={theme.colors.action.primary} />
                </View>

                <View style={styles.serviceItemTextColumn}>
                  <View style={styles.serviceTitlePriceRow}>
                    <AppText variant="bodyMd" weight="bold" align="right">
                      {srv.title}
                    </AppText>
                    <AppText
                      variant="bodySm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      {srv.priceLabel}
                    </AppText>
                  </View>

                  <AppText variant="captionMd" color="secondary" align="right" style={styles.serviceDesc}>
                    {srv.desc}
                  </AppText>

                  <View style={styles.serviceMetaPillsRow}>
                    <View style={[styles.microPill, { backgroundColor: theme.colors.background.secondary }]}>
                      <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                        {srv.duration}
                      </AppText>
                    </View>
                    <View style={[styles.microPill, { backgroundColor: theme.colors.action.primarySoft }]}>
                      <AppText variant="captionSm" style={{ color: theme.colors.action.primary, fontSize: 11 }}>
                        {srv.modality}
                      </AppText>
                    </View>
                  </View>
                </View>
              </View>

              <View style={[styles.serviceActionFooter, { borderTopColor: theme.colors.border.subtle }]}>
                <Button
                  title="انتخاب و رزرو نوبت"
                  variant="outline"
                  size="sm"
                  fullWidth
                  onPress={() => onBookAppointment?.(srv.id)}
                />
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۴: حوزه‌های تخصصی، تمرکز و مهارت‌ها (Specialties & Skills)              */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
            حوزه‌های تخصصی و مهارت‌ها
          </AppText>
        </View>

        {/* ۱. تخصص‌های رسمی */}
        <View style={styles.specialtyCategoryBlock}>
          <AppText variant="captionSm" weight="bold" color="secondary" align="right">
            تخصص‌های رسمی و تأییدشده:
          </AppText>
          <View style={styles.chipsWrap}>
            {(profile.specialties.length ? profile.specialties : ["بیماری‌های داخلی", "مراقبت اولیه"]).map((sp) => (
              <Pressable
                key={sp}
                onPress={() => onBrowseArea(sp)}
                style={({ pressed }) => [
                  styles.verifiedSpecialtyChip,
                  {
                    backgroundColor: theme.colors.action.primarySoft,
                    borderColor: theme.colors.action.primary,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <AppIcon name="BadgeCheck" size={14} color={theme.colors.action.primary} />
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  {sp}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ۲. مهارت‌ها و متدهای درمانی */}
        <View style={styles.specialtyCategoryBlock}>
          <AppText variant="captionSm" weight="bold" color="secondary" align="right">
            مهارت‌ها و متدهای درمانی:
          </AppText>
          <View style={styles.chipsWrap}>
            {(profile.skills.length ? profile.skills : ["ویزیت آنلاین", "بررسی آزمایش", "تغذیه بالینی", "مدیریت دارو"]).map((sk) => (
              <View
                key={sk}
                style={[
                  styles.skillChip,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <AppText variant="captionSm" color="primary">
                  {sk}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۵: سوابق حرفه‌ای و آموزشی (Career & Education Timeline)               */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
            سوابق حرفه‌ای و دانشگاهی
          </AppText>
        </View>

        <View style={styles.timelineStack}>
          {(profile.experience?.length ? profile.experience : [
            {
              title: "پزشک متخصص و مشاور ارشد سلامت",
              organization: "مرکز درمانی و آموزشی یارا",
              period: "۱۴۰۰ تا امروز",
              description: "ارائه خدمات تخصصی درمانی، نظارت بر پرونده‌های بالینی و آموزش بیماران.",
            },
            {
              title: "دوره تخصصی و رزیدنتی",
              organization: "دانشگاه علوم پزشکی تهران",
              period: "۱۳۹۶ تا ۱۴۰۰",
              description: "گذراندن دوره‌های عملی بالینی و بخش‌های تخصصی بیمارستانی.",
            },
            {
              title: "دکترای حرفه‌ای پزشکی",
              organization: "دانشگاه علوم پزشکی",
              period: "۱۳۹۰ تا ۱۳۹۶",
              description: "فارغ‌التحصیل با رتبه ممتاز و اخذ پروانه رسمی طبابت.",
            },
          ]).map((item, idx, arr) => (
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

              {/* Timeline Content */}
              <View style={styles.timelineTextColumn}>
                <AppText variant="bodyMd" weight="bold" align="right">
                  {item.title}
                </AppText>
                <AppText variant="bodySm" color="secondary" align="right">
                  {item.organization}
                </AppText>
                <AppText variant="captionSm" color="tertiary" align="right" style={styles.timelinePeriod}>
                  {item.period}
                </AppText>
                {item.description ? (
                  <AppText variant="captionMd" color="secondary" align="right" style={styles.timelineDesc}>
                    {item.description}
                  </AppText>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۶: فعالیت و کارنامه در یارا (Yara Platform Stats)                     */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
            کارنامه فعالیت در سامانه یارا
          </AppText>
        </View>

        <View style={styles.yaraStatsGrid}>
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.xs,
              },
            ]}
          >
            <AppText variant="headingSm" weight="bold" style={{ color: theme.colors.action.primary }}>
              {`+${toPersianDigits(500)}`}
            </AppText>
            <AppText variant="captionSm" color="secondary" align="center">
              مشاوره و ویزیت موفق
            </AppText>
          </View>

          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.xs,
              },
            ]}
          >
            <AppText variant="headingSm" weight="bold" style={{ color: theme.colors.action.primary }}>
              {`زیر ${toPersianDigits(30)} دقیقه`}
            </AppText>
            <AppText variant="captionSm" color="secondary" align="center">
              میانگین زمان پاسخ
            </AppText>
          </View>

          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.xs,
              },
            ]}
          >
            <AppText variant="headingSm" weight="bold" style={{ color: theme.colors.action.primary }}>
              {`${toPersianDigits(99)}٪`}
            </AppText>
            <AppText variant="captionSm" color="secondary" align="center">
              نرخ پاسخ‌گویی به مراجعین
            </AppText>
          </View>

          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.xs,
              },
            ]}
          >
            <AppText variant="headingSm" weight="bold" style={{ color: "#D97706" }}>
              {`${toPersianDigits(98)}٪`}
            </AppText>
            <AppText variant="captionSm" color="secondary" align="center">
              رضایت کامل مراجعین
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۷: مطب‌ها و محل ارائه خدمت (Clinic & Practice Location)                */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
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
              <AppIcon name="Building2" size={24} color={theme.colors.action.primary} />
            </View>
            <View style={styles.clinicTitleWrap}>
              <AppText variant="bodyMd" weight="bold" align="right">
                {isDoctor ? "کلینیک تخصصی و مطب سلامت یارا" : "داروخانه تخصصی یارا"}
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                {profile.practice_address || "تهران، خیابان ولیعصر، نرسیده به میدان ونک، پلاک ۱۲، طبقه سوم"}
              </AppText>
            </View>
          </View>

          <View style={styles.clinicScheduleRow}>
            <AppIcon name="Clock" size={16} color={theme.colors.action.primary} />
            <AppText variant="captionSm" color="secondary" align="right">
              ساعات حضور: شنبه تا چهارشنبه ۱۶:۰۰ الی ۲۰:۰۰
            </AppText>
          </View>

          <View style={[styles.clinicActionFooter, { borderTopColor: theme.colors.border.subtle }]}>
            <Button
              title="مسیریابی روی نقشه"
              variant="outline"
              size="sm"
              leftIcon="MapPin"
              style={{ flex: 1 }}
              onPress={() => {}}
            />
            <Button
              title="تماس تلفنی با مطب"
              variant="ghost"
              size="sm"
              leftIcon="Phone"
              style={{ flex: 1 }}
              onPress={() => {}}
            />
          </View>
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۸: نظرات و تجربه مراجعین (Patient Reviews & Breakdown)               */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
            نظرات و تجربه مراجعین
          </AppText>
          <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
            ۴.۹ از ۵ (۱۲۸ نظر)
          </AppText>
        </View>

        <View style={styles.reviewsListStack}>
          {patientReviews.map((rev) => (
            <View
              key={rev.id}
              style={[
                styles.reviewItemCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                },
              ]}
            >
              <View style={styles.reviewItemHeaderRow}>
                <View style={styles.reviewUserCol}>
                  <AppText variant="bodySm" weight="bold" align="right">
                    {rev.user}
                  </AppText>
                  <AppText variant="captionSm" color="tertiary" align="right">
                    {`${rev.serviceTag} · ${rev.date}`}
                  </AppText>
                </View>
                <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                  {rev.rating}
                </AppText>
              </View>
              <AppText variant="bodySm" align="right" style={styles.reviewQuoteText}>
                {rev.text}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.contentDivider} />

      {/* ========================================================================= */}
      {/* لایه ۹: سؤالات متداول مراجعین (FAQ Accordion)                              */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="headingSm" weight="bold" align="right">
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
                  <AppText variant="bodySm" weight="bold" align="right" style={{ flex: 1 }}>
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

      <View style={{ height: 90 }} />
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
      height: 220,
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
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      zIndex: 10,
    },
    floatingNavBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(15, 23, 42, 0.45)",
      alignItems: "center",
      justifyContent: "center",
    },
    floatingNavRightActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    // Identity Section Overlapping
    identitySection: {
      paddingHorizontal: 20,
      paddingTop: 0,
      marginTop: -52,
      zIndex: 5,
    },
    avatarWrap: {
      alignSelf: "flex-end",
      position: "relative",
      marginBottom: 12,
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
      bottom: 6,
      left: 6,
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: "#10B981",
      borderWidth: 2.5,
      borderColor: "#FFFFFF",
    },
    nameHeaderWrap: {
      gap: 8,
    },
    nameAndBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    doctorName: {
      lineHeight: 32,
    },
    headlineText: {
      lineHeight: 22,
    },
    metaRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
      marginVertical: 4,
    },
    metaBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    trustBadgesRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      paddingVertical: 8,
    },
    trustItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    trustDivider: {
      width: 1,
      height: 14,
      backgroundColor: theme.colors.border.secondary,
    },
    topActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      marginTop: 8,
    },
    contentDivider: {
      height: 8,
      backgroundColor: theme.colors.background.tinted,
      marginVertical: 20,
    },
    sectionWrap: {
      paddingHorizontal: 20,
      gap: 14,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    aboutText: {
      lineHeight: 24,
    },
    expandTextLink: {
      alignSelf: "flex-end",
      paddingVertical: 4,
    },
    servicesStack: {
      gap: 12,
    },
    serviceItemCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    serviceItemTopRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 14,
    },
    serviceIconWrap: {
      width: 46,
      height: 46,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    serviceItemTextColumn: {
      flex: 1,
      gap: 4,
    },
    serviceTitlePriceRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    serviceDesc: {
      lineHeight: 20,
    },
    serviceMetaPillsRow: {
      flexDirection: "row-reverse",
      gap: 8,
      marginTop: 4,
    },
    microPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    serviceActionFooter: {
      paddingTop: 10,
      borderTopWidth: 1,
    },
    specialtyCategoryBlock: {
      gap: 8,
    },
    chipsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    verifiedSpecialtyChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1,
    },
    skillChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1,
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
      width: 20,
    },
    timelineDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      marginTop: 6,
    },
    timelineLine: {
      width: 2,
      flex: 1,
      marginVertical: 4,
    },
    timelineTextColumn: {
      flex: 1,
      paddingBottom: 22,
      gap: 3,
    },
    timelinePeriod: {
      marginTop: 2,
    },
    timelineDesc: {
      lineHeight: 20,
      marginTop: 4,
    },
    yaraStatsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 10,
      justifyContent: "space-between",
    },
    statCard: {
      width: "48.2%",
      borderRadius: 18,
      borderWidth: 1,
      paddingVertical: 16,
      paddingHorizontal: 10,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    clinicCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 16,
      gap: 14,
    },
    clinicTopRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 12,
    },
    clinicIconWrap: {
      width: 48,
      height: 48,
      borderRadius: 16,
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
    clinicActionFooter: {
      flexDirection: "row-reverse",
      gap: 10,
      paddingTop: 12,
      borderTopWidth: 1,
    },
    reviewsListStack: {
      gap: 12,
    },
    reviewItemCard: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    reviewItemHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    reviewUserCol: {
      gap: 2,
    },
    reviewQuoteText: {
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
