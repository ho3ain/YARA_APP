import React, { useState } from "react";
import { FlatList, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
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
  HubRail,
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
import {
  PersonalizedSection,
  RankingSection,
} from "../components/FutureSections";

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
    6,
  );
  const content: Record<string, React.ReactNode> = {
    search: (
      <View style={s.stack}>
        <AppText variant="bodySm" color="secondary" align="right">
          از آشنایی با پزشک تا انتخاب مسیر مراقبت
        </AppText>
        <SearchField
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
        <AppText variant="captionSm" color="secondary" align="right">
          نام و عنوان حرفه‌ای؛ تخصص با نام دقیق حوزهٔ ثبت‌شده.
        </AppText>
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
            variant="outline"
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
    personalized: <PersonalizedSection />,
    sponsored: <CampaignCard kind="doctor" />,
    services: (
      <View style={s.stack}>
        <AppText variant="captionMd" color="secondary" align="right">
          خدمات درمانی پزشک هنوز فعال نیستند؛ مشاهدهٔ پروفایل‌ها مستقل و در
          دسترس است.
        </AppText>
        <HubRail
          items={MEDICAL_SERVICES}
          itemKey={(service) => service.id}
          renderItem={(service, index) => (
            <Card
              variant="outlined"
              style={[s.stack, { width: 264 }]}
              testID={`medical-service-${service.id}`}
            >
              <AppIcon name={service.icon} size={32} />
              <AppText variant="headingSm" weight="bold" align="right">
                {service.title}
              </AppText>
              <AppText variant="bodySm" color="secondary" align="right">
                {service.description}
              </AppText>
              {index === 0 ? (
                <View style={s.wrap}>
                  {["متنی", "صوتی", "تصویری"].map((label) => (
                    <Button
                      key={label}
                      title={label}
                      variant="outline"
                      size="sm"
                      disabled
                    />
                  ))}
                </View>
              ) : null}
              <AppText variant="captionMd" color="secondary" align="right">
                {service.reason}
              </AppText>
              <Button
                title={
                  index === 0
                    ? "انتخاب نوع مشاوره"
                    : index === 1
                      ? "رزرو نوبت"
                      : "درخواست ویزیت در منزل"
                }
                variant="outline"
                leftIcon="LockKeyhole"
                disabled
              />
            </Card>
          )}
        />
      </View>
    ),
    leaderboard: <RankingSection kind="doctor" onProfile={openHubProfile} />,
    featured: (
      <HubEmpty
        icon="UserRoundCheck"
        title="هنوز پزشک منتخبی معرفی نشده است"
        message="پزشکان بدون معیار معتبر به‌عنوان منتخب معرفی نمی‌شوند."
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
          حوزه‌های اعلام‌شده در پروفایل‌های دریافت‌شده؛ تأیید هویت به معنی تأیید
          تخصص نیست.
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
          <HubEmpty title="هنوز حوزه‌ای برای نمایش ثبت نشده است" />
        )}
        <Button
          title="مشاهدهٔ همهٔ حوزه‌های ثبت‌شده"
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
        message="بعد از مشاهدهٔ پروفایل پزشک، دسترسی سریع به آن را اینجا می‌بینید. این تاریخچه با خروج از حساب پاک می‌شود."
      />
    ),
    continue: (
      <HubEmpty
        icon="Route"
        title="مسیر پزشکیِ قابل ادامه‌ای نداریم"
        message="پس از فعال‌شدن خدمات، درخواست‌های واقعی نیازمند پیگیری اینجا قرار می‌گیرند."
      />
    ),
    appointments: (
      <HubEmpty
        icon="CalendarDays"
        title="نوبتی برای نمایش در دسترس نیست"
        message="رزرو نوبت پزشک هنوز فعال نشده است."
        label="رزرو نوبت"
        disabled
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
            title="هنوز پروفایل واجد شرایطی منتشر نشده است"
            message="فقط هویت‌های تأییدشده و پروفایل‌های منتشرشده نمایش داده می‌شوند."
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
        title="کمپین سلامتی برای نمایش نداریم"
        message="فقط برنامه‌های معتبر و قابل دسترسی در این بخش معرفی خواهند شد."
      />
    ),
    reviews: (
      <ResourcePanel
        resource={{
          state: "unavailable",
          message:
            "نظرات و روایت‌ها پس از فراهم‌شدن دادهٔ معتبر و مجاز نمایش داده می‌شوند.",
        }}
        emptyTitle="هنوز تجربه‌ای برای نمایش نداریم"
        icon="MessageSquareQuote"
        render={() => null}
      />
    ),
    consultations: (
      <HubEmpty
        icon="MessagesSquare"
        title="مشاورهٔ پزشکی هنوز فعال نیست"
        message="این بخش برای گفتگوها و درخواست‌های پزشک است؛ با مشاورهٔ تیم داروسازان ترکیب نمی‌شود."
        label="مشاوره‌های پزشکی من"
        disabled
      />
    ),
  };
  return (
    <Screen contentPadding={0}>
      <Header
        title="خدمات پزشک"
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
