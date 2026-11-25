import React, { useState, useRef, useMemo } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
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
import { AppIcon } from "@/src/components/ui/AppIcon";
import { SpecialtyIcon } from "@/src/components/ui/SpecialtyIcon";
import { Button } from "@/src/components/ui/Button";
import { SearchField } from "@/src/components/ui/SearchField";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
import { professionalMediaUri } from "@/src/features/professionals/api";
import { ProfessionalAvatar } from "@/src/features/professionals/components/ProfessionalAvatar";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import { DOCTOR_ACTIONS, DOCTOR_SECTIONS, MEDICAL_SERVICES } from "../catalog";
import {
  useDebouncedText,
  useHubIdentity,
  useDoctorSearch,
  useRecentDoctorProfiles,
} from "../hooks";
import { openDoctorArea, openHubAction, openHubProfile } from "../navigation";
import { HubFilters, type AppliedHubFilters } from "../components/HubFilters";
import {
  CampaignCard,
  HubEmpty,
  HubFailure,
  HubSectionView,
  HubSkeleton,
  ProfessionalPreviewCard,
  QuickActionGrid,
  ResourcePanel,
  useHubStyles,
} from "../components/HubUI";
import { RankingSection, PersonalizedSection } from "../components/FutureSections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ForYouHubSection } from "@/src/features/for-you/components/ForYouHubSection";
import { loadServiceHubCases } from "@/src/features/service-hub/utils/loadServiceHubCases";
import { selectResumeCase } from "@/src/features/service-hub/utils/serviceHubPresentation";
import { toPersianDigits } from "@/src/utils/digits";

type CareStateKind = "action_required" | "doctor_pending" | "in_progress";

