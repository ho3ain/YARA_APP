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
import { Button } from "@/src/components/ui/Button";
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
} from "../components/HubUI";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { loadServiceHubCases } from "@/src/features/service-hub/utils/loadServiceHubCases";
import { selectResumeCase } from "@/src/features/service-hub/utils/serviceHubPresentation";

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Doctor
>;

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

  const scrollRef = useRef<ScrollView>(null);
  const searchSectionY = useRef<number>(0);

  // Active cases query for Section 2 (Conditional Care Continuation / Upcoming Appointments)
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
        {/* ۲. سکشن نوبت‌های پیش‌رو و ادامه مراقبت (Upcoming Appointments Style)     */}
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
                  نوبت‌های پیش‌رو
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
        {/* ۳. سکشن دسترسی‌های سریع (Fast Access Grid)                                */}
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
        {/* ۴. سکشن جست‌وجو و پیدا کردن پزشک (Find your Doctor)                        */}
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

          {/* Results Area */}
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
          ) : (
            /* Default Doctor Directory Showcase */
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
        {/* ۵. مرور براساس تخصص‌ها                                                   */}
        {/* ========================================================================= */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <AppText variant="headingSm" weight="bold" align="right">
              مرور براساس تخصص
            </AppText>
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

          <View style={styles.specialtiesWrap}>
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
            <View style={styles.doctorsListStack}>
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
    gap: 6,
    marginBottom: 2,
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
  doctorsListStack: {
    gap: 12,
  },
  specialtiesWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
});
