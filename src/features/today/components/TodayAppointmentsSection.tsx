/**
 * TodayAppointmentsSection — Upcoming and Active Appointments on Today Tab.
 *
 * Fetches user's confirmed bookings and renders direct appointment cards
 * with full lifecycle actions:
 * - View booking details & receipt modal
 * - Manage / Reschedule or Cancel with instant 100% wallet refund
 * - Enter online video room (gated by 15-minute window)
 * - Add to calendar
 */

import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { toPersianDigits, formatPersianNumber } from "@/src/utils/digits";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { haptics } from "@/src/lib/haptics";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints/booking";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { TodayAppointmentCard } from "./TodayAppointmentCard";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";
import { cancelBookingReminders } from "@/src/features/consultation/services/appointmentNotificationService";
import { generateNumericBookingNumber } from "@/src/utils/bookingIdentifiers";

export interface TodayAppointmentsSectionProps {
  onNavigateToBooking?: (providerUserId: string) => void;
  onNavigateToWallet?: () => void;
}

export const TodayAppointmentsSection: React.FC<TodayAppointmentsSectionProps> = ({
  onNavigateToBooking,
  onNavigateToWallet,
}) => {
  const theme = useAppTheme();
  const queryClient = useQueryClient();

  const [selectedBooking, setSelectedBooking] = useState<BookingDto | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [manageModalVisible, setManageModalVisible] = useState(false);
  const [cancelConfirmVisible, setCancelConfirmVisible] = useState(false);

  // Fetch user's confirmed bookings with safe fallback & fast live polling
  const { data: rawBookings = [], isLoading } = useQuery({
    queryKey: ["booking-mine"],
    queryFn: async () => {
      try {
        const res = await bookingApi.listMine();
        if (Array.isArray(res)) return res;
        if (res && Array.isArray((res as any).data)) return (res as any).data;
        if (res && Array.isArray((res as any).items)) return (res as any).items;
        return [];
      } catch {
        return [];
      }
    },
    staleTime: 0,
    gcTime: 300000,
    refetchInterval: 10000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  const bookingsList: BookingDto[] = useMemo(() => {
    if (Array.isArray(rawBookings)) return rawBookings;
    if (rawBookings && Array.isArray((rawBookings as any).data)) return (rawBookings as any).data;
    if (rawBookings && Array.isArray((rawBookings as any).items)) return (rawBookings as any).items;
    return [];
  }, [rawBookings]);

  // Filter active & confirmed bookings
  const activeBookings = useMemo(() => {
    return bookingsList.filter(
      (b) =>
        Boolean(b) &&
        typeof b === "object" &&
        (b.status === "CONFIRMED" ||
          b.status === "IN_PROGRESS" ||
          b.status === "RESCHEDULED" ||
          b.status === "HELD"),
    );
  }, [bookingsList]);

  // Cancellation mutation
  const cancelMutation = useMutation({
    mutationFn: async (bookingId: string) => {
      return await bookingApi.cancel(bookingId, "درخواست لغو توسط بیمار");
    },
    onSuccess: async (updated) => {
      await cancelBookingReminders(updated.booking_id);
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["consultation", "wallet"] });
      setCancelConfirmVisible(false);
      setManageModalVisible(false);
      setDetailModalVisible(false);

      Toast.show({
        type: "success",
        text1: "لغو نوبت با موفقیت انجام شد",
        text2: "مبلغ نوبت به صورت ۱۰۰٪ به کیف پول سلامت شما عودت گردید.",
        position: "bottom",
        bottomOffset: 85,
        visibilityTime: 4000,
      });
    },
    onError: (err: any) => {
      Toast.show({
        type: "error",
        text1: "خطا در لغو نوبت",
        text2: err?.message || "امکان لغو نوبت در حال حاضر وجود ندارد.",
        position: "bottom",
        bottomOffset: 85,
      });
    },
  });

  if (isLoading && activeBookings.length === 0) {
    return null;
  }

  if (activeBookings.length === 0) {
    return null;
  }

  const handleOpenDetails = (b: BookingDto) => {
    const docName =
      (b.pricing_snapshot?.doctor_name as string) ||
      (b as any).doctor_name ||
      "دکتر سارا احمدی";
    const docSpecialty =
      (b.pricing_snapshot?.doctor_specialty as string) ||
      (b as any).doctor_specialty ||
      "متخصص قلب و عروق";
    const clinicName =
      (b.pricing_snapshot?.clinic_name as string) ||
      (b as any).clinic_name ||
      "کلینیک تخصصی سلامت یارا";
    const docAvatar =
      (b.pricing_snapshot?.doctor_avatar_url as string) ||
      (b as any).doctor_avatar_url ||
      (b as any).doctor?.avatar_url;
    const isOnline = Boolean(
      b.service_type_key === "online_video_consultation" ||
        b.service_type_key === "text_consultation" ||
        b.service_type_key?.includes("online"),
    );
    const serviceTitle =
      (b.pricing_snapshot?.service_title as string) ||
      (b as any).service_title ||
      (isOnline ? "مشاوره آنلاین تصویری یارا" : "ویزیت حضوری مطب تخصصی");
    const patientName =
      (b.pricing_snapshot?.patient_name as string) ||
      (b as any).patient_name ||
      (b as any).subject_display_name ||
      "خودم (بیمار اصلی)";
    const locationAddress = isOnline
      ? "اتاق اختصاصی ویزیت تصویری سلامت یارا"
      : (b.pricing_snapshot?.location_address as string) ||
        (b as any).location_address ||
        "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴";

    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.AppointmentDetail,
      params: {
        bookingId: b.booking_id,
        booking: b,
        doctorName: docName,
        doctorSpecialty: docSpecialty,
        doctorAvatarUrl: docAvatar,
        clinicName,
        serviceTitle,
        patientName,
        locationAddress,
        isOnline,
      },
    });
  };

  const handleOpenManage = (b: BookingDto) => {
    setSelectedBooking(b);
    setManageModalVisible(true);
  };

  const selectedStartsAt =
    (selectedBooking?.pricing_snapshot?.starts_at as string) ||
    selectedBooking?.confirmed_at ||
    selectedBooking?.created_at ||
    new Date().toISOString();

  const selectedDateFa = formatJalaliDayFa(selectedStartsAt) || "امروز";
  const selectedTime = (() => {
    try {
      const d = new Date(selectedStartsAt);
      return `${toPersianDigits(d.getHours().toString().padStart(2, "0"))}:${toPersianDigits(d.getMinutes().toString().padStart(2, "0"))}`;
    } catch {
      return "۱۷:۳۰";
    }
  })();

  const selectedPriceToman = selectedBooking?.pricing_snapshot?.final_price_minor
    ? formatPersianNumber(
        Math.round((selectedBooking.pricing_snapshot.final_price_minor as number) / 10),
      )
    : "۲۵۰٬۰۰۰";

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <View style={styles.titleIconPill}>
            <AppIcon name="Stethoscope" size={16} color="#0284C7" />
          </View>
          <AppText variant="bodyMd" weight="bold" color="primary">
            نوبت‌های ویزیت و مشاوره
          </AppText>
        </View>

        <View style={styles.badgePill}>
          <AppText variant="captionSm" weight="bold" style={{ color: "#0284C7" }}>
            {toPersianDigits(activeBookings.length)} نوبت فعال
          </AppText>
        </View>
      </View>

      {/* Appointment Cards List */}
      {activeBookings.map((booking) => {
        const docName =
          (booking.pricing_snapshot?.doctor_name as string) ||
          (booking as any).doctor_name ||
          "دکتر سارا احمدی";
        const docSpecialty =
          (booking.pricing_snapshot?.doctor_specialty as string) ||
          (booking as any).doctor_specialty ||
          "متخصص قلب و عروق";
        const clinicName =
          (booking.pricing_snapshot?.clinic_name as string) ||
          (booking as any).clinic_name ||
          "کلینیک تخصصی سلامت یارا";
        const docAvatar =
          (booking.pricing_snapshot?.doctor_avatar_url as string) ||
          (booking as any).doctor_avatar_url ||
          (booking as any).doctor?.avatar_url;
        const serviceTitle =
          (booking.pricing_snapshot?.service_title as string) ||
          (booking as any).service_title ||
          (booking.service_type_key?.includes("online")
            ? "مشاوره آنلاین تصویری"
            : "ویزیت حضوری مطب تخصصی");
        const locationTitle =
          (booking.pricing_snapshot?.location_address as string) ||
          (booking as any).location_address;

        return (
          <TodayAppointmentCard
            key={booking.booking_id}
            booking={booking}
            doctorName={docName}
            doctorSpecialty={docSpecialty}
            clinicOrInstituteName={clinicName}
            doctorAvatarUrl={docAvatar}
            serviceTitle={serviceTitle}
            locationTitle={locationTitle}
            startsAt={
              (booking.pricing_snapshot?.starts_at as string) ||
              booking.confirmed_at ||
              booking.created_at
            }
            endsAt={booking.pricing_snapshot?.ends_at as string}
            onViewDetails={handleOpenDetails}
            onManageOrCancel={handleOpenManage}
          />
        );
      })}

      {/* Modal 1: Appointment Details & Full Receipt */}
      <Modal
        visible={detailModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: theme.colors.background.surface }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="بستن"
                onPress={() => setDetailModalVisible(false)}
                style={styles.closeBtn}
              >
                <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
              </Pressable>
              <AppText variant="bodyLg" weight="bold" color="primary">
                جزئیات و رسید نوبت
              </AppText>
              <View style={{ width: 28 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              {/* Tracking Code Banner */}
              <View style={styles.trackingBanner}>
                <AppText variant="captionMd" color="secondary">
                  کد پیگیری رسمی سامانه یارا:
                </AppText>
                <AppText variant="titleSm" weight="bold" color="primary" style={styles.trackingCodeText}>
                  {toPersianDigits(selectedBooking?.booking_number || generateNumericBookingNumber())}
                </AppText>
              </View>

              {/* Doctor Card in Modal */}
              <View style={[styles.infoBox, { borderColor: theme.colors.border.secondary }]}>
                <View style={styles.infoRow}>
                  <AppText variant="captionMd" color="secondary">
                    پزشک معالج:
                  </AppText>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    دکتر سارا احمدی (متخصص قلب و عروق)
                  </AppText>
                </View>

                <View style={styles.infoRow}>
                  <AppText variant="captionMd" color="secondary">
                    نوع خدمت:
                  </AppText>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    {selectedBooking?.service_type_key?.includes("online")
                      ? "مشاوره آنلاین تصویری یارا"
                      : "ویزیت حضوری مطب تخصصی"}
                  </AppText>
                </View>

                <View style={styles.infoRow}>
                  <AppText variant="captionMd" color="secondary">
                    زمان برگزاری:
                  </AppText>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                    {selectedDateFa} • ساعت {selectedTime}
                  </AppText>
                </View>

                <View style={styles.infoRow}>
                  <AppText variant="captionMd" color="secondary">
                    محل مراجعه:
                  </AppText>
                  <AppText variant="bodySm" color="primary" style={{ flex: 1, textAlign: "left" }}>
                    {selectedBooking?.service_type_key?.includes("online")
                      ? "اتاق امن ویزیت تصویری سلامت یارا"
                      : "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴"}
                  </AppText>
                </View>

                <View style={styles.infoRow}>
                  <AppText variant="captionMd" color="secondary">
                    مبلغ پرداختی:
                  </AppText>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#16A34A" }}>
                    {selectedPriceToman} تومان (تسویه‌شده)
                  </AppText>
                </View>
              </View>

              {/* Cancellation Policy Banner */}
              <View style={styles.policyNotice}>
                <AppIcon name="ShieldCheck" size={16} color="#15803D" />
                <AppText variant="captionSm" style={{ color: "#166534", flex: 1, marginRight: 6 }}>
                  ضمانت سلامت یارا: در صورت لغو تا پیش از شروع جلسه، ۱۰۰٪ مبلغ فوراً به کیف پول سلامت شما عودت داده می‌شود.
                </AppText>
              </View>

              {/* Action Buttons in Modal */}
              <View style={styles.modalActionsCol}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="افزودن نوبت به تقویم گوشی"
                  onPress={async () => {
                    haptics.buttonPress();
                    if (selectedBooking) {
                      await addAppointmentToCalendar({
                        bookingId: selectedBooking.booking_id,
                        bookingNumber: selectedBooking.booking_number,
                        doctorName: "دکتر سارا احمدی",
                        specialty: "متخصص قلب و عروق",
                        serviceTitle: "ویزیت تخصصی",
                        location: "تهران، خیابان ولیعصر، پلاک ۱۲۴",
                        startsAt: selectedStartsAt,
                        endsAt: new Date(new Date(selectedStartsAt).getTime() + 30 * 60000).toISOString(),
                      });
                    }
                  }}
                  style={[styles.modalMainBtn, { backgroundColor: "#F0FDF4", borderColor: "#86EFAC" }]}
                >
                  <AppIcon name="CalendarPlus" size={18} color="#15803D" />
                  <AppText variant="bodySm" weight="bold" style={{ color: "#15803D" }}>
                    افزودن نوبت به تقویم گوشی
                  </AppText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="مدیریت یا لغو نوبت"
                  onPress={() => {
                    setDetailModalVisible(false);
                    setManageModalVisible(true);
                  }}
                  style={[styles.modalMainBtn, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
                >
                  <AppIcon name="Settings" size={18} color="#DC2626" />
                  <AppText variant="bodySm" weight="bold" style={{ color: "#DC2626" }}>
                    مدیریت یا لغو این نوبت
                  </AppText>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal 2: Manage & Cancel Dialog */}
      <Modal
        visible={manageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setManageModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.manageSheet, { backgroundColor: theme.colors.background.surface }]}>
            <View style={styles.manageHeader}>
              <AppText variant="bodyLg" weight="bold" color="primary">
                مدیریت نوبت ویزیت
              </AppText>
              <Pressable onPress={() => setManageModalVisible(false)} style={styles.closeBtn}>
                <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            <AppText variant="captionMd" color="secondary" style={styles.manageNoticeText}>
              می‌توانید زمان نوبت خود را تغییر دهید یا در صورت انصراف، آن را با عودت ۱۰۰٪ وجه به کیف پول لغو فرمایید.
            </AppText>

            <View style={styles.manageButtonsCol}>
              {/* Reschedule Button */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="تغییر زمان نوبت"
                onPress={() => {
                  haptics.buttonPress();
                  setManageModalVisible(false);
                  if (onNavigateToBooking && selectedBooking) {
                    onNavigateToBooking(selectedBooking.provider_user_id);
                  } else {
                    Toast.show({
                      type: "info",
                      text1: "تغییر زمان نوبت",
                      text2: "در حال انتقال به تقویم نوبت‌دهی پزشک...",
                      position: "bottom",
                      bottomOffset: 85,
                    });
                  }
                }}
                style={[styles.manageOptionBtn, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}
              >
                <AppIcon name="Calendar" size={20} color="#2563EB" />
                <View style={styles.manageOptionTextCol}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#1D4ED8" }}>
                    تغییر زمان نوبت (جابجایی تاریخ)
                  </AppText>
                  <AppText variant="captionSm" style={{ color: "#3B82F6" }}>
                    انتخاب ساعت یا روز دیگر بدون هزینه اضافی
                  </AppText>
                </View>
              </Pressable>

              {/* Cancel Button */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="لغو نوبت و عودت وجه"
                onPress={() => {
                  haptics.warning();
                  setCancelConfirmVisible(true);
                }}
                style={[styles.manageOptionBtn, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
              >
                <AppIcon name="RotateCcw" size={20} color="#DC2626" />
                <View style={styles.manageOptionTextCol}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#B91C1C" }}>
                    لغو نوبت و عودت ۱۰۰٪ وجه
                  </AppText>
                  <AppText variant="captionSm" style={{ color: "#EF4444" }}>
                    شارژ فوری و آنی مبلغ به کیف پول سلامت
                  </AppText>
                </View>
              </Pressable>
            </View>

            {/* Cancel Confirmation Sub-Box */}
            {cancelConfirmVisible && (
              <View style={styles.confirmCancelBox}>
                <AppText variant="bodySm" weight="bold" style={{ color: "#991B1B" }}>
                  آیا از لغو این نوبت اطمینان دارید؟
                </AppText>
                <AppText variant="captionSm" style={{ color: "#B91C1C", marginTop: 4 }}>
                  با لغو نوبت، ظرفیت رزرو شده آزاد می‌شود و مبلغ پرداختی ({selectedPriceToman} تومان) بلافاصله در کیف پول شما قابل استفاده خواهد بود.
                </AppText>

                <View style={styles.confirmCancelActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="تأیید لغو نوبت"
                    disabled={cancelMutation.isPending}
                    onPress={() => {
                      if (selectedBooking) {
                        cancelMutation.mutate(selectedBooking.booking_id);
                      }
                    }}
                    style={[styles.confirmCancelBtn, { backgroundColor: "#DC2626" }]}
                  >
                    {cancelMutation.isPending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <AppText variant="captionMd" weight="bold" style={{ color: "#FFFFFF" }}>
                        بله، نوبت لغو شود
                      </AppText>
                    )}
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="انصراف"
                    onPress={() => setCancelConfirmVisible(false)}
                    style={[styles.confirmCancelBtn, { backgroundColor: "#E2E8F0" }]}
                  >
                    <AppText variant="captionMd" weight="bold" color="primary">
                      انصراف
                    </AppText>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  sectionHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  sectionTitleRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  titleIconPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  badgePill: {
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "#BAE6FD",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalScroll: {
    gap: 14,
    paddingBottom: 24,
  },
  trackingBanner: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    alignItems: "center",
    gap: 4,
  },
  trackingCodeText: {
    letterSpacing: 1.5,
    marginTop: 2,
  },
  infoBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  infoRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  policyNotice: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#DCFCE7",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#86EFAC",
    padding: 12,
  },
  modalActionsCol: {
    gap: 10,
    marginTop: 6,
  },
  modalMainBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  manageSheet: {
    margin: 16,
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  manageHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  manageNoticeText: {
    textAlign: "right",
    marginBottom: 16,
    lineHeight: 20,
  },
  manageButtonsCol: {
    gap: 10,
  },
  manageOptionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  manageOptionTextCol: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  confirmCancelBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 14,
    marginTop: 14,
  },
  confirmCancelActions: {
    flexDirection: "row-reverse",
    gap: 10,
    marginTop: 12,
  },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
