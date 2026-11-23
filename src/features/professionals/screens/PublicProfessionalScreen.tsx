import React, { useEffect } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { usePublicProfessional } from "../hooks";
import { ProfessionalProfileView } from "../components/ProfessionalProfileView";
import { useAppTheme } from "@/src/theme/useAppTheme";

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
        serviceTypeKey: serviceType || "in_person_visit",
      },
    });
  };

  const handleSendMessage = () => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
    });
  };

  const handleOpenCommunity = (communityId?: string) => {
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.Feed,
      params: { providerId: query.data?.id, communityId },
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
              onOpenCommunity={handleOpenCommunity}
              onOpenReviews={() => {}}
            />
          </ScrollView>

          {/* Floating Sticky Bottom Bar with Margins and Dual Action Buttons */}
          <View
            style={[
              styles.floatingBottomPill,
              {
                bottom: Math.max(insets.bottom, 12),
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                ...theme.shadows.lg,
              },
            ]}
          >
            <Button
              title="دریافت نوبت ویزیت"
              variant="primary"
              size="md"
              leftIcon="CalendarClock"
              style={styles.pillActionBtnPrimary}
              onPress={() => handleBookAppointment()}
            />
            <Button
              title="مشاوره آنلاین"
              variant="outline"
              size="md"
              leftIcon="MessagesSquare"
              style={styles.pillActionBtnSecondary}
              onPress={() => handleSendMessage()}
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
  floatingBottomPill: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    zIndex: 25,
  },
  pillActionBtnPrimary: {
    flex: 1.15,
  },
  pillActionBtnSecondary: {
    flex: 1,
  },
});
