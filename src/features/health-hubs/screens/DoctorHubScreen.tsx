import React, { useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { SearchField } from "@/src/components/ui/SearchField";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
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
import { RankingSection } from "../components/FutureSections";
import { useAppTheme } from "@/src/theme/useAppTheme";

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
  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({});
  const [sheet, setSheet] = useState(false);

  const hasSearch = Boolean(q || filters.city || filters.specialty);
  const results = useDoctorSearch(
    { q: q || undefined, city: filters.city, specialty: filters.specialty },
    hasSearch,
  );
  const trusted = useProfessionalDirectory({ role: "doctor" });
  const recent = useRecentDoctorProfiles();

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
    : (trusted.data?.pages.flatMap((p) => p.items) ?? []);

  const areas = [...new Set(publicDoctors.flatMap((p) => p.specialties))].slice(
    0,
    8,
  );

  const content: Record<string, React.ReactNode> = {
    search: (
      <View style={s.stack}>
        {/* 1. Main Hero Consultation Entry Card */}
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
                شروع مشاوره آنلاین با پزشک
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                گفت‌وگوی متنی، صوتی و تصویری با پزشکان متخصص و فوق‌تخصص
              </AppText>
            </View>
          </View>

          <View style={localStyles.heroBadgesRow}>
            <View
              style={[
                localStyles.heroFeaturePill,
                { backgroundColor: theme.colors.interactive.primarySubtle },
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
                پرونده امن EMR
              </AppText>
            </View>
            <View
              style={[
                localStyles.heroFeaturePill,
                { backgroundColor: theme.colors.interactive.primarySubtle },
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
                { backgroundColor: theme.colors.interactive.primarySubtle },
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
                تفسیر آزمایش و نسخه
              </AppText>
            </View>
          </View>

          <View style={localStyles.heroActionsRow}>
            <Button
              title="شروع ارزیابی و مشاوره"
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

        {/* 2. Interactive Search & Divar-Style Filters */}
        <SearchField
          appearance="hub"
          inputSize="sm"
          testID="hub-search"
          accessibilityLabel="جست‌وجوی پزشک یا تخصص"
          value={search}
          onChangeText={setSearch}
          placeholder="نام پزشک، عنوان حرفه‌ای یا تخصص دقیق"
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
        {[
          {
            id: "path-triage",
            title: "ارزیابی بالینی علائم و تریاژ",
            subtitle: "بررسی هوشمند علائم و شروع گفت‌وگو با پزشک آماده به پاسخ",
            icon: "Activity" as const,
            action: "doctorConsultation" as const,
            tag: "شروع فوری",
          },
          {
            id: "path-lab",
            title: "تفسیر آزمایش و پرونده EMR",
            subtitle: "ارسال تصویر چکاپ و مدارک پزشکی برای بررسی توسط متخصص",
            icon: "FlaskConical" as const,
            action: "doctorLab" as const,
            tag: "تخصصی",
          },
          {
            id: "path-matching",
            title: "تطبیق هوشمند با متخصصان آنلاین",
            subtitle: "پزشکان آنلاین در تخصص‌های داخلی، قلب، مغز و اعصاب و پوست",
            icon: "HeartPulse" as const,
            action: "doctorMatching" as const,
            tag: "پزشکان آنلاین",
          },
        ].map((item) => (
          <Pressable
            key={item.id}
            onPress={() => openHubAction(item.action)}
            style={({ pressed }) => [
              localStyles.personalizedCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.neutral,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={[
                localStyles.cardIconWrap,
                { backgroundColor: theme.colors.interactive.primarySubtle },
              ]}
            >
              <AppIcon
                name={item.icon}
                size={22}
                color={theme.colors.action.primary}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View
                style={{
                  flexDirection: "row-reverse",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <AppText variant="bodySm" weight="bold" align="right">
                  {item.title}
                </AppText>
                <View
                  style={[
                    localStyles.tagBadge,
                    { backgroundColor: theme.colors.interactive.primarySubtle },
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={{ color: theme.colors.action.primary }}
                  >
                    {item.tag}
                  </AppText>
                </View>
              </View>
              <AppText variant="captionMd" color="secondary" align="right">
                {item.subtitle}
              </AppText>
            </View>
            <AppIcon
              name="ChevronLeft"
              size={16}
              color={theme.colors.text.tertiary}
            />
          </Pressable>
        ))}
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
                { backgroundColor: theme.colors.interactive.primarySubtle },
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
        title="پزشکان تأییدشده یارا"
        message="مشاهده پزشکان با مدارک تأییدشده و هویت سنجیده شده."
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

    continue: (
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
            icon="BadgeCheck"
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
        initialNumToRender={5}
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
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadgesRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 6,
  },
  heroFeaturePill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroActionsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  personalizedCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  cardIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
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
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
