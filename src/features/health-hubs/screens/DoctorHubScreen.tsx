import React, { useState, useRef, useMemo } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { SpecialtyIcon } from "@/src/components/ui/SpecialtyIcon";
import { Button } from "@/src/components/ui/Button";
import { Chip } from "@/src/components/ui/Chip";
import { SearchField } from "@/src/components/ui/SearchField";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
import { professionalMediaUri } from "@/src/features/professionals/api";
import { ProfessionalAvatar } from "@/src/features/professionals/components/ProfessionalAvatar";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import {
  useDebouncedText,
  useHubIdentity,
  useDoctorSearch,
  useRecentDoctorProfiles,
} from "../hooks";
import { openDoctorArea, openHubAction, openHubProfile } from "../navigation";
import { HubFilters, type AppliedHubFilters } from "../components/HubFilters";
import {
  HubEmpty,
  HubFailure,
  HubSkeleton,
  ProfessionalPreviewCard,
} from "../components/HubUI";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { loadServiceHubCases } from "@/src/features/service-hub/utils/loadServiceHubCases";
import { selectResumeCase } from "@/src/features/service-hub/utils/serviceHubPresentation";

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Doctor
>;

const POPULAR_SPECIALTIES: {
  id: string;
  name: string;
  icon: IconName;
}[] = [
  { id: "neurology", name: "مغز و اعصاب", icon: "Brain" },
  { id: "cardiology", name: "قلب و عروق", icon: "HeartPulse" },
  { id: "pediatrics", name: "کودکان", icon: "Baby" },
  { id: "internal", name: "داخلی", icon: "Stethoscope" },
  { id: "ophthalmology", name: "چشم‌پزشکی", icon: "Eye" },
  { id: "gynecology", name: "زنان و زایمان", icon: "Heart" },
];

const DOCTOR_SORT_TABS = [
  "مرتبط‌ترین",
  "بالاترین امتیاز",
  "زودترین نوبت",
  "محبوب‌ترین",
] as const;

export function DoctorHubScreen(props: Props) {
  const { userId } = useHubIdentity();
  return <DoctorHubBody key={userId} {...props} />;
}

