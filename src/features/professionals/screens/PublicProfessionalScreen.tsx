import React, { useEffect } from "react";
import { useAuthStore } from "@/src/app/state/authStore";
import { useRecentDoctors } from "@/src/features/health-hubs/recentDoctors";
import { RefreshControl, ScrollView } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Button } from "@/src/components/ui/Button";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
import { usePublicProfessional } from "../hooks";
import { ProfessionalProfileView } from "../components/ProfessionalProfileView";

type Props = NativeStackScreenProps<
  ProfessionalsStackParamList,
  typeof Routes.Professionals.Profile
>;
export function PublicProfessionalScreen({ route, navigation }: Props) {
  const query = usePublicProfessional(route.params.profileId);
  const status = (query.error as { status?: number } | null)?.status;
  const revoked = status === 404 || status === 403;
  const ownerId = useAuthStore((state) => state.user?.user_id);
  useEffect(() => {
    if (ownerId && query.data?.role === "doctor" && !query.isError && !revoked)
      useRecentDoctors.getState().record(ownerId, query.data.id);
  }, [ownerId, query.data?.id, query.data?.role, query.isError, revoked]);
  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title="پروفایل حرفه‌ای"
        align="center"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      {query.isPending ? (
        <LoadingState message="دریافت پروفایل…" />
      ) : revoked || (!query.data && query.isError) ? (
        <ErrorState
          message={
            revoked
              ? "این پروفایل در حال حاضر قابل نمایش نیست."
              : "پروفایل دریافت نشد."
          }
          detail={
            revoked
              ? "ممکن است صاحب حساب انتشار را متوقف کرده باشد یا پروفایل در دست بررسی باشد."
              : undefined
          }
          onRetry={() => void query.refetch()}
          retryLabel="تلاش مجدد"
        />
      ) : query.data ? (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
            />
          }
        >
          {query.isRefetching ? <StaleIndicator /> : null}
          {query.isError ? (
            <ErrorState
              message="به‌روزرسانی پروفایل انجام نشد؛ اطلاعات نمایش‌داده‌شده ممکن است قدیمی باشند."
              onRetry={() => void query.refetch()}
            />
          ) : null}
          <ProfessionalProfileView
            profile={query.data}
            onBrowseArea={(specialty) =>
              navigation.push(Routes.Professionals.Directory, {
                role: query.data.role,
                specialty,
              })
            }
            onConsultTeam={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.NewCase,
              })
            }
          />
          <Button
            title="درخواست تطبیق هوشمند با این متخصص"
            variant="outline"
            onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.CareMatching,
                params: {
                  initialMode: "SPECIFIC_PROVIDER",
                  targetProfileId: query.data.id,
                },
              })
            }
            testID="specific-provider-matching-cta"
          />
        </ScrollView>
      ) : null}
    </Screen>
  );
}
