import React, { useState, useEffect } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Pressable,
  Alert,
} from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { Spacer } from "@/src/components/ui/Spacer";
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
import { haptics } from "@/src/lib/haptics";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.Booking
>;

const STATUS_LABELS: Record<string, string> = {
  HELD: "رزرو موقت",
  PENDING_CONFIRMATION: "در انتظار تأیید",
  CONFIRMED: "تأیید شده",
  IN_PROGRESS: "در حال انجام",
  COMPLETED: "تکمیل شده",
  CANCELLED: "لغو شده",
  EXPIRED: "منقضی شده",
  RESCHEDULED: "جابه‌جا شده",
  REJECTED: "رد شده",
  NO_SHOW: "عدم مراجعه",
};

export function BookingScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const netInfo = useNetInfo();
  const queryClient = useQueryClient();
  const providerUserId = (route.params as { provider_user_id?: string } | undefined)?.provider_user_id;

  const [activeTab, setActiveTab] = useState<"book" | "my_bookings" | "waitlist">("book");
  const [selectedService, setSelectedService] = useState<string>("text_consultation");
  const [selectedLocationId, setSelectedLocationId] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlotDto | null>(null);
  const [activeHoldBooking, setActiveHoldBooking] = useState<BookingDto | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Waitlist form state
  const [waitlistFrom, setWaitlistFrom] = useState(new Date().toISOString().slice(0, 10));
  const [waitlistTo, setWaitlistTo] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [waitlistNotes, setWaitlistNotes] = useState("");

  // Countdown timer effect for active hold
  useEffect(() => {
    if (!activeHoldBooking?.hold_expires_at) return;
    const updateCountdown = () => {
      const msLeft = new Date(activeHoldBooking.hold_expires_at!).getTime() - Date.now();
      const sec = Math.max(0, Math.floor(msLeft / 1000));
      setHoldSecondsLeft(sec);
      if (sec === 0) {
        setActiveHoldBooking(null);
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [activeHoldBooking]);

  const servicesQuery = useQuery({
    queryKey: ["booking-provider-services", providerUserId],
    queryFn: () =>
      providerUserId
        ? bookingApi.getProviderServices(providerUserId)
        : Promise.resolve([]),
    enabled: Boolean(providerUserId),
  });

  const locationsQuery = useQuery({
    queryKey: ["booking-provider-locations", providerUserId],
    queryFn: () =>
      providerUserId
        ? bookingApi.listProviderLocations(providerUserId)
        : Promise.resolve([]),
    enabled: Boolean(providerUserId),
  });

  const availabilityQuery = useQuery({
    queryKey: ["booking-availability", providerUserId, selectedService],
    queryFn: () =>
      providerUserId
        ? bookingApi.listAvailability(providerUserId, { service_type_key: selectedService })
        : Promise.resolve([] as AvailabilitySlotDto[]),
    enabled: Boolean(providerUserId),
  });

  const myBookingsQuery = useQuery({
    queryKey: ["booking-mine"],
    queryFn: () => bookingApi.listMine(),
  });

  const myWaitlistQuery = useQuery({
    queryKey: ["booking-my-waitlist"],
    queryFn: () => bookingApi.listMyWaitlist(),
  });

  const createHoldMutation = useMutation({
    mutationFn: (slot: AvailabilitySlotDto) =>
      bookingApi.createHold({
        provider_user_id: providerUserId!,
        slot_id: slot.slot_id,
        service_type_key: selectedService,
        idempotency_key: newIdempotencyKey(),
      }),
    onSuccess: (booking) => {
      haptics.success();
      setActiveHoldBooking(booking);
      setSelectedSlot(null);
      setFeedback("نوبت شما به‌صورت موقت رزرو شد. لطفاً ظرف مدت تعیین‌شده پرداخت را نهایی فرمایید.");
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "خطا در ایجاد رزرو موقت");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) =>
      bookingApi.cancel(bookingId, "لغو توسط بیمار"),
    onSuccess: () => {
      haptics.selection();
      setFeedback("نوبت با موفقیت لغو شد.");
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "خطا در لغو نوبت");
    },
  });

  const initiatePaymentMutation = useMutation({
    mutationFn: (bookingId: string) =>
      bookingApi.initiatePayment(bookingId, newIdempotencyKey()),
    onSuccess: (res) => {
      haptics.success();
      setFeedback("درگاه پرداخت آماده شد. شناسه پرداخت: " + res.payment_reference);
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "خطا در برقراری ارتباط با درگاه پرداخت");
    },
  });

  const joinWaitlistMutation = useMutation({
    mutationFn: () =>
      bookingApi.joinWaitlist({
        provider_user_id: providerUserId!,
        preferred_date_from: waitlistFrom,
        preferred_date_to: waitlistTo,
        notes: waitlistNotes,
      }),
    onSuccess: () => {
      haptics.success();
      setFeedback("درخواست شما در لیست انتظار ثبت شد. به‌محض خالی شدن نوبت مطلع خواهید شد.");
      queryClient.invalidateQueries({ queryKey: ["booking-my-waitlist"] });
      setActiveTab("waitlist");
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "خطا در ثبت لیست انتظار");
    },
  });

  const leaveWaitlistMutation = useMutation({
    mutationFn: (id: string) => bookingApi.leaveWaitlist(id),
    onSuccess: () => {
      haptics.selection();
      setFeedback("درخواست لیست انتظار لغو شد.");
      queryClient.invalidateQueries({ queryKey: ["booking-my-waitlist"] });
    },
  });

  const isOffline = netInfo.isConnected === false;

  const services = (servicesQuery.data?.length ?? 0) > 0
    ? servicesQuery.data!
    : [
        { service_type_key: "text_consultation", title: "مشاوره متنی / آنلاین", duration_minutes: 20, price_amount_minor: 1500000, currency: "IRR" },
        { service_type_key: "in_person_visit", title: "ویزیت حضوری در مطب", duration_minutes: 30, price_amount_minor: 3000000, currency: "IRR" },
        { service_type_key: "specialist_review", title: "بررسی تخصصی و آزمایش", duration_minutes: 45, price_amount_minor: 4500000, currency: "IRR" },
      ];

  const locations = locationsQuery.data ?? [];
  const slots = availabilityQuery.data ?? [];
  const bookings = myBookingsQuery.data ?? [];
  const waitlists = myWaitlistQuery.data ?? [];

  return (
    <Screen>
      <Header
        title="رزرو و مدیریت نوبت‌ها"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {isOffline && (
          <Card variant="flat" style={{ backgroundColor: theme.colors.status.warningSoft, marginBottom: theme.spacing.sm }}>
            <AppText color="warning">اتصال اینترنت برقرار نیست. لطفاً اتصال خود را بررسی کنید.</AppText>
          </Card>
        )}

        {error && (
          <ErrorState message={error} onRetry={() => setError(null)} />
        )}

        {feedback && (
          <Card variant="flat" style={{ backgroundColor: theme.colors.status.successSoft, marginBottom: theme.spacing.sm }}>
            <AppText color="success">{feedback}</AppText>
          </Card>
        )}

        {/* Tab Switcher */}
        <View style={styles.tabBar}>
          <Pressable
            style={({ pressed }) => [
              styles.tabButton,
              activeTab === "book" && styles.activeTabButton,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            onPress={() => {
              haptics.selection();
              setActiveTab("book");
            }}
          >
            <AppText
              variant="labelLg"
              color={activeTab === "book" ? "primary" : "secondary"}
              weight={activeTab === "book" ? "bold" : "regular"}
            >
              رزرو نوبت
            </AppText>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.tabButton,
              activeTab === "my_bookings" && styles.activeTabButton,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            onPress={() => {
              haptics.selection();
              setActiveTab("my_bookings");
            }}
          >
            <AppText
              variant="labelLg"
              color={activeTab === "my_bookings" ? "primary" : "secondary"}
              weight={activeTab === "my_bookings" ? "bold" : "regular"}
            >
              نوبت‌های من ({bookings.length})
            </AppText>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.tabButton,
              activeTab === "waitlist" && styles.activeTabButton,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            onPress={() => {
              haptics.selection();
              setActiveTab("waitlist");
            }}
          >
            <AppText
              variant="labelLg"
              color={activeTab === "waitlist" ? "primary" : "secondary"}
              weight={activeTab === "waitlist" ? "bold" : "regular"}
            >
              لیست انتظار ({waitlists.length})
            </AppText>
          </Pressable>
        </View>

        {/* Active Hold Banner */}
        {activeHoldBooking && (
          <Card variant="outlined" style={styles.holdCard}>
            <AppText variant="headingSm" color="primary" style={{ marginBottom: theme.spacing.xs }}>
              ⏱ نوبت در انتظار پرداخت (انقضا: {Math.floor(holdSecondsLeft / 60)}:{(holdSecondsLeft % 60).toString().padStart(2, "0")})
            </AppText>
            <AppText variant="bodySm" color="secondary">
              شماره پیگیری: {activeHoldBooking.booking_number}
            </AppText>
            <Spacer size={8} />
            <Button
              title="پرداخت و نهایی‌سازی نوبت"
              onPress={() => initiatePaymentMutation.mutate(activeHoldBooking.booking_id)}
              loading={initiatePaymentMutation.isPending}
            />
          </Card>
        )}

        {/* TAB 1: Booking Flow */}
        {activeTab === "book" && (
          <View>
            <AppText variant="headingSm" color="primary">۱. انتخاب نوع خدمت</AppText>
            <Spacer size={8} />
            <View style={styles.servicesGrid}>
              {services.map((s) => {
                const isSelected = selectedService === s.service_type_key;
                return (
                  <Pressable
                    key={s.service_type_key}
                    style={({ pressed }) => [
                      styles.serviceCard,
                      isSelected && styles.selectedServiceCard,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                    onPress={() => {
                      haptics.selection();
                      setSelectedService(s.service_type_key);
                    }}
                  >
                    <AppText
                      variant="labelMd"
                      color={isSelected ? "primary" : "secondary"}
                      weight={isSelected ? "bold" : "medium"}
                    >
                      {s.title}
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      مدت خدمت: {s.duration_minutes} دقیقه | تعرفه: {s.price_amount_minor?.toLocaleString("fa-IR")} ریال
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {locations.length > 1 && (
              <>
                <Spacer size={16} />
                <AppText variant="headingSm" color="primary">۲. انتخاب مطب / مرکز درمانی</AppText>
                <Spacer size={8} />
                <View style={styles.servicesGrid}>
                  {locations.map((loc) => {
                    const isSelected = selectedLocationId === loc.location_id;
                    return (
                      <Pressable
                        key={loc.location_id}
                        style={({ pressed }) => [
                          styles.serviceCard,
                          isSelected && styles.selectedServiceCard,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                        onPress={() => {
                          haptics.selection();
                          setSelectedLocationId(loc.location_id);
                        }}
                      >
                        <AppText
                          variant="labelMd"
                          color={isSelected ? "primary" : "secondary"}
                          weight={isSelected ? "bold" : "medium"}
                        >
                          {loc.title}
                        </AppText>
                        <AppText variant="captionSm" color="tertiary">
                          {loc.address} ({loc.city})
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Spacer size={16} />
            <AppText variant="headingSm" color="primary">۳. انتخاب نوبت و زمان مشاوره</AppText>
            <Spacer size={8} />

            {availabilityQuery.isLoading ? (
              <LoadingState />
            ) : slots.length === 0 ? (
              <Card variant="default" padding="lg">
                <AppText color="secondary" align="center">
                  در حال حاضر نوبت آزادی برای این خدمت ثبت نشده است. می‌توانید درخواست خود را در لیست انتظار ثبت کنید.
                </AppText>
              </Card>
            ) : (
              <View style={styles.slotsGrid}>
                {slots.map((slot) => {
                  const isSelected = selectedSlot?.slot_id === slot.slot_id;
                  const startTime = new Date(slot.display_starts_at).toLocaleTimeString("fa-IR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const endTime = new Date(slot.display_ends_at).toLocaleTimeString("fa-IR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <Pressable
                      key={slot.slot_id}
                      style={({ pressed }) => [
                        styles.slotCard,
                        isSelected && styles.selectedSlotCard,
                        { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                      ]}
                      onPress={() => {
                        haptics.selection();
                        setSelectedSlot(slot);
                      }}
                      disabled={slot.remaining_capacity <= 0}
                    >
                      <AppText
                        variant="labelLg"
                        color={isSelected ? "primary" : "secondary"}
                        weight={isSelected ? "bold" : "medium"}
                      >
                        {startTime} - {endTime}
                      </AppText>
                      <AppText variant="captionSm" color="tertiary">
                        ظرفیت: {slot.remaining_capacity}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {selectedSlot && (
              <View style={{ marginTop: theme.spacing.md }}>
                <Button
                  title="تأیید و ایجاد رزرو موقت"
                  onPress={() => createHoldMutation.mutate(selectedSlot)}
                  loading={createHoldMutation.isPending}
                />
              </View>
            )}
          </View>
        )}

        {/* TAB 2: My Bookings */}
        {activeTab === "my_bookings" && (
          <View>
            {myBookingsQuery.isLoading ? (
              <LoadingState />
            ) : bookings.length === 0 ? (
              <Card variant="default" padding="lg">
                <AppText color="secondary" align="center">شما هنوز هیچ نوبتی ثبت نکرده‌اید.</AppText>
              </Card>
            ) : (
              bookings.map((b) => (
                <Card key={b.booking_id} variant="default" padding="md" style={{ marginBottom: theme.spacing.sm }}>
                  <View style={styles.bookingHeader}>
                    <AppText variant="labelLg" color="primary">کد نوبت: {b.booking_number}</AppText>
                    <Chip label={STATUS_LABELS[b.status] || b.status} />
                  </View>
                  <AppText variant="bodySm" color="secondary">خدمت: {b.service_type_key}</AppText>
                  <AppText variant="captionSm" color="tertiary">
                    تاریخ ثبت: {new Date(b.created_at).toLocaleDateString("fa-IR")}
                  </AppText>
                  {b.pricing_snapshot && (
                    <AppText variant="captionSm" color="tertiary">
                      مبلغ: {String((b.pricing_snapshot as any).final_amount_minor ?? 0)} ریال
                    </AppText>
                  )}
                  <Spacer size={8} />

                  {(b.status === "HELD" || b.status === "CONFIRMED") && (
                    <View style={styles.buttonRow}>
                      <Button
                        title="لغو نوبت"
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          Alert.alert("تأیید لغو", "آیا از لغو این نوبت اطمینان دارید؟", [
                            { text: "انصراف", style: "cancel" },
                            { text: "لغو نوبت", style: "destructive", onPress: () => cancelMutation.mutate(b.booking_id) },
                          ]);
                        }}
                        loading={cancelMutation.isPending}
                      />
                    </View>
                  )}
                </Card>
              ))
            )}
          </View>
        )}

        {/* TAB 3: Waitlist */}
        {activeTab === "waitlist" && (
          <View>
            <Card variant="default" padding="lg">
              <AppText variant="headingSm" color="primary">ثبت درخواست در لیست انتظار</AppText>
              <AppText variant="bodySm" color="secondary" style={{ marginTop: theme.spacing[2], marginBottom: theme.spacing.sm }}>
                اگر نوبت مورد نظر شما پر است، بازه زمانی خود را ثبت کنید تا در صورت انصراف یا باز شدن ظرفیت جدید، نوبت به شما اختصاص یابد.
              </AppText>

              <Input
                label="از تاریخ (YYYY-MM-DD)"
                value={waitlistFrom}
                onChangeText={setWaitlistFrom}
              />
              <Input
                label="تا تاریخ (YYYY-MM-DD)"
                value={waitlistTo}
                onChangeText={setWaitlistTo}
              />
              <Input
                label="توضیحات و زمان‌های ترجیحی"
                value={waitlistNotes}
                onChangeText={setWaitlistNotes}
              />
              <Spacer size={12} />
              <Button
                title="ثبت در لیست انتظار"
                onPress={() => joinWaitlistMutation.mutate()}
                loading={joinWaitlistMutation.isPending}
              />
            </Card>

            <Spacer size={16} />
            <AppText variant="headingSm" color="primary">درخواست‌های فعال شما در لیست انتظار</AppText>
            <Spacer size={8} />

            {waitlists.length === 0 ? (
              <Card variant="default" padding="lg">
                <AppText color="secondary" align="center">هیچ درخواستی در لیست انتظار ندارید.</AppText>
              </Card>
            ) : (
              waitlists.map((w: any) => (
                <Card key={w.waitlist_id} variant="default" padding="md" style={{ marginBottom: theme.spacing.sm }}>
                  <AppText variant="labelMd" color="primary">بازه: {w.preferred_date_from} الی {w.preferred_date_to}</AppText>
                  <AppText variant="captionMd" color="secondary">وضعیت: {w.status}</AppText>
                  {w.notes ? <AppText variant="captionSm" color="tertiary">یادداشت: {w.notes}</AppText> : null}
                  <Spacer size={8} />
                  <Button
                    title="انصراف از لیست انتظار"
                    variant="outline"
                    size="sm"
                    onPress={() => leaveWaitlistMutation.mutate(w.waitlist_id)}
                    loading={leaveWaitlistMutation.isPending}
                  />
                </Card>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    tabBar: {
      flexDirection: "row",
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.lg,
      padding: 4,
      marginBottom: theme.spacing.xs,
    },
    tabButton: {
      flex: 1,
      paddingVertical: theme.spacing.xs,
      alignItems: "center",
      borderRadius: theme.radius.md,
    },
    activeTabButton: {
      backgroundColor: theme.colors.background.surface,
    },
    holdCard: {
      backgroundColor: theme.colors.action.primaryFaint,
      borderColor: theme.colors.action.primary,
      padding: theme.spacing.md,
    },
    servicesGrid: {
      gap: theme.spacing.xs,
    },
    serviceCard: {
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
    },
    selectedServiceCard: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    slotsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    slotCard: {
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.sm,
      width: "48%",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
    },
    selectedSlotCard: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    bookingHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing[4],
    },
    buttonRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
  });
}
