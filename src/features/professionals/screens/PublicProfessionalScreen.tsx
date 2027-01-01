import React, { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAuthStore } from "@/src/app/state/authStore";
import { useRecentDoctors } from "@/src/features/health-hubs/recentDoctors";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import {
  useProviderAvailability,
  useProviderServices,
  usePublicProfessional,
} from "../hooks";
import {
  backendErrorMessage,
  filterBookableServices,
  formatFirstFreeSlotLabel,
  pickFirstFreeSlot,
} from "../bookingProfile";
import { ProfessionalProfileView } from "../components/ProfessionalProfileView";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

type Props = NativeStackScreenProps<
  ProfessionalsStackParamList,
  typeof Routes.Professionals.Profile
>;

type TabKey = "profile" | "community";

/** Keep the existing relative-time helper available to community callers. */
export function formatPersianRelativeTime(dateInput: string | Date | number): string {
  if (!dateInput) return "اخیراً";
  try {
    const date = typeof dateInput === "object" ? dateInput : new Date(dateInput);
    const diffInSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (diffInSeconds < 60) return "هم‌اکنون";
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${toPersianDigits(diffInMinutes)} دقیقه پیش`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${toPersianDigits(diffInHours)} ساعت پیش`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${toPersianDigits(diffInDays)} روز پیش`;
    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInDays < 30) return `${toPersianDigits(diffInWeeks)} هفته پیش`;
    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) return `${toPersianDigits(diffInMonths)} ماه پیش`;
    return `${toPersianDigits(Math.floor(diffInDays / 365))} سال پیش`;
  } catch {
    return "اخیراً";
  }
}

/**
 * Public professional details use the verified public-professional API.
 * FEAT-003 B-01 additionally restores the booking entry points (services
 * section, booking action, floating CTA, first free slot) from the real
 * booking endpoints only. The old hard-coded feed and reviews are NOT
 * recreated: no contract provides those data.
 */
export function PublicProfessionalScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const query = usePublicProfessional(route.params.profileId);
  const servicesQuery = useProviderServices(route.params.profileId);
  const bookableServices = useMemo(
    () => filterBookableServices(servicesQuery.data),
    [servicesQuery.data],
  );
  const firstServiceKey = bookableServices[0]?.service_type_key;
  const availabilityQuery = useProviderAvailability(
    route.params.profileId,
    firstServiceKey,
  );
  const firstFreeSlot = useMemo(
    () => pickFirstFreeSlot(availabilityQuery.data),
    [availabilityQuery.data],
  );
  const firstFreeSlotLabel = formatFirstFreeSlotLabel(firstFreeSlot);
  const refetchProfile = () => {
    void query.refetch();
  };
  const status = (query.error as { status?: number } | null)?.status;
  const revoked = status === 404 || status === 403;
  const ownerId = useAuthStore((state) => state.user?.user_id);

  useEffect(() => {
    if (ownerId && query.data?.role === "doctor" && !query.isError && !revoked) {
      useRecentDoctors.getState().record(ownerId, query.data.id);
    }
  }, [ownerId, query.data?.id, query.data?.role, query.isError, revoked]);

  const handleConsultTeam = () => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
    });
  };

  // B-01 booking actions open the existing booking flow (B-03). Identity
  // fields come from the public profile; the service key and any location
  // are resolved inside BookingScreen from the booking endpoints.
  const handleBookAppointment = (serviceTypeKey?: string) => {
    if (!query.data) return;
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.Booking,
      params: {
        provider_user_id: query.data.id,
        doctor_name: query.data.display_name,
        doctor_specialty: query.data.specialties?.[0] || query.data.headline,
        doctor_avatar_url: query.data.avatar_url,
        service_type_key: serviceTypeKey,
      },
    });
  };

  const handleOpenCommunity = () => {
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.Feed,
    });
  };

  const communityContent = (
    <View style={styles.communityEmpty}>
      <AppText variant="bodyMd" color="secondary" align="center">
        مطالب این متخصص در دسترس نیست.
      </AppText>
      <Button
        title="مشاهده انجمن عمومی"
        variant="outline"
        size="md"
        onPress={handleOpenCommunity}
      />
    </View>
  );

  const unavailable = revoked || (!query.data && query.isError);

  return (
    <Screen contentPadding={0} edges={["bottom"]} statusBarStyle="light-content">
      {query.isPending ? (
        <View style={styles.centered}>
          <LoadingState message="در حال دریافت اطلاعات پروفایل پزشک…" />
        </View>
      ) : unavailable ? (
        <View style={styles.errorContainer}>
          <ErrorState
            message={
              revoked
                ? "این پروفایل در حال حاضر قابل نمایش نیست."
                : "پروفایل دریافت نشد."
            }
            detail={
              revoked
                ? "ممکن است صاحب حساب انتشار را متوقف کرده باشد یا وضعیت حساب در حال بررسی باشد."
                : undefined
            }
            onRetry={refetchProfile}
          />
        </View>
      ) : query.data ? (
        <View style={styles.screenContainer}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContentContainer}
          refreshControl={
            <RefreshControl
              refreshing={Boolean(query.isRefetching)}
              onRefresh={refetchProfile}
              tintColor={theme.colors.action.primary}
            />
          }
        >
          {query.isRefetching ? <StaleIndicator /> : null}
          {query.isError ? (
            <ErrorState
              message="به‌روزرسانی پروفایل انجام نشد؛ اطلاعات ممکن است قدیمی باشند."
              onRetry={refetchProfile}
            />
          ) : null}
          <ProfessionalProfileView
            profile={query.data}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            communityContent={communityContent}
            onBack={() => navigation.goBack()}
            onBrowseArea={(specialty) =>
              navigation.push(Routes.Professionals.Directory, {
                role: query.data?.role,
                specialty,
              })
            }
            onConsultTeam={handleConsultTeam}
            services={bookableServices}
            servicesErrorMessage={
              servicesQuery.isError
                ? backendErrorMessage(
                    servicesQuery.error,
                    "خدمات این متخصص دریافت نشد.",
                  )
                : undefined
            }
            firstFreeSlotLabel={firstFreeSlotLabel}
            onBookAppointment={handleBookAppointment}
          />
        </ScrollView>
        {bookableServices.length > 0 ? (
          <View style={styles.floatingDarkPillBar}>
            <Pressable
              testID="professional-floating-book-cta"
              onPress={() => handleBookAppointment()}
              style={({ pressed }) => [
                styles.darkPillItem,
                pressed && { opacity: 0.75 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="دریافت نوبت ویزیت"
            >
              <AppIcon name="CalendarClock" size={19} color="#FFFFFF" />
              <AppText variant="bodySm" weight="bold" style={{ color: "#FFFFFF" }}>
                دریافت نوبت ویزیت
              </AppText>
            </Pressable>
          </View>
        ) : null}
        </View>
      ) : (
        <View style={styles.errorContainer}>
          <ErrorState message="پروفایل دریافت نشد." onRetry={refetchProfile} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContainer: { flex: 1, position: "relative" },
  // Floating dark capsule bar (pre-bb7cdee design), booking item only.
  floatingDarkPillBar: {
    position: "absolute",
    bottom: 12,
    alignSelf: "center",
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderRadius: 32,
    paddingVertical: 10,
    paddingHorizontal: 18,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    zIndex: 99,
  },
  darkPillItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  scrollView: { flex: 1 },
  scrollContentContainer: { flexGrow: 1 },
  centered: { flex: 1, minHeight: 480, justifyContent: "center", alignItems: "center" },
  errorContainer: { flex: 1, padding: 20, justifyContent: "center" },
  communityEmpty: { margin: 16, padding: 24, alignItems: "center", gap: 16 },
});
