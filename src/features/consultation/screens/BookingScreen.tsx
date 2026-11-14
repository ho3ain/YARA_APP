import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import {
  bookingApi,
  type AvailabilitySlotDto,
  type BookingDto,
} from "@/src/lib/api/endpoints";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.Booking
>;

const STATUS_LABELS: Record<string, string> = {
  HELD: "رزرو موقت",
  CONFIRMED: "تأیید شده",
  IN_PROGRESS: "در حال انجام",
  COMPLETED: "تکمیل شده",
  CANCELLED: "لغو شده",
  EXPIRED: "منقضی شده",
  RESCHEDULED: "جابه‌جا شده",
};

export function BookingScreen({ route }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const netInfo = useNetInfo();
  const queryClient = useQueryClient();
  const providerUserId = (route.params as { provider_user_id?: string } | undefined)?.provider_user_id;

  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlotDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const availabilityQuery = useQuery({
    queryKey: ["booking-availability", providerUserId],
    queryFn: () =>
      providerUserId
        ? bookingApi.listAvailability(providerUserId)
        : Promise.resolve([] as AvailabilitySlotDto[]),
    enabled: Boolean(providerUserId),
  });

  const myBookingsQuery = useQuery({
    queryKey: ["booking-mine"],
    queryFn: () => bookingApi.listMine(),
  });

  const createHoldMutation = useMutation({
    mutationFn: (slot: AvailabilitySlotDto) =>
      bookingApi.createHold({
        provider_user_id: providerUserId!,
        slot_id: slot.slot_id,
        service_type_key: "text_consultation",
        idempotency_key: newIdempotencyKey(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      setSelectedSlot(null);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "خطا در ایجاد رزرو");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) =>
      bookingApi.cancel(bookingId, "لغو توسط بیمار"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "خطا در لغو رزرو");
    },
  });

  const isOffline = netInfo.isConnected === false;

  return (
    <Screen>
      <Header title="رزرو نوبت" />
      <ScrollView contentContainerStyle={styles.container}>
        {isOffline ? (
          <Card>
            <AppText>اتصال اینترنت برقرار نیست. لطفاً دوباره تلاش کنید.</AppText>
          </Card>
        ) : null}

        {error ? (
          <ErrorState message={error} onRetry={() => setError(null)} />
        ) : null}

        <AppText variant="headingMd">رزروهای من</AppText>
        {myBookingsQuery.isLoading ? (
          <LoadingState />
        ) : myBookingsQuery.isError ? (
          <ErrorState
            message="خطا در بارگذاری رزروها"
            onRetry={() => myBookingsQuery.refetch()}
          />
        ) : (
          (myBookingsQuery.data ?? []).map((booking: BookingDto) => (
            <Card key={booking.booking_id} style={styles.card}>
              <AppText variant="labelLg">
                {booking.booking_number} — {STATUS_LABELS[booking.status] ?? booking.status}
              </AppText>
              {booking.pricing_snapshot ? (
                <AppText>
                  مبلغ: {String(booking.pricing_snapshot.final_amount_minor ?? "")} ریال
                </AppText>
              ) : null}
              {booking.status === "HELD" || booking.status === "CONFIRMED" ? (
                <Button
                  title="لغو رزرو"
                  onPress={() => cancelMutation.mutate(booking.booking_id)}
                  loading={cancelMutation.isPending}
                />
              ) : null}
            </Card>
          ))
        )}

        {providerUserId ? (
          <>
            <AppText variant="headingMd">زمان‌های آزاد</AppText>
            {availabilityQuery.isLoading ? (
              <LoadingState />
            ) : availabilityQuery.isError ? (
              <ErrorState
                message="خطا در بارگذاری زمان‌های آزاد"
                onRetry={() => availabilityQuery.refetch()}
              />
            ) : (
              (availabilityQuery.data ?? []).map((slot) => (
                <Card key={slot.slot_id} style={styles.card}>
                  <AppText>
                    {slot.display_starts_at} — {slot.display_ends_at}
                  </AppText>
                  <AppText>
                    ظرفیت باقی‌مانده: {slot.remaining_capacity}
                  </AppText>
                  <Button
                    title={selectedSlot?.slot_id === slot.slot_id ? "انتخاب شده" : "رزرو موقت"}
                    onPress={() => setSelectedSlot(slot)}
                    disabled={selectedSlot?.slot_id === slot.slot_id}
                  />
                </Card>
              ))
            )}

            {selectedSlot ? (
              <Button
                title="تأیید رزرو موقت"
                onPress={() => createHoldMutation.mutate(selectedSlot)}
                loading={createHoldMutation.isPending}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      padding: 16,
      gap: 12,
    },
    card: {
      marginBottom: 8,
    },
  });
}
