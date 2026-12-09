import React, { useState, useRef, useMemo, useCallback } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  Animated,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { SearchField } from "@/src/components/ui/SearchField";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import { DOCTOR_ACTIONS, DOCTOR_SECTIONS } from "../catalog";
import {
  useDebouncedText,
  useHubIdentity,
  useDoctorSearch,
  useRecentDoctorProfiles,
} from "../hooks";
import { openHubAction, openHubProfile } from "../navigation";
import { HubFilters, type AppliedHubFilters } from "../components/HubFilters";
import {
  CampaignCard,
  HubEmpty,
  HubFailure,
  HubSectionView,
  HubSkeleton,
  ProfessionalPreviewCard,
  useHubStyles,
} from "../components/HubUI";
import { PersonalizedSection } from "../components/FutureSections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ForYouHubSection } from "@/src/features/for-you/components/ForYouHubSection";
import { loadServiceHubCases } from "@/src/features/service-hub/utils/loadServiceHubCases";
import { selectResumeCase } from "@/src/features/service-hub/utils/serviceHubPresentation";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";

type CareStateKind = "action_required" | "doctor_pending" | "in_progress";

function resolveCareKind(status: any): CareStateKind {
  const statusStr =
    typeof status === "object" && status !== null
      ? status.stateKind || status.status || ""
      : String(status || "");

  if (
    statusStr === "action_required" ||
    statusStr === "awaiting_patient" ||
    statusStr === "awaiting_payment" ||
    statusStr === "draft"
  ) {
    return "action_required";
  }
  if (
    statusStr === "in_progress" ||
    statusStr === "in_consultation" ||
    statusStr === "accepted"
  ) {
    return "in_progress";
  }
  return "doctor_pending";
}

function resolveCareBadge(kind: CareStateKind): string {
  switch (kind) {
    case "action_required":
      return "پاسخ یا اقدام شما لازم است";
    case "in_progress":
      return "مشاوره فعال";
    case "doctor_pending":
    default:
      return "در انتظار پاسخ پزشک";
  }
}

function resolveCareAction(kind: CareStateKind): string {
  switch (kind) {
    case "action_required":
      return "پاسخ به پزشک / ادامه";
    case "in_progress":
      return "ورود به گفت‌وگو";
    case "doctor_pending":
    default:
      return "پیگیری وضعیت درخواست";
  }
}

function resolveCareIcon(
  kind: CareStateKind,
): "AlertCircle" | "Clock" | "MessagesSquare" {
  switch (kind) {
    case "action_required":
      return "AlertCircle";
    case "in_progress":
      return "MessagesSquare";
    case "doctor_pending":
    default:
      return "Clock";
  }
}

function resolveCareColors(kind: CareStateKind, theme: any) {
  switch (kind) {
    case "action_required":
      return {
        bg: theme?.colors?.status?.warningSoft || "#FEF3C7",
        text: theme?.colors?.status?.warning || "#D97706",
        border: theme?.colors?.status?.warning || "#F59E0B",
        cardBg: theme?.colors?.status?.warningSoft || "#FFFBEB",
      };
    case "in_progress":
      return {
        bg: theme?.colors?.status?.successSoft || "#D1FAE5",
        text: theme?.colors?.status?.success || "#059669",
        border: theme?.colors?.status?.success || "#10B981",
        cardBg: theme?.colors?.status?.successSoft || "#ECFDF5",
      };
    case "doctor_pending":
    default:
      return {
        bg: theme?.colors?.status?.infoSoft || "#DBEAFE",
        text: theme?.colors?.status?.info || "#2563EB",
        border: theme?.colors?.status?.info || "#3B82F6",
        cardBg: theme?.colors?.status?.infoSoft || "#EFF6FF",
      };
  }
}

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Doctor
>;

const fallbackQueryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

export function DoctorHubScreen(props: Props) {
  const { userId } = useHubIdentity();
  let hasClient = true;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useQueryClient();
  } catch {
    hasClient = false;
  }

  if (!hasClient) {
    return (
      <QueryClientProvider client={fallbackQueryClient}>
        <DoctorHubBody key={userId ?? "guest"} {...props} />
      </QueryClientProvider>
    );
  }

  return <DoctorHubBody key={userId ?? "guest"} {...props} />;
}

const DOCTOR_RANK_TABS = [
  "پاسخ‌دهی سریع",
  "بیشترین رضایت",
  "پرمراجعه‌ترین",
  "پزشکان کشیک",
];

