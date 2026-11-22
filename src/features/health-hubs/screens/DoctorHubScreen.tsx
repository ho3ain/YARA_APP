import React, { useState, useRef, useMemo } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  TextInput,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { SearchField } from "@/src/components/ui/SearchField";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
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
  useHubStyles,
} from "../components/HubUI";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { loadServiceHubCases } from "@/src/features/service-hub/utils/loadServiceHubCases";
import { selectResumeCase } from "@/src/features/service-hub/utils/serviceHubPresentation";
import { MASTER_MEDICAL_SPECIALTIES } from "../data/iranLocationsAndSpecialties";

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Doctor
>;

export function DoctorHubScreen(props: Props) {
  const { userId } = useHubIdentity();
  return <DoctorHubBody key={userId} {...props} />;
}

function DoctorHubBody({ navigation }: Props) {
  const s = useHubStyles();
  const theme = useAppTheme();
  const { isPatient, userId } = useHubIdentity();

  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({});
  const [sheet, setSheet] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const searchSectionY = useRef<number>(0);

  // Active cases query for Section 2 (Conditional Resume)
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

  const hasSearch = Boolean(q || filters.city || filters.specialty || filters.modality || filters.gender);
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

  const areas = [...new Set(publicDoctors.flatMap((p) => p.specialties))].slice(
    0,
    8,
  );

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
      description: "انتخاب پزشک و زمان مراجعه",
      icon: "CalendarClock" as const,
      action: "doctorBooking" as const,
    },
    {
      id: "lab",
      title: "بررسی آزمایش",
      description: "دریافت نظر پزشک درباره نتایج آزمایش",
      icon: "FlaskConical" as const,
      action: "doctorLab" as const,
    },
    {
      id: "prescriptionReview",
      title: "بررسی نسخه",
      description: "بررسی نسخه توسط ارائه‌دهنده مجاز",
      icon: "FileCheck2" as const,
      action: "doctorLab" as const,
    },
    {
      id: "nearDoctor",
      title: "پزشکان نزدیک من",
      description: "پیدا کردن پزشک بر اساس موقعیت",
      icon: "MapPin" as const,
      action: "doctorCity" as const,
    },
    {
      id: "medicalConsultation",
      title: "مشاوره با پزشک",
      description: "شروع درخواست مشاوره پزشکی",
      icon: "MessagesSquare" as const,
      action: "doctorConsultation" as const,
    },
    {
      id: "secondOpinion",
      title: "نظر تخصصی دوم",
      description: "دریافت نظر پزشک دیگر",
      icon: "ScanHeart" as const,
      action: "doctorMatching" as const,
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
        contentContainerStyle={localStyles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ========================================================================= */}
        {/* ۱. سکشن شروع دریافت خدمات پزشکی (Main Hero Entry)                        */}
        {/* ========================================================================= */}
        <View style={localStyles.sectionWrapper}>
          <View
            style={[
              localStyles.heroCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <View style={localStyles.heroHeader}>
              <View
                style={[
                  localStyles.heroIconBadge,
                  { backgroundColor: theme.colors.action.primarySoft },
                ]}
              >
                <AppIcon
                  name="Stethoscope"
                  size={26}
                  color={theme.colors.action.primary}
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <AppText variant="headingSm" weight="bold" align="right">
                  برای دریافت خدمات پزشکی از اینجا شروع کنید
                </AppText>
                <AppText
                  variant="captionMd"
                  color="secondary"
                  align="right"
                  style={{ lineHeight: 20 }}
                >
                  می‌توانید مسیر مناسب را پیدا کنید، پزشک موردنظرتان را جست‌وجو
                  کنید یا برای دریافت مشاوره اقدام کنید.
                </AppText>
              </View>
            </View>

            <View style={localStyles.heroActionsRow}>
              {/* Primary Action */}
              <Button
                title="شروع راهنمایی و انتخاب پزشک"
                variant="primary"
                leftIcon="MessagesSquare"
                style={{ flex: 1.3 }}
                onPress={() => openHubAction("doctorConsultation")}
              />

              {/* Secondary Action */}
              <Button
                title="جست‌وجوی پزشک"
                variant="outline"
                leftIcon="Search"
                style={{ flex: 0.9 }}
                onPress={scrollToSearch}
              />
            </View>
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۲. سکشن ادامه مراقبت و پیگیری‌های شما (Care Continuation - Conditional)  */}
        {/* ========================================================================= */}
        {resumeCase ? (
          <View style={localStyles.sectionWrapper}>
            <View style={localStyles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right">
                ادامه مراقبت شما
              </AppText>
              <Pressable
                onPress={() => openHubAction("consultations")}
                accessibilityRole="button"
                accessibilityLabel="مشاهده همه مشاوره‌ها"
              >
                <AppText
                  variant="labelSm"
                  weight="medium"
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
                localStyles.resumeCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.action.primary,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={localStyles.resumeTopRow}>
                <View
                  style={[
                    localStyles.resumeStatusBadge,
                    { backgroundColor: theme.colors.action.primarySoft },
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={{ color: theme.colors.action.primary }}
                  >
                    {resumeCase.title}
                  </AppText>
                </View>
                <AppText variant="captionMd" color="secondary">
                  پرونده در جریان
                </AppText>
              </View>

              <AppText variant="bodySm" color="secondary" align="right">
                {resumeCase.caption}
              </AppText>

              <View style={localStyles.resumeCtaRow}>
                <AppText
                  variant="labelSm"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  {resumeCase.cta}
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={16}
                  color={theme.colors.action.primary}
                />
              </View>
            </Pressable>
          </View>
        ) : null}

        {/* ========================================================================= */}
        {/* ۳. سکشن دسترسی سریع به خدمات پزشکی (What service do you need?)            */}
        {/* ========================================================================= */}
        <View style={localStyles.sectionWrapper}>
          <View style={{ gap: 2, marginBottom: 8 }}>
            <AppText variant="headingSm" weight="bold" align="right">
              چه خدمتی نیاز دارید؟
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right">
              برای دسترسی سریع، یکی از خدمات زیر را انتخاب کنید.
            </AppText>
          </View>

          <View style={localStyles.servicesGrid}>
            {quickMedicalServices.map((service) => (
              <Pressable
                key={service.id}
                testID={`medical-service-${service.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${service.title}، ${service.description}`}
                onPress={() => {
                  if (service.action === "doctorCity") {
                    setSheet(true);
                  } else {
                    openHubAction(service.action);
                  }
                }}
                style={({ pressed }) => [
                  localStyles.serviceGridCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View
                  style={[
                    localStyles.serviceGridIconWrap,
                    { backgroundColor: theme.colors.action.primarySoft },
                  ]}
                >
                  <AppIcon
                    name={service.icon}
                    size={22}
                    color={theme.colors.action.primary}
                  />
                </View>

                <View style={{ flex: 1, gap: 2 }}>
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    align="right"
                    numberOfLines={1}
                  >
                    {service.title}
                  </AppText>
                  <AppText
                    variant="captionSm"
                    color="secondary"
                    align="right"
                    numberOfLines={2}
                    style={{ lineHeight: 16 }}
                  >
                    {service.description}
                  </AppText>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ========================================================================= */}
        {/* ۴. سکشن جست‌وجو و پیدا کردن پزشک (Find your Doctor)                        */}
        {/* ========================================================================= */}
        <View
          style={localStyles.sectionWrapper}
          onLayout={(e) => {
            searchSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={{ gap: 2, marginBottom: 8 }}>
            <AppText variant="headingSm" weight="bold" align="right">
              پزشک موردنظر خود را پیدا کنید
            </AppText>
          </View>

          {/* Search Field */}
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

          {/* 4 Interactive Filter Chips with Badge Counters */}
          <HubFilters
            key={JSON.stringify(filters)}
            kind="doctor"
            value={filters}
            onChange={setFilters}
            open={sheet}
            onOpen={() => setSheet(true)}
            onClose={() => setSheet(false)}
          />

          {/* Results Area */}
          {hasSearch ? (
            results.isPending ? (
              <HubSkeleton />
            ) : results.isError ? (
              <HubFailure retry={() => void results.refetch()} />
            ) : doctors.length ? (
              <View style={s.stack}>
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
          ) : (
            /* Default Doctor Directory Showcase */
            <View style={s.stack}>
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
              ) : null}
              <Button
                title="مشاهدهٔ همهٔ پزشکان تأییدشده"
                variant="outline"
                size="sm"
                onPress={() => openHubAction("doctorDirectory")}
              />
            </View>
          )}
        </View>

        {/* ========================================================================= */}
        {/* ۵. مرور براساس تخصص‌ها و دسترسی‌های تکمیلی                               */}
        {/* ========================================================================= */}
        <View style={localStyles.sectionWrapper}>
          <View style={localStyles.sectionHeaderRow}>
            <AppText variant="headingSm" weight="bold" align="right">
              مرور براساس تخصص
            </AppText>
            <Pressable
              onPress={() => navigation.navigate(Routes.HealthHubs.Specialties)}
              accessibilityRole="button"
              accessibilityLabel="مشاهده همه تخصص‌ها"
            >
              <AppText
                variant="labelSm"
                weight="medium"
                style={{ color: theme.colors.action.primary }}
              >
                همهٔ تخصص‌ها
              </AppText>
            </Pressable>
          </View>

          <View style={s.wrap}>
            {(areas.length
              ? areas
              : ["قلب و عروق", "مغز و اعصاب", "داخلی", "پوست و مو", "زنان و زایمان", "کودکان"]
            ).map((area) => (
              <Button
                key={area}
                title={area}
                leftIcon="Stethoscope"
                variant="outline"
                size="sm"
                onPress={() => openDoctorArea(area)}
              />
            ))}
          </View>
        </View>

        {/* Recent Doctor Profiles if any */}
        {recent.items.length ? (
          <View style={localStyles.sectionWrapper}>
            <View style={localStyles.sectionHeaderRow}>
              <AppText variant="headingSm" weight="bold" align="right">
                پزشکانی که اخیراً دیده‌اید
              </AppText>
              <Pressable onPress={recent.clear}>
                <AppText variant="captionSm" color="secondary">
                  پاک کردن
                </AppText>
              </Pressable>
            </View>
            <View style={s.stack}>
              {recent.items.map((profile) => (
                <ProfessionalPreviewCard
                  key={profile.id}
                  profile={profile}
                  onPress={() => openHubProfile(profile.id)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const localStyles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 20,
  },
  sectionWrapper: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  heroHeader: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 12,
  },
  heroIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  heroActionsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  resumeCard: {
    borderRadius: 16,
    borderWidth: 1.2,
    padding: 14,
    gap: 8,
  },
  resumeTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resumeStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  resumeCtaRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  servicesGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
  },
  serviceGridCard: {
    width: "48.5%",
    minHeight: 110,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    justifyContent: "space-between",
  },
  serviceGridIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