function resolveCareKind(status: any): CareStateKind {
  const statusStr = typeof status === "object" && status !== null
    ? (status.stateKind || status.status || "")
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

function resolveCareIcon(kind: CareStateKind): "AlertCircle" | "Clock" | "MessagesSquare" {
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

function DoctorHubBody({ navigation }: Props) {
  const s = useHubStyles();
  const theme = useAppTheme();
  const { isPatient, userId } = useHubIdentity();

  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({});
  const [sheet, setSheet] = useState(false);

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

  const areas = [
    ...new Set(
      publicDoctors.flatMap((p) =>
        Array.isArray(p?.specialties) ? p.specialties : [],
      ),
    ),
  ].slice(0, 8);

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

  const content: Record<string, React.ReactNode> = {
    search: (
      <View style={s.stack}>
        {/* Main Hero Consultation Entry Card */}
        <View
          style={[
            localStyles.heroCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.action.primary,
            },
          ]}
        >
          <View style={localStyles.heroHeader}>
            <View
              style={[
                localStyles.heroIconBadge,
                { backgroundColor: theme.colors.action.primary },
              ]}
            >
              <AppIcon name="Stethoscope" size={24} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="headingSm" weight="bold" align="right">
                برای دریافت خدمات پزشکی از اینجا شروع کنید
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                مشاوره آنلاین متنی و صوتی با پزشکان متخصص، تحلیل برگه آزمایش و ثبت درخواست خدمت.
              </AppText>
            </View>
          </View>

          <View style={localStyles.heroBadgesRow}>
            <View
              style={[
                localStyles.heroFeaturePill,
                { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppIcon
                name="ShieldCheck"
                size={12}
                color={theme.colors.action.primary}
              />
              <AppText
                variant="captionSm"
                weight="medium"
                style={{ color: theme.colors.action.primary }}
              >
                پزشکان نظام پزشکی
              </AppText>
            </View>
            <View
              style={[
                localStyles.heroFeaturePill,
                { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppIcon
                name="Clock"
                size={12}
                color={theme.colors.action.primary}
              />
              <AppText
                variant="captionSm"
                weight="medium"
                style={{ color: theme.colors.action.primary }}
              >
                پاسخ‌گویی آنی
              </AppText>
            </View>
            <View
              style={[
                localStyles.heroFeaturePill,
                { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppIcon
                name="FileCheck2"
                size={12}
                color={theme.colors.action.primary}
              />
              <AppText
                variant="captionSm"
                weight="medium"
                style={{ color: theme.colors.action.primary }}
              >
                نسخه الکترونیک
              </AppText>
            </View>
          </View>

          <View style={localStyles.heroActionsRow}>
            <Button
              title="شروع مشاوره با پزشک"
              variant="primary"
              leftIcon="MessagesSquare"
              style={{ flex: 1 }}
              onPress={() => openHubAction("doctorConsultation")}
            />
            <Button
              title="تطبیق فوری پزشکان"
              variant="outline"
              leftIcon="Users"
              onPress={() => openHubAction("doctorMatching")}
            />
          </View>
        </View>

        {/* Interactive Search & Divar-Style Filters */}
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
    ),

    quickActions: (
      <QuickActionGrid
        items={DOCTOR_ACTIONS}
        onAction={(action) => openHubAction(action, () => setSheet(true))}
      />
    ),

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

    sponsored: <CampaignCard kind="doctor" />,

    services: (
      <View style={s.stack}>
        {MEDICAL_SERVICES.map((service) => (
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
              localStyles.serviceCardRow,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.neutral,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <View
              style={[
                localStyles.serviceIconWrap,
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
              <AppText variant="bodySm" weight="bold" align="right">
                {service.title}
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                {service.description}
              </AppText>
            </View>
            <AppIcon
              name="ChevronLeft"
              size={18}
              color={theme.colors.action.primary}
            />
          </Pressable>
        ))}
      </View>
    ),

    leaderboard: <RankingSection kind="doctor" onProfile={openHubProfile} />,

    featured: (
      <HubEmpty
        icon="UserRoundCheck"
        title="پزشکان منتخب یارا"
        message="مشاهده پزشکان با بالاترین رضایت مراجعین و پاسخ‌دهی سریع."
        label="مشاهدهٔ فهرست پزشکان"
        onPress={() => openHubAction("doctorDirectory")}
      />
    ),

    specialties: trusted.isPending ? (
      <HubSkeleton count={1} />
    ) : trusted.isError ? (
      <HubFailure retry={() => void trusted.refetch()} />
    ) : (
      <View style={s.stack}>
        <AppText variant="captionMd" color="secondary" align="right">
          مرور سریع بر اساس تخصص‌های پرمراجعه:
        </AppText>
        {areas.length ? (
          <View style={s.wrap}>
            {areas.map((area) => (
              <Button
                key={area}
                title={area}
                leftIcon="Stethoscope"
                variant="outline"
                onPress={() => openDoctorArea(area)}
              />
            ))}
          </View>
        ) : (
          <View style={s.wrap}>
            {["قلب و عروق", "مغز و اعصاب", "داخلی", "پوست و مو", "زنان و زایمان", "کودکان"].map((area) => (
              <Button
                key={area}
                title={area}
                leftIcon="Stethoscope"
                variant="outline"
                onPress={() => openDoctorArea(area)}
              />
            ))}
          </View>
        )}
        <Button
          title="مشاهدهٔ همهٔ تخصص‌ها"
          variant="ghost"
          onPress={() => navigation.navigate(Routes.HealthHubs.Specialties)}
        />
      </View>
    ),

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
    ) : recent.isError ? (
      <HubFailure retry={recent.retry} />
    ) : (
      <HubEmpty
        icon="History"
        title="بازدیدهای این نشست اینجا می‌مانند"
        message="بعد از مشاهدهٔ پروفایل پزشک، دسترسی سریع به آن را اینجا می‌بینید."
      />
    ),

    continue: resumeCase ? (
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
            <AppIcon name="Stethoscope" size={18} color={careBadgeColors.text} />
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
            <AppIcon name={careIcon} size={13} color={careBadgeColors.text} />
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
          {resumeCase.last_message_preview || "پرونده مشاوره فعال و در جریان بررسی توسط پزشک."}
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
    ) : (
      <HubEmpty
        icon="Route"
        title="مسیرهای درمانی شما"
        message="پرونده‌های فعال و جلسات مشاوره شما در اینجا نمایش داده خواهند شد."
        label="مشاهده همه مشاوره‌ها"
        onPress={() => openHubAction("consultations")}
      />
    ),

    appointments: (
      <HubEmpty
        icon="CalendarDays"
        title="نوبت‌های رزرو شده"
        message="برای دریافت نوبت ویزیت، پزشک مورد نظر را انتخاب و زمان نوبت را مشخص کنید."
        label="جست‌وجوی پزشک و رزرو"
        onPress={() => openHubAction("doctorDirectory")}
      />
    ),

    trusted: trusted.isPending ? (
      <HubSkeleton />
    ) : trusted.isError ? (
      <HubFailure retry={() => void trusted.refetch()} />
    ) : (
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
        ) : (
          <HubEmpty
            icon="UserCheck"
            title="پزشکان دارای هویت تأییدشده"
            message="فقط هویت‌های تأییدشده و دارای پروانه معتبر نظام پزشکی نمایش داده می‌شوند."
          />
        )}
        <Button
          title="همهٔ پزشکان تأییدشده"
          variant="outline"
          onPress={() => openHubAction("doctorDirectory")}
        />
      </View>
    ),

    campaigns: (
      <HubEmpty
        icon="HeartHandshake"
        title="کمپین‌های سلامت"
        message="طرح‌های غربالگری عمومی و پایش سلامت فصلی در این بخش قرار می‌گیرند."
      />
    ),

    reviews: (
      <ResourcePanel
        resource={{
          state: "unavailable",
          message:
            "نظرات و روایت‌های بیماران پس از ثبت رسمی نمایش داده می‌شوند.",
        }}
        emptyTitle="هنوز تجربه‌ای برای نمایش نداریم"
        icon="MessageSquareQuote"
        render={() => null}
      />
    ),

    consultations: (
      <HubEmpty
        icon="MessagesSquare"
        title="مشاوره‌های پزشکی من"
        message="برای شروع مشاوره جدید روی دکمه شروع مشاوره کلیک کنید."
        label="مشاوره‌های من"
        onPress={() => openHubAction("consultations")}
      />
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
        renderItem={({ item }) => (
          <HubSectionView section={item}>{content[item.id]}</HubSectionView>
        )}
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
  heroCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 4,
  },
  heroHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  heroIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadgesRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  heroFeaturePill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  heroActionsRow: {
    flexDirection: "row-reverse",
    gap: 8,
    marginTop: 4,
  },
  serviceCardRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  serviceIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  continuationCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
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
});