function DoctorHubBody({ navigation }: Props) {
  const s = useHubStyles();
  const theme = useAppTheme();
  const { isPatient, userId } = useHubIdentity();

  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({});
  const [sheet, setSheet] = useState(false);

  // Doctors Table Rank Tab with Slide Transition
  const [selectedRankTab, setSelectedRankTab] = useState(DOCTOR_RANK_TABS[0]);
  const tableSlideAnim = useRef(new Animated.Value(0)).current;

  const handleSelectRankTab = useCallback(
    (newTab: string) => {
      if (newTab === selectedRankTab) return;
      Animated.sequence([
        Animated.timing(tableSlideAnim, {
          toValue: -20,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(tableSlideAnim, {
          toValue: 20,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.timing(tableSlideAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
      setSelectedRankTab(newTab);
    },
    [selectedRankTab, tableSlideAnim],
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

  // Active cases query for Care Continuation Banner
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

  const doctors = [
    ...new Map(
      (results.data?.pages.flatMap((page) => page.items) ?? []).map((p) => [
        p.id,
        p,
      ]),
    ).values(),
  ];

  const publicDoctors = trusted.isError
    ? []
    : (trusted.data?.pages?.flatMap((p) => p?.items ?? []) ?? []);

  const careStateKind = resumeCase ? resolveCareKind(resumeCase) : null;
  const careBadge = careStateKind
    ? resolveCareBadge(careStateKind)
    : "در حال پیگیری";
  const careActionLabel = careStateKind
    ? resolveCareAction(careStateKind)
    : "ادامه مشاوره";
  const careIcon = careStateKind ? resolveCareIcon(careStateKind) : "Clock";
  const careBadgeColors = careStateKind
    ? resolveCareColors(careStateKind, theme)
    : {
        bg: theme.colors.action.primarySoft,
        text: theme.colors.action.primary,
        border: theme.colors.action.primary,
        cardBg: theme.colors.background.surface,
      };

  // 3 Primary Medical Services Colors and Gradients
  const serviceConfigs = [
    {
      id: "medicalConsultation",
      title: "مشاوره پزشکی",
      description: "متنی، صوتی و تصویری؛ آغاز غربالگری و گفت‌وگو با پزشک.",
      icon: "Stethoscope" as IconName,
      accentColor: "#0D9488",
      bgGradient: ["#FFFFFF", "#F0FDF4"],
      action: "doctorConsultation" as const,
    },
    {
      id: "appointment",
      title: "رزرو نوبت",
      description: "انتخاب تخصص و پزشک، سپس مشاهده و رزرو نوبت.",
      icon: "CalendarClock" as IconName,
      accentColor: "#2563EB",
      bgGradient: ["#FFFFFF", "#EFF6FF"],
      action: "doctorBooking" as const,
    },
    {
      id: "homeVisit",
      title: "ویزیت در منزل",
      description: "تطبیق با پزشکان فعال و تعیین زمان خدمت.",
      icon: "HousePlus" as IconName,
      accentColor: "#E11D48",
      bgGradient: ["#FFFFFF", "#FFFBEB"],
      action: "doctorMatching" as const,
    },
  ];

  const content: Record<string, React.ReactNode> = {
    // 1 & 2: Dedicated Search Section (Hero Box, Care Continuation, and Doctor Search/Filters)
    search: (
      <View style={s.stack}>
        {/* Requirement 1: Unified Smart Care Services Hero Container */}
        <View style={localStyles.heroGlossyContainer}>
          <View style={localStyles.heroShineOverlay} />

          <View style={localStyles.heroHeaderRow}>
            <View style={localStyles.heroBadgePill}>
              <AppIcon name="Sparkles" size={13} color="#FFFFFF" />
              <AppText variant="captionSm" weight="bold" style={{ color: "#FFFFFF" }}>
                درگاه هوشمند خدمات سلامت یارا
              </AppText>
            </View>
          </View>

          <AppText
            variant="headingMd"
            weight="bold"
            align="right"
            style={localStyles.heroTitle}
          >
            نیاز سلامتی‌تان را مطرح کنید؛ یارا بهترین مسیر دریافت خدمت را پیدا می‌کند
          </AppText>

          <AppText variant="captionMd" style={localStyles.heroSubtitle} align="right">
            مشاوره آنلاین و حضوری با پزشک و داروساز، بررسی و تفسیر آزمایش، تزریقات و خدمات پرستاری
          </AppText>

          {/* Full-width Stacked Buttons */}
          <View style={localStyles.heroButtonsStack}>
            <Pressable
              onPress={() => openHubAction("doctorConsultation")}
              style={({ pressed }) => [
                localStyles.heroPrimaryBtn,
                pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="شروع مشاوره آنلاین با پزشک"
              testID="start-smart-care-journey-btn"
            >
              <AppIcon name="Stethoscope" size={20} color="#0F766E" />
              <AppText
                variant="bodyMd"
                weight="bold"
                style={{ color: "#0F766E" }}
              >
                شروع مشاوره و ویزارد هوشمند خدمت
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => openHubAction("doctorMatching")}
              style={({ pressed }) => [
                localStyles.heroSecondaryBtn,
                pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="تطبیق فوری و جست‌وجوی پزشک"
              testID="instant-doctor-matching-btn"
            >
              <AppIcon name="Clock" size={18} color="#FFFFFF" />
              <AppText
                variant="bodyMd"
                weight="bold"
                style={{ color: "#FFFFFF" }}
              >
                پزشکان آنلاین و نوبت فوری
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Requirement 2: Care Continuation right below Hero without H1 header */}
        {resumeCase && (
          <Pressable
            onPress={() =>
              (navigation as any).navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.CaseDetail,
                params: {
                  caseId: resumeCase.case_id,
                },
              })
            }
            style={({ pressed }) => [
              localStyles.continuationCard,
              {
                backgroundColor: careBadgeColors.cardBg,
                borderColor: careBadgeColors.border,
                borderWidth: 1.5,
                ...theme.shadows.xs,
              },
              pressed && { opacity: 0.9 },
            ]}
          >
            <View style={localStyles.careHeaderRow}>
              <View style={localStyles.careDoctorInfo}>
                <AppIcon
                  name="Stethoscope"
                  size={18}
                  color={careBadgeColors.text}
                />
                <AppText variant="labelMd" weight="bold" color="primary">
                  {resumeCase.assigned_provider_name
                    ? `پزشک معالج: ${resumeCase.assigned_provider_name}`
                    : "مشاوره تخصصی آنلاین"}
                </AppText>
              </View>

              <View
                style={[
                  localStyles.careBadgePill,
                  { backgroundColor: careBadgeColors.bg },
                ]}
              >
                <AppIcon
                  name={careIcon}
                  size={13}
                  color={careBadgeColors.text}
                />
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{ color: careBadgeColors.text }}
                >
                  {careBadge}
                </AppText>
              </View>
            </View>

            <AppText variant="captionMd" color="secondary" align="right">
              {resumeCase.last_message_preview ||
                "پرونده مشاوره فعال و در جریان بررسی توسط پزشک."}
            </AppText>

            <View style={localStyles.careBottomRow}>
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: careBadgeColors.text }}
              >
                {`${careActionLabel} ←`}
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                {`شماره پرونده: ${
                  resumeCase.case_number ||
                  (typeof resumeCase.case_id === "string"
                    ? resumeCase.case_id.slice(0, 8)
                    : typeof (resumeCase as any).id === "string"
                      ? (resumeCase as any).id.slice(0, 8)
                      : "—")
                }`}
              </AppText>
            </View>
          </Pressable>
        )}

        {/* Dedicated Search & Filter Bar (Requirement 2: Separated from Leaderboard) */}
        <View style={localStyles.searchSectionBox}>
          <SearchField
            appearance="hub"
            inputSize="sm"
            testID="hub-search"
            accessibilityLabel="جست‌وجوی پزشک یا تخصص"
            value={search}
            onChangeText={setSearch}
            placeholder="نام پزشک، تخصص، یا شهر فعالیت..."
            maxLength={100}
            returnKeyType="search"
          />

          <HubFilters
            key={JSON.stringify(filters)}
            kind="doctor"
            value={filters}
            onChange={setFilters}
            open={sheet}
            onOpen={() => setSheet(true)}
            onClose={() => setSheet(false)}
          />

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
            <Button
              title="مشاهدهٔ همهٔ پزشکان"
              variant="ghost"
              size="sm"
              style={s.elevatedControl}
              onPress={() => openHubAction("doctorDirectory")}
            />
          )}
        </View>
      </View>
    ),

    // Requirement 1: Quick Actions - No icon background, compact padding, larger icon
    quickActions: (
      <View style={localStyles.compactQuickGrid}>
        {DOCTOR_ACTIONS.map((item) => {
          const isSecondOpinion = item.id === "secondOpinion";
          return (
            <Pressable
              key={item.id}
              testID={`hub-action-${item.id}`}
              disabled={isSecondOpinion}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => {
                if (!isSecondOpinion && item.action) {
                  openHubAction(item.action, () => setSheet(true));
                }
              }}
              style={({ pressed }) => [
                localStyles.compactQuickCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
                isSecondOpinion && { opacity: 0.6 },
                pressed && !isSecondOpinion && { opacity: 0.8 },
              ]}
            >
              {/* Direct Transparent Icon without Background Box */}
              <View style={localStyles.quickIconDirect}>
                <AppIcon
                  name={item.icon}
                  size={32}
                  color={
                    isSecondOpinion
                      ? theme.colors.text.tertiary
                      : theme.colors.action.primary
                  }
                />
              </View>
              <AppText
                variant="captionMd"
                weight="bold"
                align="center"
                numberOfLines={2}
                style={localStyles.quickTitleText}
              >
                {item.title}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    ),

    // For-You Section - Paging Carousel with Indicators
    personalized: (
      <View style={s.stack}>
        <ForYouHubSection
          availableDoctors={publicDoctors}
          recentDoctorProfiles={recent.items}
          currentSearchSpecialty={filters.specialty}
          resumeCase={resumeCase ?? undefined}
          onSelectDoctor={(docId) => openHubProfile(docId)}
          onOpenAction={(actionKey) => openHubAction(actionKey)}
        />
        <PersonalizedSection />
      </View>
    ),

    // Health Campaigns
    sponsored: <CampaignCard kind="doctor" />,

    // Three Main Medical Services - No border, R-to-L gradient, no icon bg, larger bold title, 3 distinct colors
    services: (
      <View style={localStyles.servicesStack}>
        {serviceConfigs.map((service) => (
          <Pressable
            accessibilityRole="button"
            key={service.id}
            testID={`medical-service-${service.id}`}
            accessibilityLabel={`${service.title}، ${service.description}`}
            onPress={() => {
              if (service.action) {
                openHubAction(service.action);
              }
            }}
            style={({ pressed }) => [
              localStyles.medicalServiceCard,
              {
                backgroundColor: service.bgGradient[1],
              },
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
          >
            {/* Direct Transparent Icon */}
            <View style={localStyles.serviceDirectIcon}>
              <AppIcon
                name={service.icon}
                size={30}
                color={service.accentColor}
              />
            </View>

            {/* Content Text Column */}
            <View style={{ flex: 1, gap: 3 }}>
              <AppText
                variant="bodyLg"
                weight="bold"
                align="right"
                style={{ color: theme.colors.text.primary }}
              >
                {service.title}
              </AppText>
              <AppText
                variant="captionMd"
                color="secondary"
                align="right"
                numberOfLines={2}
              >
                {service.description}
              </AppText>
            </View>

            {/* Chevron Action */}
            <AppIcon
              name="ChevronLeft"
              size={20}
              color={service.accentColor}
            />
          </Pressable>
        ))}
      </View>
    ),

    // Requirements 2 & 4: Doctors Showcase / Leaderboard without "جدول پزشکان" label and separated from search
    leaderboard: (
      <View
        style={[
          localStyles.doctorsTableContainer,
          {
            backgroundColor:
              theme.colors.background.secondary ||
              theme.colors.background.tinted,
            borderColor: theme.colors.border.secondary,
          },
        ]}
      >
        {/* Tab Pills with Centered Text */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={localStyles.rankTabsRail}
        >
          {DOCTOR_RANK_TABS.map((tabLabel) => {
            const isSelected = selectedRankTab === tabLabel;
            return (
              <Pressable
                key={tabLabel}
                onPress={() => handleSelectRankTab(tabLabel)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                style={[
                  localStyles.rankTabPill,
                  isSelected
                    ? [
                        localStyles.rankTabPillActive,
                        { backgroundColor: theme.colors.action.primary },
                      ]
                    : [
                        localStyles.rankTabPillInactive,
                        {
                          backgroundColor: theme.colors.background.surface,
                          borderColor: theme.colors.border.secondary,
                        },
                      ],
                ]}
              >
                <AppText
                  variant="captionMd"
                  weight={isSelected ? "bold" : "medium"}
                  style={{
                    color: isSelected ? "#FFFFFF" : theme.colors.text.secondary,
                    textAlign: "center",
                  }}
                >
                  {tabLabel}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Animated Showcase Content */}
        <Animated.View
          style={[
            s.stack,
            { transform: [{ translateX: tableSlideAnim }] },
          ]}
        >
          <View style={s.stack}>
            {publicDoctors.slice(0, 4).map((profile) => (
              <ProfessionalPreviewCard
                key={profile.id}
                profile={profile}
                onPress={() => openHubProfile(profile.id)}
              />
            ))}
            <Button
              title="مشاهدهٔ همهٔ پزشکان"
              variant="outline"
              size="sm"
              onPress={() => openHubAction("doctorDirectory")}
            />
          </View>
        </Animated.View>
      </View>
    ),

    // Removed Sections (Clean Empty Render)
    featured: null,
    specialties: null,
    trusted: null,

    // Session History
    recent: recent.isLoading ? (
      <HubSkeleton count={1} />
    ) : recent.items.length ? (
      <View style={s.stack}>
        {recent.items.map((profile) => (
          <ProfessionalPreviewCard
            key={profile.id}
            profile={profile}
            onPress={() => openHubProfile(profile.id)}
          />
        ))}
        {recent.isError ? <HubFailure retry={recent.retry} /> : null}
        <Button
          title="پاک کردن بازدیدهای این نشست"
          variant="ghost"
          onPress={recent.clear}
        />
      </View>
    ) : null,

    continue: null,
    appointments: null,

    // Health Campaigns
    campaigns: (
      <HubEmpty
        icon="HeartHandshake"
        title="کمپین‌های سلامت"
        message="طرح‌های غربالگری عمومی و پایش سلامت فصلی در این بخش قرار می‌گیرند."
      />
    ),

    reviews: null,

    // Requirement 3: User Action Section matched 1:1 with ProfileEntryRow & ProfileGroup
    consultations: (
      <View style={s.stack}>
        <ProfileGroup>
          <ProfileEntryRow
            compact
            icon="MessagesSquare"
            title="پرونده‌ها و مشاوره‌های من"
            onPress={() => openHubAction("consultations")}
          />
          <ProfileEntryRow
            compact
            icon="CalendarDays"
            title="نوبت‌های رزرو شده من"
            onPress={() => openHubAction("doctorBooking")}
          />
          <ProfileEntryRow
            compact
            icon="FileCheck2"
            title="نسخه‌ها و پرونده دارویی من"
            onPress={() =>
              navigationRef.navigate(Routes.Tabs.Treatment, {
                screen: Routes.Treatment.Home,
              })
            }
          />
          <ProfileEntryRow
            compact
            icon="Bookmark"
            title="پزشکان ذخیره‌شده و تیم مراقبت من"
            onPress={() => openHubAction("doctorDirectory")}
          />
          <ProfileEntryRow
            compact
            icon="FlaskConical"
            title="مدارک پزشکی و نتایج آزمایش"
            onPress={() => openHubAction("doctorLab")}
          />
        </ProfileGroup>
      </View>
    ),
  };

  return (
    <Screen contentPadding={0}>
      <Header
        title="خدمات پزشک"
        titleVariant="headingSm"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <FlatList
        data={DOCTOR_SECTIONS}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const sectionContent = content[item.id];
          if (!sectionContent) {
            return <View testID={`hub-section-${item.id}`} />;
          }
          return (
            <HubSectionView section={item}>{sectionContent}</HubSectionView>
          );
        }}
        contentContainerStyle={s.content}
        initialNumToRender={DOCTOR_SECTIONS.length}
        maxToRenderPerBatch={4}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        testID="doctor-hub"
      />
    </Screen>
  );
}

const localStyles = StyleSheet.create({
  // Hero Box
  heroGlossyContainer: {
    width: "100%",
    backgroundColor: "#0F766E",
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 18,
    gap: 18,
    overflow: "hidden",
    position: "relative",
    shadowColor: "#0F766E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  heroShineOverlay: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    lineHeight: 28,
    textAlign: "right",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  heroBadgePill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  heroSubtitle: {
    color: "rgba(255, 255, 255, 0.9)",
    lineHeight: 22,
    fontSize: 13,
  },
  heroButtonsStack: {
    width: "100%",
    gap: 10,
    marginTop: 4,
  },
  heroPrimaryBtn: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  heroSecondaryBtn: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.4)",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },

  // Care Continuation Card
  continuationCard: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  careHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  careDoctorInfo: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  careBadgePill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  careBottomRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.15)",
    paddingTop: 8,
    marginTop: 2,
  },

  // Search Section Box
  searchSectionBox: {
    width: "100%",
    gap: 10,
    marginTop: 6,
  },

  // Quick Actions without Icon Background
  compactQuickGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  compactQuickCard: {
    width: "48.5%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 96,
  },
  quickIconDirect: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  quickTitleText: {
    fontSize: 13,
    lineHeight: 18,
  },

  // Three Medical Service Cards
  servicesStack: {
    width: "100%",
    gap: 10,
  },
  medicalServiceCard: {
    width: "100%",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  serviceDirectIcon: {
    width: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  // Doctors Table Section
  doctorsTableContainer: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  rankTabsRail: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  rankTabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rankTabPillActive: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  rankTabPillInactive: {
    borderWidth: 1,
  },
});
