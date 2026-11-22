import React, { useEffect } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuthStore } from "@/src/app/state/authStore";
import { useRecentDoctors } from "@/src/features/health-hubs/recentDoctors";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
import { usePublicProfessional } from "../hooks";
import { ProfessionalProfileView } from "../components/ProfessionalProfileView";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

type Props = NativeStackScreenProps<
  ProfessionalsStackParamList,
  typeof Routes.Professionals.Profile
>;

export function PublicProfessionalScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const query = usePublicProfessional(route.params.profileId);
  const status = (query.error as { status?: number } | null)?.status;
  const revoked = status === 404 || status === 403;
  const ownerId = useAuthStore((state) => state.user?.user_id);

  useEffect(() => {
    if (ownerId && query.data?.role === "doctor" && !query.isError && !revoked) {
      useRecentDoctors.getState().record(ownerId, query.data.id);
    }
  }, [ownerId, query.data?.id, query.data?.role, query.isError, revoked]);

  const handleBookAppointment = (serviceType?: string) => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.CareMatching,
      params: {
        initialMode: "SPECIFIC_PROVIDER",
        targetProfileId: query.data?.id,
        serviceTypeKey: serviceType || "text_consultation",
      },
    });
  };

  const handleSendMessage = () => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
    });
  };

  return (
    <Screen
      contentPadding={0}
      edges={["bottom"]}
      statusBarStyle="light-content"
    >
      {query.isPending ? (
        <LoadingState message="در حال دریافت اطلاعات پروفایل…" />
      ) : revoked || (!query.data && query.isError) ? (
        <View style={{ flex: 1, padding: 20, justifyContent: "center" }}>
          <ErrorState
            message={
              revoked
                ? "این پروفایل در حال حاضر قابل نمایش نیست."
                : "پروفایل دریافت نشد."
            }
            detail={
              revoked
                ? "ممکن است صاحب حساب انتشار را متوقف کرده باشد یا وضعیت حساب در دست بررسی باشد."
                : undefined
            }
            onRetry={() => void query.refetch()}
            retryLabel="تلاش مجدد"
          />
        </View>
      ) : query.data ? (
        <View style={styles.screenContainer}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                tintColor={theme.colors.action.primary}
              />
            }
          >
            {query.isRefetching ? <StaleIndicator /> : null}
            {query.isError ? (
              <ErrorState
                message="به‌روزرسانی پروفایل انجام نشد؛ اطلاعات ممکن است قدیمی باشند."
                onRetry={() => void query.refetch()}
              />
            ) : null}

            <ProfessionalProfileView
              profile={query.data}
              onBack={() => navigation.goBack()}
              onBrowseArea={(specialty) =>
                navigation.push(Routes.Professionals.Directory, {
                  role: query.data.role,
                  specialty,
                })
              }
              onConsultTeam={handleSendMessage}
              onBookAppointment={handleBookAppointment}
              onSendMessage={handleSendMessage}
            />
          </ScrollView>

          {/* Floating Sticky Bottom Bar for Instant Booking */}
          <View
            style={[
              styles.floatingBottomBar,
              {
                paddingBottom: Math.max(insets.bottom, 12),
                backgroundColor: theme.colors.background.surface,
                borderTopColor: theme.colors.border.secondary,
                ...theme.shadows.md,
              },
            ]}
          >
            <View style={styles.bottomBarTextCol}>
              <View style={styles.earliestBadgeRow}>
                <View style={[styles.greenDot, { backgroundColor: theme.colors.status.success }]} />
                <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.status.success }}>
                  زودترین نوبت: امروز ۱۸:۳۰
                </AppText>
              </View>
              <AppText variant="bodyMd" weight="bold" align="right">
                {query.data.role === "doctor" ? "ویزیت آنلاین و حضوری" : "مشاوره تخصصی دارویی"}
              </AppText>
            </View>

            <Button
              title="رزرو نوبت / مشاوره"
              variant="primary"
              size="md"
              leftIcon="CalendarClock"
              style={styles.bottomBarCta}
              onPress={() => handleBookAppointment()}
            />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    position: "relative",
  },
  floatingBottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    zIndex: 20,
  },
  bottomBarTextCol: {
    flex: 1,
    gap: 2,
  },
  earliestBadgeRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bottomBarCta: {
    minWidth: 170,
  },
});
