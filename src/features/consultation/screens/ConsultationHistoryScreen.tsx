import React, { useCallback, useEffect, useState } from "react";
import { FlatList, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Card } from "@/src/components/ui/Card";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { consultationApi } from "@/src/lib/api/endpoints/consultation";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";

interface RouteParams {
  patientUserId: string;
}

interface JourneyEntry {
  journey_id: string;
  care_request_id?: string;
  service_case_id?: string;
  journey_type: string;
  summary: Record<string, unknown>;
  created_at: string;
}

export function ConsultationHistoryScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const { patientUserId } = (route.params as RouteParams) || {};

  const [journey, setJourney] = useState<JourneyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJourney = useCallback(async () => {
    if (!patientUserId) {
      setLoading(false);
      return;
    }
    try {
      const data = await consultationApi.getJourney(patientUserId);
      setJourney(data as unknown as JourneyEntry[]);
      setError(null);
    } catch {
      setError("خطا در دریافت تاریخچه مشاوره‌ها");
    } finally {
      setLoading(false);
    }
  }, [patientUserId]);

  useEffect(() => {
    loadJourney();
  }, [loadJourney]);

  const renderEntry = ({ item }: { item: JourneyEntry }) => (
    <Card
      variant="default"
      padding="md"
      interactive
      onPress={() => {
        haptics.selection();
      }}
      style={{ marginBottom: theme.spacing.sm }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: theme.spacing.xs }}>
        <AppText variant="headingSm" color="primary">
          {item.journey_type === "consultation"
            ? "مشاوره پزشکی"
            : item.journey_type === "referral"
              ? "ارجاع تخصصی"
              : item.journey_type === "prescription"
                ? "نسخه دارویی"
                : item.journey_type || "رویداد بالینی"}
        </AppText>
        <AppText variant="captionMd" color="tertiary">
          {new Date(item.created_at).toLocaleDateString("fa-IR")}
        </AppText>
      </View>
      {item.service_case_id ? (
        <AppText variant="bodySm" color="secondary">
          شماره پرونده: {item.service_case_id.slice(0, 8)}...
        </AppText>
      ) : null}
    </Card>
  );

  return (
    <Screen scrollable={false}>
      <Header
        title="تاریخچه مشاوره‌ها"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {error ? (
          <View style={{ marginBottom: theme.spacing.md }}>
            <ErrorBanner message={error} actionLabel="تلاش دوباره" onAction={loadJourney} />
          </View>
        ) : null}

        {loading ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <Spinner size="large" />
          </View>
        ) : (
          <FlatList
            data={journey}
            renderItem={renderEntry}
            keyExtractor={(item) => item.journey_id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: theme.spacing.sm }}
            ListEmptyComponent={
              <EmptyState
                title="تاریخچه‌ای یافت نشد"
                message="سوابق مشاوره‌ها و پرونده‌های درمانی شما در اینجا نمایش داده می‌شوند."
              />
            }
          />
        )}
      </View>
    </Screen>
  );
}