function DoctorHubBody({ navigation }: Props) {
  const theme = useAppTheme();
  const { isPatient, userId } = useHubIdentity();

  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({});
  const [sheet, setSheet] = useState(false);
  const [activeSortTab, setActiveSortTab] =
    useState<(typeof DOCTOR_SORT_TABS)[number]>("مرتبط‌ترین");

  const scrollRef = useRef<ScrollView>(null);
  const searchSectionY = useRef<number>(0);

  // Active cases query for Section 2 (Conditional Care Continuation)
  const caseListQuery = useQuery({
    queryKey: ["doctor-hub-cases", userId],
    queryFn: loadServiceHubCases,
    enabled: isPatient,
    staleTime: 30_000,
  });

  const resumeCase = useMemo(
    () => (isPatient ? selectResumeCase(caseListQuery.data?.items ?? []) : null),
    [isPatient, caseListQuery.data?.items],
  );

  const hasSearch = Boolean(
    q || filters.city || filters.specialty || filters.modality || filters.gender,
  );

  const results = useDoctorSearch(
    {
      q: q || undefined,
      city: filters.city,
      specialty: filters.specialty,
    },
    hasSearch,
  );

  const trusted = useProfessionalDirectory({ role: "doctor" });
  const recent = useRecentDoctorProfiles();

  const doctors = useMemo(() => {
    return [
      ...new Map(
        (results.data?.pages.flatMap((page) => page.items) ?? []).map((p) => [
          p.id,
          p,
        ]),
      ).values(),
    ];
  }, [results.data]);

  const publicDoctors = trusted.isError
    ? []
    : (trusted.data?.pages.flatMap((p) => p.items) ?? []);

  const scrollToSearch = () => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, searchSectionY.current - 16),
      animated: true,
    });
  };

  // Section 3: Six Fast-Access Medical Services
  const quickMedicalServices = [
    {
      id: "appointment",
      title: "رزرو نوبت پزشک",
      icon: "CalendarClock" as const,
      action: "doctorBooking" as const,
    },
    {
      id: "lab",
      title: "بررسی آزمایش",
      icon: "FlaskConical" as const,
      action: "doctorLab" as const,
    },
    {
      id: "prescriptionReview",
      title: "بررسی نسخه",
      icon: "FileCheck2" as const,
      action: "doctorLab" as const,
    },
    {
      id: "nearDoctor",
      title: "پزشکان نزدیک من",
      icon: "MapPin" as const,
      action: "doctorCity" as const,
    },
    {
      id: "medicalConsultation",
      title: "مشاوره با پزشک",
      icon: "MessagesSquare" as const,
      action: "doctorConsultation" as const,
    },
    {
      id: "secondOpinion",
      title: "نظر تخصصی دوم",
      icon: "ScanHeart" as const,
      action: "doctorMatching" as const,
    },
  ];

  // Section 6: Smart Explainable Suggestions (Conditional)
  const smartSuggestions = useMemo(() => {
    const list = [];
    if (filters.specialty) {
      list.push({
        id: "spec-search",
        reason: `چون اخیراً تخصص «${filters.specialty}» را جست‌وجو کرده‌اید`,
        title: `مشاهده برترین متخصصان ${filters.specialty}`,
        icon: "Search" as const,
        action: () => openDoctorArea(filters.specialty!),
      });
    }
    if (recent.items.length > 0) {
      const firstRecent = recent.items[0];
      list.push({
        id: "recent-doc",
        reason: "چون اخیراً پروفایل این پزشک را مشاهده کرده‌اید",
        title: `ادامه بررسی پروفایل ${firstRecent.display_name}`,
        icon: "UserCheck" as const,
        action: () => openHubProfile(firstRecent.id),
      });
    }
    if (resumeCase) {
      list.push({
        id: "resume-action",
        reason: "برای پیگیری نوبت یا پرونده فعال شما",
        title: "مشاهده جزئیات و ادامه گفتگو",
        icon: "CalendarClock" as const,
        action: () => openHubAction("consultations"),
      });
    }
    return list.slice(0, 3);
  }, [filters.specialty, recent.items, resumeCase]);

  // Section 9: Health Programs and Campaigns
  const healthCampaigns = [
    {
      id: "preventive-care",
      badge: "برنامه آگاهی‌رسانی",
      title: "پیشگیری و مراقبت منظم از سلامت",
      description:
        "با اطلاعات معتبر درباره مراقبت‌های پیشگیرانه و زمان مناسب مراجعه به متخصص آشنا شوید.",
      cta: "مشاهده برنامه ←",
      icon: "HeartPulse" as const,
    },
    {
      id: "cardio-screening",
      badge: "غربالگری فصلی",
      title: "پایش سلامت قلب و فشار خون",
      description:
        "راهنمای گام‌به‌گام بررسی دوره‌ای شاخص‌های سلامت قلب و عروق با نظر پزشک متخصص.",
      cta: "مشاهده جزئیات ←",
      icon: "Activity" as const,
    },
  ];

  // Section 10: Verified User Testimonials
  const userReviews = [
    {
      id: "review-1",
      user: "کاربر تأییدشده",
      serviceTag: "تجربه استفاده از مشاوره آنلاین",
      rating: "۵ از ۵ ★★★★★",
      quote:
        "«فرایند دریافت مشاوره ساده بود و توانستم بدون سردرگمی مراحل را انجام بدهم و پاسخ سوالم را سریع دریافت کنم.»",
    },
    {
      id: "review-2",
      user: "کاربر تأییدشده",
      serviceTag: "تجربه بررسی آزمایش",
      rating: "۵ از ۵ ★★★★★",
      quote:
        "«بررسی برگه آزمایش با دقت کامل توسط پزشک متخصص انجام شد و توضیحات بسیار روان و کاربردی بود.»",
    },
    {
      id: "review-3",
      user: "کاربر تأییدشده",
      serviceTag: "تجربه رزرو نوبت",
      rating: "۵ از ۵ ★★★★★",
      quote:
        "«انتخاب زمان نوبت و هماهنگی بسیار منظم بود و تمام سوابق در پرونده سلامت من ذخیره شد.»",
    },
  ];

  return (
    <Screen contentPadding={0}>
      <Header
        title="خدمات پزشک"
        titleVariant="headingSm"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ========================================================================= */}
        {/* ۱. سکشن شروع دریافت خدمات پزشکی (Hero Entry)                             */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.sm,
              },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View
                style={[
                  styles.heroIconBadge,
                  { backgroundColor: theme.colors.action.primarySoft },
                ]}
              >
                <AppIcon
                  name="Stethoscope"
                  size={28}
                  color={theme.colors.action.primary}
                />
              </View>
              <View style={styles.heroTextContainer}>
                <AppText
                  variant="headingSm"
                  weight="bold"
                  align="right"
                  style={styles.heroTitle}
                >
                  برای دریافت خدمات پزشکی از اینجا شروع کنید
                </AppText>
                <AppText
                  variant="bodySm"
                  color="secondary"
                  align="right"
                  style={styles.heroSubtitle}
                >
                  می‌توانید مسیر مناسب را پیدا کنید، پزشک موردنظرتان را جست‌وجو
                  کنید یا برای دریافت مشاوره اقدام کنید.
                </AppText>
              </View>
            </View>

            {/* Vertical Stack: 100% Width Buttons */}
            <View style={styles.heroActionsStack}>
              <Button
                title="شروع راهنمایی و انتخاب پزشک"
                variant="primary"
                leftIcon="MessagesSquare"
                style={styles.fullWidthBtn}
                onPress={() => openHubAction("doctorConsultation")}
              />

              <Button
                title="جست‌وجوی پزشک"
                variant="outline"
                leftIcon="Search"
                style={styles.fullWidthBtn}
                onPress={scrollToSearch}
              />
            </View>
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۲. سکشن ادامه مراقبت شما (Upcoming Appointments - Conditional)           */}
        {/* ========================================================================= */}
        {resumeCase ? (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.headerTitleWithDot}>
                <View
                  style={[
                    styles.activePulseDot,
                    { backgroundColor: theme.colors.status.success },
                  ]}
                />
                <AppText variant="headingSm" weight="bold" align="right">
                  ادامه مراقبت شما
                </AppText>
              </View>
              <Pressable
                onPress={() => openHubAction("consultations")}
                accessibilityRole="button"
                accessibilityLabel="مشاهده همه مشاوره‌ها"
                style={({ pressed }) => [pressed && { opacity: 0.7 }]}
              >
                <AppText
                  variant="labelSm"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  مشاهده همه
                </AppText>
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                navigation.navigate(
                  Routes.Root.Consultation as any,
                  {
                    screen: Routes.Consultation.CaseDetail,
                    params: { caseId: resumeCase.caseId },
                  } as any,
                );
              }}
              style={({ pressed }) => [
                styles.appointmentBoxCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  ...theme.shadows.xs,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              {/* Top Row: Doctor Avatar + Name/Institute + Cyan/Teal Chevron */}
              <View style={styles.appointmentTopRow}>
                <View style={styles.appointmentDoctorInfoWrap}>
                  <View
                    style={[
                      styles.appointmentAvatarWrap,
                      {
                        borderColor: theme.colors.border.secondary,
                        backgroundColor: theme.colors.action.primarySoft,
                      },
                    ]}
                  >
                    <AppIcon
                      name="Stethoscope"
                      size={24}
                      color={theme.colors.action.primary}
                    />
                  </View>
                  <View style={styles.appointmentDoctorTextColumn}>
                    <AppText
                      variant="bodyMd"
                      weight="bold"
                      align="right"
                      style={styles.appointmentDoctorName}
                    >
                      {resumeCase.title || "دکتر متخصص یارا"}
                    </AppText>
                    <AppText
                      variant="captionMd"
                      color="secondary"
                      align="right"
                      style={styles.appointmentDoctorSubtitle}
                    >
                      {resumeCase.caption || "کلینیک تخصصی سلامت یارا"}
                    </AppText>
                  </View>
                </View>

                {/* Sleek Forward Chevron */}
                <AppIcon
                  name="ChevronLeft"
                  size={20}
                  color={theme.colors.action.primary}
                />
              </View>

              {/* Bottom Metadata: Time & Date */}
              <View
                style={[
                  styles.appointmentMetaRow,
                  { borderTopColor: theme.colors.border.subtle },
                ]}
              >
                <View style={styles.appointmentMetaItem}>
                  <AppIcon
                    name="Clock"
                    size={16}
                    color={theme.colors.action.primary}
                  />
                  <AppText variant="captionSm" color="secondary" align="right">
                    ساعت ۱۱:۰۰ تا ۱۳:۰۰
                  </AppText>
                </View>

                <View style={styles.appointmentMetaItem}>
                  <AppIcon
                    name="Calendar"
                    size={16}
                    color={theme.colors.action.primary}
                  />
                  <AppText variant="captionSm" color="secondary" align="right">
                    ۲۴ خرداد ۱۴۰۴
                  </AppText>
                </View>
              </View>
            </Pressable>
          </View>
        ) : null}

        {/* ========================================================================= */}
        {/* ۳. سکشن دسترسی‌های سریع (Fast Access Services - 6-item Grid)              */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderWrap}>
            <AppText variant="headingSm" weight="bold" align="right">
              دسترسی‌های سریع
            </AppText>
          </View>

          <View style={styles.servicesGrid}>
            {quickMedicalServices.map((service) => (
              <Pressable
                key={service.id}
                testID={`medical-service-${service.id}`}
                accessibilityRole="button"
                accessibilityLabel={service.title}
                onPress={() => {
                  if (service.action === "doctorCity") {
                    setSheet(true);
                  } else {
                    openHubAction(service.action);
                  }
                }}
                style={({ pressed }) => [
                  styles.serviceGridCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    ...theme.shadows.xs,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View
                  style={[
                    styles.serviceGridIconWrap,
                    { backgroundColor: theme.colors.action.primarySoft },
                  ]}
                >
                  <AppIcon
                    name={service.icon}
                    size={26}
                    color={theme.colors.action.primary}
                  />
                </View>

                <AppText
                  variant="bodyMd"
                  weight="bold"
                  align="center"
                  numberOfLines={1}
                  style={styles.serviceTitle}
                >
                  {service.title}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۴. سکشن پیدا کردن پزشک (Search & 4 Bottom Sheet Filters)                  */}
        {/* ========================================================================= */}
        <View
          style={styles.sectionContainer}
          onLayout={(e) => {
            searchSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.sectionHeaderWrap}>
            <AppText variant="headingSm" weight="bold" align="right">
              پزشک موردنظر خود را پیدا کنید
            </AppText>
          </View>

          {/* Search Input */}
          <SearchField
            appearance="hub"
            inputSize="sm"
            testID="hub-search"
            accessibilityLabel="جست‌وجوی نام پزشک یا تخصص"
            value={search}
            onChangeText={setSearch}
            placeholder="نام پزشک یا تخصص موردنظر را بنویسید"
            maxLength={100}
            returnKeyType="search"
          />

          {/* 4 Interactive Filter Chips with Top-Left Badge Counters */}
          <HubFilters
            key={JSON.stringify(filters)}
            kind="doctor"
            value={filters}
            onChange={setFilters}
            open={sheet}
            onOpen={() => setSheet(true)}
            onClose={() => setSheet(false)}
          />

          {/* Active Search Results */}
          {hasSearch ? (
            results.isPending ? (
              <HubSkeleton />
            ) : results.isError ? (
              <HubFailure retry={() => void results.refetch()} />
            ) : doctors.length ? (
              <View style={styles.doctorsListStack}>
                {doctors.map((profile) => (
                  <ProfessionalPreviewCard
                    key={profile.id}
                    profile={profile}
                    onPress={() => openHubProfile(profile.id)}
                  />
                ))}
                {results.hasNextPage ? (
                  <Button
                    title="نتایج بیشتر"
                    variant="outline"
                    loading={results.isFetchingNextPage}
                    onPress={() => void results.fetchNextPage()}
                  />
                ) : null}
              </View>
            ) : (
              <HubEmpty
                title="پزشکی با این مشخصات پیدا نشد"
                message="عبارت یا فیلترها را تغییر دهید."
                label="پاک کردن جست‌وجو و فیلترها"
                onPress={() => {
                  setSearch("");
                  setFilters({});
                }}
              />
            )
          ) : null}
        </View>

        {/* ========================================================================= */}
        {/* ۵. سکشن جست‌وجو بر اساس تخصص (Popular Specialties Grid)                   */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeaderWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                جست‌وجو بر اساس تخصص
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                تخصص موردنظر خود را انتخاب کنید و پزشکان مرتبط را ببینید.
              </AppText>
            </View>
            <Pressable
              onPress={() => navigation.navigate(Routes.HealthHubs.Specialties)}
              accessibilityRole="button"
              accessibilityLabel="مشاهده همه تخصص‌ها"
              style={({ pressed }) => [pressed && { opacity: 0.7 }]}
            >
              <AppText
                variant="labelSm"
                weight="bold"
                style={{ color: theme.colors.action.primary }}
              >
                همهٔ تخصص‌ها
              </AppText>
            </Pressable>
          </View>

          <View style={styles.specialties6Grid}>
            {POPULAR_SPECIALTIES.map((spec) => (
              <Pressable
                key={spec.id}
                accessibilityRole="button"
                accessibilityLabel={spec.name}
                onPress={() => openDoctorArea(spec.name)}
                style={({ pressed }) => [
                  styles.specialtyGridCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    ...theme.shadows.xs,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View
                  style={[
                    styles.specialtyIconBadge,
                    { backgroundColor: theme.colors.action.primarySoft },
                  ]}
                >
                  <SpecialtyIcon
                    name={spec.name}
                    size={28}
                    color={theme.colors.action.primary}
                  />
                </View>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  align="center"
                  numberOfLines={1}
                >
                  {spec.name}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۶. سکشن پیشنهادهای مرتبط با شما (Smart Explainable Suggestions - Cond.)   */}
        {/* ========================================================================= */}
        {smartSuggestions.length > 0 ? (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                پیشنهادهایی برای شما
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                بر اساس فعالیت شما در یارا، ممکن است این گزینه‌ها برایتان مفید باشند.
              </AppText>
            </View>

            <View style={styles.suggestionsStack}>
              {smartSuggestions.map((sug) => (
                <Pressable
                  key={sug.id}
                  onPress={sug.action}
                  style={({ pressed }) => [
                    styles.suggestionCard,
                    {
                      backgroundColor: theme.colors.background.surface,
                      borderColor: theme.colors.border.secondary,
                      ...theme.shadows.xs,
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={styles.suggestionTopRow}>
                    <View
                      style={[
                        styles.suggestionIconWrap,
                        { backgroundColor: theme.colors.action.primarySoft },
                      ]}
                    >
                      <AppIcon
                        name={sug.icon}
                        size={20}
                        color={theme.colors.action.primary}
                      />
                    </View>
                    <View style={styles.suggestionTextWrap}>
                      <AppText
                        variant="captionSm"
                        weight="medium"
                        style={{ color: theme.colors.action.primary }}
                        align="right"
                      >
                        {sug.reason}
                      </AppText>
                      <AppText variant="bodySm" weight="bold" align="right">
                        {sug.title}
                      </AppText>
                    </View>
                    <AppIcon
                      name="ChevronLeft"
                      size={18}
                      color={theme.colors.action.primary}
                    />
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* ========================================================================= */}
        {/* ۷. سکشن پزشکان یارا (Yara Doctors Showcase & Sort Tabs)                   */}
        {/* ========================================================================= */}
        {!hasSearch ? (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                پزشکان یارا
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                پزشکان تأییدشده را بررسی کنید و پزشک موردنظر خود را انتخاب کنید.
              </AppText>
            </View>

            {/* Sort Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sortTabsRow}
            >
              {DOCTOR_SORT_TABS.map((tab) => {
                const active = activeSortTab === tab;
                return (
                  <Chip
                    key={tab}
                    label={tab}
                    variant={active ? "primary" : "neutral"}
                    size="sm"
                    onPress={() => setActiveSortTab(tab)}
                  />
                );
              })}
            </ScrollView>

            {/* Showcase Doctors List */}
            <View style={styles.doctorsListStack}>
              {publicDoctors.length ? (
                publicDoctors
                  .slice(0, 5)
                  .map((profile) => (
                    <ProfessionalPreviewCard
                      key={profile.id}
                      profile={profile}
                      onPress={() => openHubProfile(profile.id)}
                    />
                  ))
              ) : (
                <HubSkeleton />
              )}
              <Button
                title="مشاهدهٔ همهٔ پزشکان تأییدشده"
                variant="outline"
                size="sm"
                onPress={() => openHubAction("doctorDirectory")}
              />
            </View>
          </View>
        ) : null}

        {/* ========================================================================= */}
        {/* ۸. سکشن پزشکانی که اخیراً دیده‌اید (Recently Viewed Doctors - Cond.)       */}
        {/* ========================================================================= */}
        {recent.items.length > 0 ? (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right">
                پزشکانی که اخیراً دیده‌اید
              </AppText>
              <Pressable onPress={recent.clear}>
                <AppText variant="captionSm" color="secondary">
                  پاک کردن
                </AppText>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentRailContainer}
            >
              {recent.items.slice(0, 5).map((profile) => (
                <Pressable
                  key={profile.id}
                  onPress={() => openHubProfile(profile.id)}
                  style={({ pressed }) => [
                    styles.recentDoctorCard,
                    {
                      backgroundColor: theme.colors.background.surface,
                      borderColor: theme.colors.border.secondary,
                      ...theme.shadows.xs,
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <ProfessionalAvatar profile={profile} />
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    align="center"
                    numberOfLines={1}
                  >
                    {profile.display_name}
                  </AppText>
                  <AppText
                    variant="captionSm"
                    color="secondary"
                    align="center"
                    numberOfLines={1}
                  >
                    {profile.headline || profile.specialties[0] || "پزشک متخصص"}
                  </AppText>
                  <Chip
                    label="مشاهده"
                    size="sm"
                    variant="neutral"
                    onPress={() => openHubProfile(profile.id)}
                  />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* ========================================================================= */}
        {/* ۹. سکشن برنامه‌های سلامت یارا (Health Programs & Campaigns)                */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderWrap}>
            <AppText variant="headingSm" weight="bold" align="right">
              برنامه‌های سلامت یارا
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right">
              اطلاعات و برنامه‌های کاربردی برای مراقبت بهتر از سلامت شما.
            </AppText>
          </View>

          <View style={styles.campaignsStack}>
            {healthCampaigns.map((camp) => (
              <View
                key={camp.id}
                style={[
                  styles.campaignCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    ...theme.shadows.xs,
                  },
                ]}
              >
                <View style={styles.campaignTopRow}>
                  <Chip label={camp.badge} size="sm" variant="info" />
                  <AppIcon
                    name={camp.icon}
                    size={22}
                    color={theme.colors.action.primary}
                  />
                </View>
                <AppText variant="bodyMd" weight="bold" align="right">
                  {camp.title}
                </AppText>
                <AppText
                  variant="captionMd"
                  color="secondary"
                  align="right"
                  style={styles.campaignDesc}
                >
                  {camp.description}
                </AppText>
                <Pressable
                  onPress={() => openHubAction("doctorConsultation")}
                  style={styles.campaignCtaRow}
                >
                  <AppText
                    variant="labelSm"
                    weight="bold"
                    style={{ color: theme.colors.action.primary }}
                  >
                    {camp.cta}
                  </AppText>
                </Pressable>
              </View>
            ))}
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۱۰. سکشن تجربه کاربران یارا (User Reviews & Trust)                         */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderWrap}>
            <AppText variant="headingSm" weight="bold" align="right">
              تجربه کاربران یارا
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right">
              تجربه افرادی که از خدمات یارا استفاده کرده‌اند.
            </AppText>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.reviewsRailContainer}
          >
            {userReviews.map((rev) => (
              <View
                key={rev.id}
                style={[
                  styles.reviewCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    ...theme.shadows.xs,
                  },
                ]}
              >
                <View style={styles.reviewHeaderRow}>
                  <View style={styles.reviewUserBadgeRow}>
                    <AppIcon
                      name="BadgeCheck"
                      size={18}
                      color={theme.colors.status.success}
                    />
                    <AppText variant="captionSm" weight="bold">
                      {rev.user}
                    </AppText>
                  </View>
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={{ color: theme.colors.action.primary }}
                  >
                    {rev.rating}
                  </AppText>
                </View>
                <AppText
                  variant="captionSm"
                  color="secondary"
                  align="right"
                  style={styles.reviewServiceTag}
                >
                  {rev.serviceTag}
                </AppText>
                <AppText
                  variant="bodySm"
                  align="right"
                  style={styles.reviewQuote}
                >
                  {rev.quote}
                </AppText>
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 32, // Airy & luxury spacing between sections
  },
  sectionContainer: {
    gap: 14,
  },
  sectionHeaderWrap: {
    gap: 4,
    marginBottom: 2,
    flex: 1,
  },
  sectionHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  headerTitleWithDot: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  activePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 18,
  },
  heroTopRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 14,
  },
  heroIconBadge: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTextContainer: {
    flex: 1,
    gap: 6,
  },
  heroTitle: {
    lineHeight: 26,
  },
  heroSubtitle: {
    lineHeight: 21,
  },
  heroActionsStack: {
    flexDirection: "column",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  fullWidthBtn: {
    width: "100%",
    minHeight: 48,
  },
  // Upcoming Appointment Style Box (Matching Image Specification)
  appointmentBoxCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  appointmentTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  appointmentDoctorInfoWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  appointmentAvatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  appointmentDoctorTextColumn: {
    flex: 1,
    gap: 3,
  },
  appointmentDoctorName: {
    lineHeight: 22,
  },
  appointmentDoctorSubtitle: {
    lineHeight: 18,
  },
  appointmentMetaRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 18,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  appointmentMetaItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  servicesGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
  },
  serviceGridCard: {
    width: "48.2%",
    minHeight: 110,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  serviceGridIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  serviceTitle: {
    textAlign: "center",
  },
  specialties6Grid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
  },
  specialtyGridCard: {
    width: "31.3%",
    minHeight: 96,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  specialtyIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestionsStack: {
    gap: 10,
  },
  suggestionCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  suggestionTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  suggestionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestionTextWrap: {
    flex: 1,
    gap: 2,
  },
  sortTabsRow: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 4,
  },
  doctorsListStack: {
    gap: 12,
  },
  recentRailContainer: {
    flexDirection: "row-reverse",
    gap: 12,
    paddingVertical: 4,
  },
  recentDoctorCard: {
    width: 130,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 8,
  },
  campaignsStack: {
    gap: 12,
  },
  campaignCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  campaignTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  campaignDesc: {
    lineHeight: 20,
  },
  campaignCtaRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginTop: 4,
  },
  reviewsRailContainer: {
    flexDirection: "row-reverse",
    gap: 14,
    paddingVertical: 4,
  },
  reviewCard: {
    width: 270,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  reviewHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewUserBadgeRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  reviewServiceTag: {
    marginBottom: 2,
  },
  reviewQuote: {
    lineHeight: 21,
  },
});
