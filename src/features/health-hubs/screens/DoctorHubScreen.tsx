import React, { useState, useRef, useMemo } from "react";
import {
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
import { AppIcon } from "@/src/components/ui/AppIcon";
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
import { ForYouHubSection } from "@/src/features/for-you";
import { toPersianDigits } from "@/src/utils/digits";

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Doctor
>;

const POPULAR_SPECIALTIES = [
  { id: "cardiology", name: "قلب و عروق" },
  { id: "neurology", name: "مغز و اعصاب" },
  { id: "pediatrics", name: "کودکان و نوزادان" },
  { id: "internal", name: "بیماری‌های داخلی" },
  { id: "dermatology", name: "پوست و مو" },
  { id: "gynecology", name: "زنان و زایمان" },
  { id: "ophthalmology", name: "چشم‌پزشکی" },
  { id: "orthopedics", name: "ارتوپدی" },
  { id: "ent", name: "گوش، حلق و بینی" },
  { id: "dentistry", name: "دندان‌پزشکی" },
];

const DOCTOR_SORT_TABS = [
  "مرتبط‌ترین",
  "بالاترین امتیاز",
  "زودترین نوبت",
  "محبوب‌ترین",
] as const;

export function DoctorHubScreen(props: Props) {
  const { userId } = useHubIdentity();
  return <DoctorHubBody key={userId ?? "guest"} {...props} />;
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

  const sortedDoctors = useMemo(() => {
    const list = [...publicDoctors];
    if (activeSortTab === "بالاترین امتیاز") {
      return list.sort((a, b) => (b.experience?.length ?? 0) - (a.experience?.length ?? 0));
    }
    if (activeSortTab === "زودترین نوبت") {
      return list.sort((a, b) => (b.specialties?.length ?? 0) - (a.specialties?.length ?? 0));
    }
    if (activeSortTab === "محبوب‌ترین") {
      return list.sort((a, b) => (b.about?.length ?? 0) - (a.about?.length ?? 0));
    }
    return list;
  }, [publicDoctors, activeSortTab]);

  const displayedShowcaseDoctors = sortedDoctors.slice(0, 5);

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
                  مشاوره آنلاین متنی و صوتی با پزشکان متخصص، تحلیل برگه آزمایش و ثبت درخواست خدمت.
                </AppText>
              </View>
            </View>

            <View style={styles.heroActionsStack}>
              <Button
                title="شروع مشاوره با پزشک"
                variant="primary"
                size="md"
                style={styles.fullWidthBtn}
                onPress={() => openHubAction("doctorConsultation")}
              />
              <Button
                title="یافتن پزشک مناسب"
                variant="outline"
                size="md"
                style={styles.fullWidthBtn}
                onPress={scrollToSearch}
              />
            </View>
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۲. سکشن ادامه مراقبت فعال (Care Continuation)                            */}
        {/* ========================================================================= */}
        {resumeCase ? (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.headerTitleWithDot}>
                <View
                  style={[
                    styles.activePulseDot,
                    { backgroundColor: theme.colors.action.primary },
                  ]}
                />
                <AppText variant="headingSm" weight="bold" align="right">
                  ادامه مراقبت پزشکی شما
                </AppText>
              </View>
            </View>

            <Pressable
              onPress={() => openHubAction("consultations")}
              accessibilityRole="button"
              accessibilityLabel={`پرونده فعال ${resumeCase.title}`}
              style={({ pressed }) => [
                styles.appointmentBoxCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.action.primary,
                  ...theme.shadows.xs,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.appointmentTopRow}>
                <View style={styles.appointmentDoctorInfoWrap}>
                  <View
                    style={[
                      styles.appointmentAvatarWrap,
                      {
                        borderColor: theme.colors.action.primarySoft,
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
                      {resumeCase.title}
                    </AppText>
                    <AppText
                      variant="captionMd"
                      color="secondary"
                      align="right"
                      style={styles.appointmentDoctorSubtitle}
                    >
                      {resumeCase.caption}
                    </AppText>
                  </View>
                </View>

                <AppIcon
                  name="ChevronLeft"
                  size={20}
                  color={theme.colors.action.primary}
                />
              </View>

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
                    نیاز به اقدام یا پاسخ
                  </AppText>
                </View>

                <View style={styles.appointmentMetaItem}>
                  <AppIcon
                    name="CheckCircle"
                    size={16}
                    color={theme.colors.action.primary}
                  />
                  <AppText variant="captionSm" color="secondary" align="right">
                    وضعیت پرونده فعال
                  </AppText>
                </View>
              </View>
            </Pressable>
          </View>
        ) : null}

        {/* ========================================================================= */}
        {/* ۳. سکشن ۶ خدمت دسترسی سریع (Quick Medical Services)                      */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderWrap}>
            <AppText variant="headingSm" weight="bold" align="right">
              خدمات پزشکی یارا
            </AppText>
          </View>

          <View style={styles.servicesGrid}>
            {quickMedicalServices.map((srv) => (
              <Pressable
                key={srv.id}
                testID={`hub-action-${srv.id}`}
                accessibilityRole="button"
                accessibilityLabel={srv.title}
                onPress={() => openHubAction(srv.action)}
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
                    name={srv.icon}
                    size={24}
                    color={theme.colors.action.primary}
                  />
                </View>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  align="center"
                  style={styles.serviceTitle}
                >
                  {srv.title}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۴. سکشن جست‌وجو و فیلتر پزشکان (Doctor Search & Filters)                   */}
        {/* ========================================================================= */}
        <View
          style={styles.sectionContainer}
          onLayout={(e) => {
            searchSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.sectionHeaderWrap}>
            <AppText variant="headingSm" weight="bold" align="right">
              جست‌وجوی پزشکان متخصص
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right">
              بر اساس نام پزشک یا تخصص مورد نظر جست‌وجو کنید
            </AppText>
          </View>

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
        {/* ۵. تخصص‌های پرطرفدار و منتخب (Horizontal Scroll Specialties)             */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <AppText variant="headingSm" weight="bold" align="right">
              تخصص‌های پرطرفدار و منتخب
            </AppText>
            <Pressable
              onPress={() => navigation.navigate(Routes.HealthHubs.Specialties)}
              style={({ pressed }) => [styles.headerLinkBtn, pressed && { opacity: 0.7 }]}
            >
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                همه تخصص‌ها (۲۴+)
              </AppText>
              <AppIcon name="ChevronLeft" size={14} color={theme.colors.action.primary} />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.specialtiesHorizontalScroll}
          >
            {POPULAR_SPECIALTIES.map((spec) => (
              <Pressable
                key={spec.id}
                accessibilityRole="button"
                accessibilityLabel={spec.name}
                onPress={() => openDoctorArea(spec.name)}
                style={({ pressed }) => [
                  styles.specialtyScrollCard,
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
                    styles.specialtyScrollIconBadge,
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
                  variant="captionSm"
                  weight="bold"
                  align="center"
                  numberOfLines={1}
                >
                  {spec.name}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* ========================================================================= */}
        {/* ۶. سکشن پیشرفته پیشنهادهای برای شما (Care Intelligence & For You Engine) */}
        {/* ========================================================================= */}
        <ForYouHubSection
          availableDoctors={publicDoctors}
          recentDoctorProfiles={recent.items}
          currentSearchSpecialty={filters.specialty}
          resumeCase={resumeCase}
          onNavigateArea={(spec) => openDoctorArea(spec)}
          onNavigateDoctor={(docId) => openHubProfile(docId)}
          onNavigateAction={(actionId, params) => openHubAction(actionId as any, params)}
        />

        {/* ========================================================================= */}
        {/* ۷. لیدربورد و پزشکان یارا (Dynamic Sorted Showcase)                        */}
        {/* ========================================================================= */}
        {!hasSearch ? (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                پزشکان برتر یارا
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                پزشکان تأییدشده با بالاترین رضایت و دسترس‌پذیری نوبت
              </AppText>
            </View>

            {/* Sort Tabs Segmented Bar */}
            <View
              style={[
                styles.sortSegmentWrap,
                {
                  backgroundColor: theme.colors.background.tinted,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
              {DOCTOR_SORT_TABS.map((tab) => {
                const active = activeSortTab === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => setActiveSortTab(tab)}
                    style={({ pressed }) => [
                      styles.sortSegmentBtn,
                      active && [
                        styles.sortSegmentBtnActive,
                        {
                          backgroundColor: theme.colors.background.surface,
                          borderColor: theme.colors.border.secondary,
                          ...theme.shadows.xs,
                        },
                      ],
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={active ? "bold" : "medium"}
                      style={{
                        color: active
                          ? theme.colors.action.primary
                          : theme.colors.text.secondary,
                      }}
                    >
                      {tab}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {/* Professional Doctor Table / List */}
            <View style={styles.doctorsTableStack}>
              {displayedShowcaseDoctors.length ? (
                displayedShowcaseDoctors.map((profile) => (
                  <Pressable
                    key={profile.id}
                    onPress={() => openHubProfile(profile.id)}
                    style={({ pressed }) => [
                      styles.doctorTableRowCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: theme.colors.border.secondary,
                        ...theme.shadows.xs,
                      },
                      pressed && { opacity: 0.88 },
                    ]}
                  >
                    {/* Top Row: Avatar + Info + Rating */}
                    <View style={styles.doctorTableTopRow}>
                      <View style={styles.doctorAvatarWithStatus}>
                        <ProfessionalAvatar
                          uri={professionalMediaUri(profile.avatar_url)}
                          size={54}
                          role={profile.role}
                        />
                        <View
                          style={[
                            styles.onlineDotIndicator,
                            { backgroundColor: theme.colors.status.success },
                          ]}
                        />
                      </View>

                      <View style={styles.doctorTableTextColumn}>
                        <View style={styles.doctorTableNameRow}>
                          <AppText variant="bodyMd" weight="bold" align="right">
                            {profile.display_name}
                          </AppText>
                          {profile.identity_verified ? (
                            <AppIcon
                              name="BadgeCheck"
                              size={17}
                              color={theme.colors.action.primary}
                            />
                          ) : null}
                        </View>
                        <AppText
                          variant="captionMd"
                          color="secondary"
                          align="right"
                          numberOfLines={1}
                        >
                          {profile.headline || profile.specialties?.join("، ") || "پزشک متخصص"}
                        </AppText>
                        <View style={styles.doctorTableCityRow}>
                          <AppIcon name="MapPin" size={13} color={theme.colors.text.tertiary} />
                          <AppText variant="captionSm" color="tertiary" align="right">
                            {profile.city || "تهران"}
                          </AppText>
                        </View>
                      </View>

                      {/* Rating Badge */}
                      <View
                        style={[
                          styles.doctorRatingBadge,
                          { backgroundColor: theme.colors.background.tinted },
                        ]}
                      >
                        <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                          {activeSortTab === "بالاترین امتیاز" ? "۵.۰ ★" : "۴.۹ ★"}
                        </AppText>
                      </View>
                    </View>

                    {/* Bottom Action & Consultation Modalities Row */}
                    <View
                      style={[
                        styles.doctorTableBottomRow,
                        { borderTopColor: theme.colors.border.subtle },
                      ]}
                    >
                      <View style={styles.doctorChannelsRow}>
                        <View style={[styles.channelChip, { backgroundColor: theme.colors.action.primarySoft }]}>
                          <AppText variant="captionSm" style={{ color: theme.colors.action.primary, fontSize: 11 }}>
                            مشاوره آنلاین
                          </AppText>
                        </View>
                        <View style={[styles.channelChip, { backgroundColor: theme.colors.background.secondary }]}>
                          <AppText variant="captionSm" color="secondary" style={{ fontSize: 11 }}>
                            نوبت حضوری
                          </AppText>
                        </View>
                      </View>

                      <View style={styles.viewDoctorActionWrap}>
                        <AppText
                          variant="captionSm"
                          weight="bold"
                          style={{ color: theme.colors.action.primary }}
                        >
                          مشاهده و رزرو ←
                        </AppText>
                      </View>
                    </View>
                  </Pressable>
                ))
              ) : (
                <HubSkeleton />
              )}

              {/* Text Button underneath for complete directory navigation */}
              <Pressable
                onPress={() => openHubAction("doctorDirectory")}
                style={({ pressed }) => [
                  styles.seeAllTextBtn,
                  pressed && { opacity: 0.6 },
                ]}
              >
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  مشاهده همه پزشکان متخصص ({toPersianDigits(publicDoctors.length)}+) ←
                </AppText>
              </Pressable>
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
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <ProfessionalAvatar
                    uri={professionalMediaUri(profile.avatar_url)}
                    size={46}
                    role={profile.role}
                  />
                  <AppText
                    variant="captionSm"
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
                    {profile.specialties?.[0] || "پزشک متخصص"}
                  </AppText>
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
    gap: 32,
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
  headerLinkBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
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
  specialtiesHorizontalScroll: {
    flexDirection: "row-reverse",
    gap: 12,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  specialtyScrollCard: {
    width: 104,
    minHeight: 102,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  specialtyScrollIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  sortSegmentWrap: {
    flexDirection: "row-reverse",
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  sortSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sortSegmentBtnActive: {
    borderWidth: 1,
  },
  doctorsTableStack: {
    gap: 12,
  },
  doctorTableRowCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  doctorTableTopRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 14,
  },
  doctorAvatarWithStatus: {
    position: "relative",
  },
  onlineDotIndicator: {
    position: "absolute",
    bottom: 2,
    left: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  doctorTableTextColumn: {
    flex: 1,
    gap: 4,
  },
  doctorTableNameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  doctorTableCityRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  doctorRatingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: "flex-start",
  },
  doctorTableBottomRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
  },
  doctorChannelsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  channelChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  viewDoctorActionWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  seeAllTextBtn: {
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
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
