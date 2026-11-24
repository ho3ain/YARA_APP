import React, { useState, useEffect } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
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

  // Dynamic Provider Services from Backend
  const servicesQuery = useQuery({
    queryKey: ["booking-provider-services", providerUserId],
    queryFn: () =>
      providerUserId
        ? bookingApi.getProviderServices(providerUserId)
        : Promise.resolve([]),
    enabled: Boolean(providerUserId),
  });

  // Dynamic Provider Locations from Backend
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
      <Header title="رزرو و مدیریت نوبت‌ها" />
      <ScrollView contentContainerStyle={styles.container}>
        {isOffline && (
          <Card style={styles.warningCard}>
            <AppText style={styles.warningText}>اتصال اینترنت برقرار نیست. لطفاً اتصال خود را بررسی کنید.</AppText>
          </Card>
        )}

        {error && (
          <ErrorState message={error} onRetry={() => setError(null)} />
        )}

        {feedback && (
          <Card style={styles.successCard}>
            <AppText style={styles.successText}>{feedback}</AppText>
          </Card>
        )}

        {/* Tab Switcher */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === "book" && styles.activeTabButton]}
            onPress={() => setActiveTab("book")}
          >
            <AppText variant="labelLg" style={activeTab === "book" ? styles.activeTabText : styles.tabText}>
              رزرو نوبت
            </AppText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === "my_bookings" && styles.activeTabButton]}
            onPress={() => setActiveTab("my_bookings")}
          >
            <AppText variant="labelLg" style={activeTab === "my_bookings" ? styles.activeTabText : styles.tabText}>
              نوبت‌های من ({bookings.length})
            </AppText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === "waitlist" && styles.activeTabButton]}
            onPress={() => setActiveTab("waitlist")}
          >
            <AppText variant="labelLg" style={activeTab === "waitlist" ? styles.activeTabText : styles.tabText}>
              لیست انتظار ({waitlists.length})
            </AppText>
          </TouchableOpacity>
        </View>

        {/* Active Hold Banner */}
        {activeHoldBooking && (
          <Card style={styles.holdCard}>
            <AppText variant="headingSm" style={styles.holdTitle}>
              ⏱ نوبت در انتظار پرداخت (انقضا: {Math.floor(holdSecondsLeft / 60)}:{(holdSecondsLeft % 60).toString().padStart(2, "0")})
            </AppText>
            <AppText variant="bodySm">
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
            <AppText variant="headingSm">۱. انتخاب نوع خدمت (دریافت زنده از سرور)</AppText>
            <Spacer size={8} />
            <View style={styles.servicesGrid}>
              {services.map((s) => (
                <TouchableOpacity
                  key={s.service_type_key}
                  style={[styles.serviceCard, selectedService === s.service_type_key && styles.selectedServiceCard]}
                  onPress={() => setSelectedService(s.service_type_key)}
                >
                  <AppText variant="labelMd" style={selectedService === s.service_type_key ? styles.selectedServiceText : undefined}>
                    {s.title}
                  </AppText>
                  <AppText variant="bodyXs" style={{ color: theme.colors.textMuted }}>
                    مدت خدمت: {s.duration_minutes} دقیقه | تعرفه: {s.price_amount_minor?.toLocaleString("fa-IR")} ریال
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>

            {locations.length > 1 && (
              <>
                <Spacer size={16} />
                <AppText variant="headingSm">۲. انتخاب مطب / مرکز درمانی</AppText>
                <Spacer size={8} />
                <View style={styles.servicesGrid}>
                  {locations.map((loc) => (
                    <TouchableOpacity
                      key={loc.location_id}
                      style={[styles.serviceCard, selectedLocationId === loc.location_id && styles.selectedServiceCard]}
                      onPress={() => setSelectedLocationId(loc.location_id)}
                    >
                      <AppText variant="labelMd" style={selectedLocationId === loc.location_id ? styles.selectedServiceText : undefined}>
                        {loc.title}
                      </AppText>
                      <AppText variant="bodyXs" style={{ color: theme.colors.textMuted }}>
                        {loc.address} ({loc.city})
                      </AppText>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <Spacer size={16} />
            <AppText variant="headingSm">
              {locations.length > 1 ? "۳." : "۲."} زمان‌های آزاد و قابل رزرو
            </AppText>
            <Spacer size={8} />

            {availabilityQuery.isLoading ? (
              <LoadingState />
            ) : slots.length === 0 ? (
              <Card style={styles.card}>
                <AppText style={{ textAlign: "center", marginBottom: 8 }}>
                  در حال حاضر اسلات آزادی برای این پزشک موجود نیست.
                </AppText>
                <Button
                  title="عضویت در لیست انتظار این پزشک"
                  onPress={() => setActiveTab("waitlist")}
                />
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
                    <TouchableOpacity
                      key={slot.slot_id}
                      style={[styles.slotCard, isSelected && styles.selectedSlotCard]}
                      onPress={() => setSelectedSlot(slot)}
                      disabled={slot.remaining_capacity <= 0}
                    >
                      <AppText variant="labelLg" style={isSelected ? styles.selectedSlotText : undefined}>
                        {startTime} - {endTime}
                      </AppText>
                      <AppText variant="bodyXs" style={{ color: theme.colors.textMuted }}>
                        ظرفیت: {slot.remaining_capacity}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {selectedSlot && (
              <View style={{ marginTop: 16 }}>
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
              <Card style={styles.card}>
                <AppText style={{ textAlign: "center" }}>شما هنوز هیچ نوبتی ثبت نکرده‌اید.</AppText>
              </Card>
            ) : (
              bookings.map((b) => (
                <Card key={b.booking_id} style={styles.card}>
                  <View style={styles.bookingHeader}>
                    <AppText variant="labelLg">کد نوبت: {b.booking_number}</AppText>
                    <Chip label={STATUS_LABELS[b.status] || b.status} />
                  </View>
                  <AppText variant="bodySm">خدمت: {b.service_type_key}</AppText>
                  <AppText variant="bodySm">
                    تاریخ ثبت: {new Date(b.created_at).toLocaleDateString("fa-IR")}
                  </AppText>
                  {b.pricing_snapshot && (
                    <AppText variant="bodySm">
                      مبلغ: {String((b.pricing_snapshot as any).final_amount_minor ?? 0)} ریال
                    </AppText>
                  )}
                  <Spacer size={8} />

                  {(b.status === "HELD" || b.status === "CONFIRMED") && (
                    <View style={styles.buttonRow}>
                      <Button
                        title="لغو نوبت"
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
            <Card style={styles.card}>
              <AppText variant="headingSm">ثبت درخواست در لیست انتظار</AppText>
              <AppText variant="bodySm" style={{ color: theme.colors.textMuted, marginBottom: 8 }}>
                اگر نوبت مورد نظر شما پر است، بازه زمانی خود را ثبت کنید تا در صورت انصراف یا باز شدن ظرفیت جدید، نوبت به شما اختصاص یابد.
              </AppText>

              <Input
                label="از تاریخ (YYYY-MM-DD)"
                value={waitlistFrom}
                onChangeText={setWaitlistFrom}
              />
              <Spacer size={8} />
              <Input
                label="تا تاریخ (YYYY-MM-DD)"
                value={waitlistTo}
                onChangeText={setWaitlistTo}
              />
              <Spacer size={8} />
              <Input
                label="توضیحات و زمان‌های ترجیحی (صبح / عصر)"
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
            <AppText variant="headingSm">درخواست‌های فعال شما در لیست انتظار</AppText>
            <Spacer size={8} />

            {waitlists.length === 0 ? (
              <Card style={styles.card}>
                <AppText style={{ textAlign: "center" }}>هیچ درخواستی در لیست انتظار ندارید.</AppText>
              </Card>
            ) : (
              waitlists.map((w: any) => (
                <Card key={w.waitlist_id} style={styles.card}>
                  <AppText variant="labelMd">بازه: {w.preferred_date_from} الی {w.preferred_date_to}</AppText>
                  <AppText variant="bodySm">وضعیت: {w.status}</AppText>
                  {w.notes ? <AppText variant="bodyXs">یادداشت: {w.notes}</AppText> : null}
                  <Spacer size={8} />
                  <Button
                    title="انصراف از لیست انتظار"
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
      padding: 16,
      gap: 12,
    },
    tabBar: {
      flexDirection: "row",
      backgroundColor: theme.colors.surfaceMuted,
      borderRadius: 8,
      padding: 4,
      marginBottom: 12,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 8,
      alignItems: "center",
      borderRadius: 6,
    },
    activeTabButton: {
      backgroundColor: theme.colors.surface,
    },
    tabText: {
      color: theme.colors.textMuted,
    },
    activeTabText: {
      color: theme.colors.primary,
      fontWeight: "700",
    },
    card: {
      marginBottom: 8,
      padding: 14,
    },
    warningCard: {
      backgroundColor: "#fff3cd",
      padding: 10,
    },
    warningText: {
      color: "#856404",
    },
    successCard: {
      backgroundColor: "#d4edda",
      padding: 10,
    },
    successText: {
      color: "#155724",
    },
    holdCard: {
      backgroundColor: "#e8f4fd",
      borderWidth: 1,
      borderColor: "#2196f3",
      padding: 12,
    },
    holdTitle: {
      color: "#0b5394",
      marginBottom: 4,
    },
    servicesGrid: {
      gap: 8,
    },
    serviceCard: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 8,
      padding: 12,
      backgroundColor: theme.colors.surface,
    },
    selectedServiceCard: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primaryLight ?? "#eef5ff",
    },
    selectedServiceText: {
      color: theme.colors.primary,
      fontWeight: "700",
    },
    slotsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    slotCard: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 8,
      padding: 10,
      width: "48%",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
    },
    selectedSlotCard: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primaryLight ?? "#eef5ff",
    },
    selectedSlotText: {
      color: theme.colors.primary,
      fontWeight: "700",
    },
    bookingHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    buttonRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
      marginTop: 8,
    },
  });
}
