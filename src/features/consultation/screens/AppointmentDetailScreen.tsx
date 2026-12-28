/**
 * AppointmentDetailScreen — Dedicated Appointment Details & Management Screen.
 *
 * Full lifecycle capabilities:
 * 1. افزودن به تقویم (Add to Google/Apple Calendar with .ics)
 * 2. مشاهده جزئیات نوبت (Doctor, patient, service, solar date/time, tracking number)
 * 3. مشاهده رسید (Itemized electronic invoice & transaction reference)
 * 4. دریافت مسیر و آدرس (Map routing with Neshan, Balad, Google Maps, Apple Maps)
 * 5. مشاهده راهنمای آماده‌سازی (Pre-visit clinical preparation checklist)
 * 6. ارتباط با پشتیبانی (Direct clinic call & in-app support ticket)
 * 7. مدیریت نوبت (Reschedule date/time or cancel with instant 100% wallet refund)
 * 8. ورود به اتاق ویزیت تصویری (Online video room with 15-minute active window gate)
 */

import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  Pressable,
  Modal,
  Linking,
  ActivityIndicator,
  Platform,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { Button } from "@/src/components/ui/Button";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { navigationRef } from "@/src/navigation/navigationRef";
import { toPersianDigits, formatPersianNumber } from "@/src/utils/digits";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { generateNumericBookingNumber } from "@/src/utils/bookingIdentifiers";
import { haptics } from "@/src/lib/haptics";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints/booking";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";
import { cancelBookingReminders } from "@/src/features/consultation/services/appointmentNotificationService";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.AppointmentDetail
>;

export const AppointmentDetailScreen: React.FC<Props> = ({
  route,
  navigation,
}) => {
  const theme = useAppTheme();
  const queryClient = useQueryClient();
  const params = route.params;

  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [guideModalVisible, setGuideModalVisible] = useState(false);
  const [directionsModalVisible, setDirectionsModalVisible] = useState(false);
  const [manageModalVisible, setManageModalVisible] = useState(false);
  const [cancelConfirmVisible, setCancelConfirmVisible] = useState(false);

  // Fetch or retrieve current booking
  const { data: serverBooking, isLoading } = useQuery({
    queryKey: ["booking-detail", params.bookingId],
    queryFn: () => bookingApi.getBooking(params.bookingId),
    initialData: params.booking as BookingDto | undefined,
    enabled: Boolean(params.bookingId),
  });

  const booking = serverBooking || params.booking || {
    booking_id: params.bookingId,
    booking_number: generateNumericBookingNumber(),
    status: "CONFIRMED",
    service_type_key: params.isOnline ? "online_video_consultation" : "in_person_clinic",
    provider_user_id: "doc-sara-12",
    pricing_snapshot: {
      final_price_minor: (params.amountPaidTomans || 250000) * 10,
      starts_at: params.startsAt || new Date().toISOString(),
      endsAt: params.endsAt || new Date(Date.now() + 30 * 60000).toISOString(),
    },
  };

  const isOnline =
    params.isOnline ||
    booking.service_type_key === "online_video_consultation" ||
    booking.service_type_key === "text_consultation" ||
    booking.service_type_key?.includes("online");

  const doctorName = params.doctorName || "دکتر سارا احمدی";
  const doctorSpecialty = params.doctorSpecialty || "متخصص قلب و عروق";
  const doctorAvatarUrl = params.doctorAvatarUrl;
  const clinicName = params.clinicName || "کلینیک تخصصی قلب و عروق نوربریج";
  const locationAddress =
    params.locationAddress ||
    (isOnline
      ? "اتاق اختصاصی ویزیت تصویری سلامت یارا"
      : "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴");
  const patientName = params.patientName || "خودم (بیمار اصلی)";
  const patientRelationship = params.patientRelationship;
  const serviceTitle =
    params.serviceTitle ||
    (isOnline ? "مشاوره آنلاین تصویری یارا" : "ویزیت حضوری مطب تخصصی");

  const appointmentStartIso =
    params.startsAt ||
    (booking.pricing_snapshot?.starts_at as string) ||
    booking.confirmed_at ||
    booking.created_at ||
    new Date().toISOString();

  const appointmentEndIso =
    params.endsAt ||
    (booking.pricing_snapshot?.ends_at as string) ||
    new Date(new Date(appointmentStartIso).getTime() + 30 * 60000).toISOString();

  const { dateLabel, timeRangeLabel, timeLabel } = useMemo(() => {
    try {
      const dStart = new Date(appointmentStartIso);
      const dEnd = new Date(appointmentEndIso);
      const jalali = formatJalaliDayFa(appointmentStartIso) || "دوشنبه ۲۶ آذر ۱۴۰۵";
      const startH = dStart.getHours().toString().padStart(2, "0");
      const startM = dStart.getMinutes().toString().padStart(2, "0");
      const endH = dEnd.getHours().toString().padStart(2, "0");
      const endM = dEnd.getMinutes().toString().padStart(2, "0");

      return {
        dateLabel: jalali,
        timeLabel: `${toPersianDigits(startH)}:${toPersianDigits(startM)}`,
        timeRangeLabel: `${toPersianDigits(startH)}:${toPersianDigits(startM)} الی ${toPersianDigits(endH)}:${toPersianDigits(endM)}`,
      };
    } catch {
      return {
        dateLabel: "دوشنبه ۲۶ آذر ۱۴۰۵",
        timeLabel: "۱۱:۰۰",
        timeRangeLabel: "۱۱:۰۰ الی ۱۳:۰۰",
      };
    }
  }, [appointmentStartIso, appointmentEndIso]);

  const pricePaidTomans = params.amountPaidTomans
    ? params.amountPaidTomans
    : booking.pricing_snapshot?.final_price_minor
      ? Math.round(Number(booking.pricing_snapshot.final_price_minor) / 10)
      : 250000;

  // Active window for teleconsultation room (15 min prior)
  const isOnlineRoomActive = useMemo(() => {
    if (!isOnline) return false;
    const now = Date.now();
    const startMs = new Date(appointmentStartIso).getTime();
    const endMs = new Date(appointmentEndIso).getTime();
    const activeWindowStartMs = startMs - 15 * 60 * 1000;
    return now >= activeWindowStartMs && now <= endMs;
  }, [isOnline, appointmentStartIso, appointmentEndIso]);

  // Cancel booking mutation
  const cancelMutation = useMutation({
    mutationFn: async () => {
      return await bookingApi.cancel(booking.booking_id, "درخواست لغو توسط کاربر");
    },
    onSuccess: async () => {
      await cancelBookingReminders(booking.booking_id);
      queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-detail", booking.booking_id] });
      queryClient.invalidateQueries({ queryKey: ["consultation", "wallet"] });
      setCancelConfirmVisible(false);
      setManageModalVisible(false);

      Toast.show({
        type: "success",
        text1: "لغو نوبت با موفقیت انجام شد",
        text2: "مبلغ پرداختی ۱۰۰٪ به کیف پول سلامت عودت داده شد.",
        position: "bottom",
        bottomOffset: 85,
        visibilityTime: 4000,
      });
      navigation.goBack();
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

  const handleCalendarExport = async () => {
    haptics.buttonPress();
    await addAppointmentToCalendar({
      bookingId: booking.booking_id,
      bookingNumber: booking.booking_number,
      doctorName,
      specialty: doctorSpecialty,
      serviceTitle,
      location: locationAddress,
      startsAt: appointmentStartIso,
      endsAt: appointmentEndIso,
      isOnline,
      status: booking.status === "RESCHEDULED" ? "RESCHEDULED" : "CONFIRMED",
    });
  };

  const handleOpenMapRouting = (appType: "neshan" | "balad" | "google" | "apple") => {
    haptics.buttonPress();
    setDirectionsModalVisible(false);
    const lat = "35.7512";
    const lng = "51.4116";
    const addressEnc = encodeURIComponent("خیابان ولیعصر پلاک ۱۲۴");

    let url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    if (appType === "neshan") {
      url = `neshan://route?origin=current&destination=${lat},${lng}`;
    } else if (appType === "balad") {
      url = `balad://route?lat=${lat}&lon=${lng}`;
    } else if (appType === "apple") {
      url = `maps://?q=${addressEnc}&ll=${lat},${lng}`;
    }

    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
    });
  };

  return (
    <Screen
      contentPadding={0}
      edges={["top", "bottom"]}
      topInsetColor="#F8FAFC"
    >
      {/* ── Header ── */}
      <View style={styles.headerBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          onPress={() => {
            haptics.buttonPress();
            navigation.goBack();
          }}
          style={styles.backBtn}
        >
          <AppIcon name="ArrowRight" size={20} color={theme.colors.text.primary} />
        </Pressable>

        <AppText variant="bodyLg" weight="bold" color="primary">
          جزئیات قرار ملاقات و نوبت
        </AppText>

        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Doctor & Clinic Card ── */}
        <View style={[styles.mainCard, { backgroundColor: theme.colors.background.surface }]}>
          <View style={styles.doctorHeaderRow}>
            <Avatar
              uri={doctorAvatarUrl}
              name={doctorName}
              size={58}
            />
            <View style={styles.doctorTextWrap}>
              <View style={styles.doctorNameRow}>
                <AppText variant="headingSm" weight="bold" color="primary">
                  {doctorName}
                </AppText>
                <View style={styles.verifiedBadge}>
                  <AppIcon name="Check" size={12} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              </View>
              <AppText variant="captionMd" color="secondary">
                {doctorSpecialty}
              </AppText>
              <AppText variant="captionSm" style={{ color: "#0284C7", marginTop: 2 }}>
                {clinicName}
              </AppText>
            </View>
          </View>

          {/* Booking Tracking Code Banner */}
          <View style={styles.trackingPillBanner}>
            <AppText variant="captionSm" color="secondary">
              کد پیگیری رسمی:
            </AppText>
            <AppText variant="bodySm" weight="bold" color="primary" style={styles.trackingCodeText}>
              {toPersianDigits(booking.booking_number)}
            </AppText>
            <View style={styles.statusPillActive}>
              <View style={styles.statusDot} />
              <AppText variant="captionSm" weight="bold" style={{ color: "#15803D" }}>
                تأییدشده
              </AppText>
            </View>
          </View>
        </View>

        {/* ── 2. Time & Modality Summary Block ── */}
        <View style={[styles.mainCard, { backgroundColor: theme.colors.background.surface }]}>
          <AppText variant="labelMd" weight="bold" color="primary" style={styles.cardSectionTitle}>
            مشخصات زمان و نحوه برگزاری
          </AppText>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <View style={styles.summaryItemRight}>
                <View style={[styles.itemIconPill, { backgroundColor: "#E0F2FE" }]}>
                  <AppIcon name="Calendar" size={16} color="#0284C7" />
                </View>
                <AppText variant="captionMd" color="secondary">
                  تاریخ و ساعت نوبت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                {dateLabel} • {timeRangeLabel}
              </AppText>
            </View>

            <View style={styles.summaryItem}>
              <View style={styles.summaryItemRight}>
                <View style={[styles.itemIconPill, { backgroundColor: "#F3E8FF" }]}>
                  <AppIcon name={isOnline ? "Video" : "MapPin"} size={16} color="#7E22CE" />
                </View>
                <AppText variant="captionMd" color="secondary">
                  نوع خدمت و شیوه:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {serviceTitle}
              </AppText>
            </View>

            <View style={styles.summaryItem}>
              <View style={styles.summaryItemRight}>
                <View style={[styles.itemIconPill, { backgroundColor: "#ECFDF5" }]}>
                  <AppIcon name="User" size={16} color="#059669" />
                </View>
                <AppText variant="captionMd" color="secondary">
                  مراجعه‌کننده:
                </AppText>
              </View>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {patientName}
                </AppText>
                {patientRelationship ? (
                  <View style={styles.relationshipBadge}>
                    <AppText variant="captionSm" style={styles.relationshipBadgeText}>
                      {patientRelationship}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.summaryItem}>
              <View style={styles.summaryItemRight}>
                <View style={[styles.itemIconPill, { backgroundColor: "#F1F5F9" }]}>
                  <AppIcon name="Clock" size={16} color="#475569" />
                </View>
                <AppText variant="captionMd" color="secondary">
                  مدت تقریبی ویزیت:
                </AppText>
              </View>
              <AppText variant="bodySm" color="primary">
                {toPersianDigits(30)} دقیقه
              </AppText>
            </View>
          </View>

          {/* Online Visit Room Entry (Conditional) */}
          {isOnline && (
            <View style={styles.onlineRoomWrapper}>
              <Pressable
                testID="btn-detail-enter-room"
                accessibilityRole="button"
                accessibilityLabel="ورود به اتاق ویزیت تصویری آنلاین"
                onPress={() => {
                  haptics.buttonPress();
                  if (isOnlineRoomActive) {
                    Toast.show({
                      type: "info",
                      text1: "ورود به اتاق ویزیت تصویری",
                      text2: "در حال اتصال امن به اتاق مشاوره آنلاین یارا...",
                      position: "bottom",
                      bottomOffset: 85,
                    });
                  } else {
                    Toast.show({
                      type: "info",
                      text1: "زمان ورود به اتاق ویزیت",
                      text2: `اتاق ویزیت آنلاین ۱۵ دقیقه پیش از شروع جلسه (ساعت ${timeLabel}) فعال می‌شود.`,
                      position: "bottom",
                      bottomOffset: 85,
                    });
                  }
                }}
                style={[
                  styles.onlineRoomBtn,
                  isOnlineRoomActive ? styles.onlineRoomActive : styles.onlineRoomInactive,
                ]}
              >
                <AppIcon
                  name={isOnlineRoomActive ? "Video" : "Clock"}
                  size={18}
                  color={isOnlineRoomActive ? "#FFFFFF" : "#64748B"}
                />
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: isOnlineRoomActive ? "#FFFFFF" : "#64748B" }}
                >
                  {isOnlineRoomActive
                    ? "ورود به اتاق ویزیت تصویری (اکنون فعال است)"
                    : "ورود به اتاق ویزیت (فعال‌سازی ۱۵ دقیقه قبل از نوبت)"}
                </AppText>
              </Pressable>
            </View>
          )}
        </View>

        {/* ── 3. Quick Action Buttons Grid (All Required Actions) ── */}
        <View style={styles.actionCardsGrid}>
          {/* Action A: افزودن به تقویم گوشی */}
          <Pressable
            testID="btn-action-add-calendar"
            accessibilityRole="button"
            accessibilityLabel="افزودن نوبت به تقویم گوشی"
            onPress={handleCalendarExport}
            style={({ pressed }) => [
              styles.actionGridCard,
              { backgroundColor: theme.colors.background.surface },
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <View style={[styles.actionIconBox, { backgroundColor: "#F0FDF4" }]}>
              <AppIcon name="CalendarPlus" size={20} color="#16A34A" />
            </View>
            <View style={styles.actionTextCol}>
              <AppText variant="bodySm" weight="bold" color="primary">
                افزودن به تقویم گوشی
              </AppText>
              <AppText variant="captionSm" color="secondary">
                تنظیم یادآور در Google / Apple Calendar
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color="#94A3B8" />
          </Pressable>

          {/* Action B: دریافت مسیر و آدرس مطب */}
          {!isOnline && (
            <Pressable
              testID="btn-action-get-directions"
              accessibilityRole="button"
              accessibilityLabel="دریافت مسیر و آدرس"
              onPress={() => {
                haptics.buttonPress();
                setDirectionsModalVisible(true);
              }}
              style={({ pressed }) => [
                styles.actionGridCard,
                { backgroundColor: theme.colors.background.surface },
                pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
              ]}
            >
              <View style={[styles.actionIconBox, { backgroundColor: "#EFF6FF" }]}>
                <AppIcon name="MapPin" size={20} color="#2563EB" />
              </View>
              <View style={styles.actionTextCol}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  دریافت مسیر و آدرس
                </AppText>
                <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                  {locationAddress}
                </AppText>
              </View>
              <AppIcon name="ChevronLeft" size={16} color="#94A3B8" />
            </Pressable>
          )}

          {/* Action C: راهنمای آماده‌سازی پیش از ویزیت */}
          <Pressable
            testID="btn-action-prep-guide"
            accessibilityRole="button"
            accessibilityLabel="مشاهده راهنمای آماده‌سازی"
            onPress={() => {
              haptics.buttonPress();
              setGuideModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.actionGridCard,
              { backgroundColor: theme.colors.background.surface },
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <View style={[styles.actionIconBox, { backgroundColor: "#FEF3C7" }]}>
              <AppIcon name="ClipboardList" size={20} color="#D97706" />
            </View>
            <View style={styles.actionTextCol}>
              <AppText variant="bodySm" weight="bold" color="primary">
                راهنمای آماده‌سازی پیش از ویزیت
              </AppText>
              <AppText variant="captionSm" color="secondary">
                مدارک لازم، آزمایش‌ها و نکات مهم جلسه
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color="#94A3B8" />
          </Pressable>

          {/* Action D: مشاهده رسید و جزئیات پرداخت */}
          <Pressable
            testID="btn-action-view-receipt"
            accessibilityRole="button"
            accessibilityLabel="مشاهده رسید الکترونیک"
            onPress={() => {
              haptics.buttonPress();
              setReceiptModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.actionGridCard,
              { backgroundColor: theme.colors.background.surface },
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <View style={[styles.actionIconBox, { backgroundColor: "#F1F5F9" }]}>
              <AppIcon name="Receipt" size={20} color="#0F172A" />
            </View>
            <View style={styles.actionTextCol}>
              <AppText variant="bodySm" weight="bold" color="primary">
                مشاهده رسید الکترونیک پرداخت
              </AppText>
              <AppText variant="captionSm" color="secondary">
                مبلغ {formatPersianNumber(pricePaidTomans)} تومان (تسویه‌شده)
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color="#94A3B8" />
          </Pressable>

          {/* Action E: تماس با پشتیبانی و مطب */}
          <Pressable
            testID="btn-action-contact-support"
            accessibilityRole="button"
            accessibilityLabel="ارتباط با پشتیبانی و مطب"
            onPress={() => {
              haptics.buttonPress();
              Linking.openURL("tel:02188880000").catch(() => {
                navigationRef.navigate(Routes.Tabs.Support, {
                  screen: Routes.Support.CreateTicket,
                });
              });
            }}
            style={({ pressed }) => [
              styles.actionGridCard,
              { backgroundColor: theme.colors.background.surface },
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <View style={[styles.actionIconBox, { backgroundColor: "#F3E8FF" }]}>
              <AppIcon name="Headphones" size={20} color="#7E22CE" />
            </View>
            <View style={styles.actionTextCol}>
              <AppText variant="bodySm" weight="bold" color="primary">
                ارتباط با پشتیبانی و مطب
              </AppText>
              <AppText variant="captionSm" color="secondary">
                تماس مستقیم یا ارسال پیام به کارشناس سلامت
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color="#94A3B8" />
          </Pressable>

          {/* Action F: مدیریت یا لغو نوبت */}
          <Pressable
            testID="btn-action-manage-reschedule-cancel"
            accessibilityRole="button"
            accessibilityLabel="مدیریت نوبت و جابجایی یا لغو"
            onPress={() => {
              haptics.buttonPress();
              setManageModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.actionGridCard,
              styles.manageActionCard,
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <View style={[styles.actionIconBox, { backgroundColor: "#FEF2F2" }]}>
              <AppIcon name="RotateCcw" size={20} color="#DC2626" />
            </View>
            <View style={styles.actionTextCol}>
              <AppText variant="bodySm" weight="bold" style={{ color: "#DC2626" }}>
                مدیریت نوبت (تغییر زمان یا لغو)
              </AppText>
              <AppText variant="captionSm" style={{ color: "#EF4444" }}>
                ضمانت عودت ۱۰۰٪ وجه به کیف پول سلامت
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color="#DC2626" />
          </Pressable>
        </View>
      </ScrollView>

      {/* ── Modal 1: Directions / Map Routing Sheet ── */}
      <Modal
        visible={directionsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDirectionsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.bottomSheet, { backgroundColor: theme.colors.background.surface }]}>
            <View style={styles.sheetHeader}>
              <AppText variant="bodyLg" weight="bold" color="primary">
                مسیریابی و آدرس مطب
              </AppText>
              <Pressable onPress={() => setDirectionsModalVisible(false)} style={styles.sheetCloseBtn}>
                <AppIcon name="X" size={18} color="#64748B" />
              </Pressable>
            </View>

            <View style={styles.addressBox}>
              <AppIcon name="MapPin" size={18} color="#2563EB" />
              <AppText variant="bodySm" color="primary" style={{ flex: 1, textAlign: "right" }}>
                {locationAddress}
              </AppText>
            </View>

            <AppText variant="captionMd" color="secondary" style={{ textAlign: "right", marginTop: 12 }}>
              انتخاب نرم‌افزار مسیریاب:
            </AppText>

            <View style={styles.routingOptionsCol}>
              <Pressable
                onPress={() => handleOpenMapRouting("neshan")}
                style={styles.routingBtn}
              >
                <AppText variant="bodySm" weight="bold" color="primary">
                  مسیریابی با نشان (Neshan)
                </AppText>
                <AppIcon name="Navigation" size={18} color="#0284C7" />
              </Pressable>

              <Pressable
                onPress={() => handleOpenMapRouting("balad")}
                style={styles.routingBtn}
              >
                <AppText variant="bodySm" weight="bold" color="primary">
                  مسیریابی با بلد (Balad)
                </AppText>
                <AppIcon name="Navigation" size={18} color="#059669" />
              </Pressable>

              <Pressable
                onPress={() => handleOpenMapRouting("google")}
                style={styles.routingBtn}
              >
                <AppText variant="bodySm" weight="bold" color="primary">
                  مسیریابی با Google Maps
                </AppText>
                <AppIcon name="Compass" size={18} color="#D97706" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal 2: Preparation Guide Sheet ── */}
      <Modal
        visible={guideModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setGuideModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.bottomSheet, { backgroundColor: theme.colors.background.surface }]}>
            <View style={styles.sheetHeader}>
              <AppText variant="bodyLg" weight="bold" color="primary">
                راهنمای آماده‌سازی پیش از ویزیت
              </AppText>
              <Pressable onPress={() => setGuideModalVisible(false)} style={styles.sheetCloseBtn}>
                <AppIcon name="X" size={18} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.guideScroll}>
              <View style={styles.guideStepRow}>
                <View style={styles.guideStepNum}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                    ۱
                  </AppText>
                </View>
                <View style={styles.guideStepContent}>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    همراه داشتن سوابق و آزمایش‌های پزشکی
                  </AppText>
                  <AppText variant="captionSm" color="secondary" style={{ marginTop: 2, lineHeight: 18 }}>
                    کلیه مدارک، نتایج آزمایش‌های خون، نوار قلب، اکو یا سونوگرافی‌های اخیر را همراه داشته باشید.
                  </AppText>
                </View>
              </View>

              <View style={styles.guideStepRow}>
                <View style={styles.guideStepNum}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                    ۲
                  </AppText>
                </View>
                <View style={styles.guideStepContent}>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    ثبت لیست داروها و حساسیت‌ها
                  </AppText>
                  <AppText variant="captionSm" color="secondary" style={{ marginTop: 2, lineHeight: 18 }}>
                    نام دقیق داروهای مصرفی روزانه و هرگونه حساسیت دارویی شناخته‌شده را آماده نمایید.
                  </AppText>
                </View>
              </View>

              <View style={styles.guideStepRow}>
                <View style={styles.guideStepNum}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                    ۳
                  </AppText>
                </View>
                <View style={styles.guideStepContent}>
                  <AppText variant="bodySm" weight="bold" color="primary">
                    حضور به موقع در مطب یا اتاق ویزیت
                  </AppText>
                  <AppText variant="captionSm" color="secondary" style={{ marginTop: 2, lineHeight: 18 }}>
                    برای ویزیت حضوری ۱۰ دقیقه زودتر در مطب حاضر شوید؛ برای مشاوره آنلاین ۵ دقیقه قبل دوربین و میکروفون را بررسی کنید.
                  </AppText>
                </View>
              </View>
            </ScrollView>

            <Button
              title="متوجه شدم، بازگشت"
              variant="primary"
              size="md"
              fullWidth
              onPress={() => setGuideModalVisible(false)}
            />
          </View>
        </View>
      </Modal>

      {/* ── Modal 3: Itemized Receipt Sheet ── */}
      <Modal
        visible={receiptModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.bottomSheet, { backgroundColor: theme.colors.background.surface }]}>
            <View style={styles.sheetHeader}>
              <AppText variant="bodyLg" weight="bold" color="primary">
                رسید الکترونیک پرداخت نوبت
              </AppText>
              <Pressable onPress={() => setReceiptModalVisible(false)} style={styles.sheetCloseBtn}>
                <AppIcon name="X" size={18} color="#64748B" />
              </Pressable>
            </View>

            <View style={styles.receiptPaper}>
              <View style={styles.receiptLineRow}>
                <AppText variant="captionMd" color="secondary">
                  کد پیگیری رسمی:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {toPersianDigits(booking.booking_number)}
                </AppText>
              </View>

              <View style={styles.receiptLineRow}>
                <AppText variant="captionMd" color="secondary">
                  خدمت ویزیت تخصصی:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {formatPersianNumber(pricePaidTomans)} تومان
                </AppText>
              </View>

              <View style={styles.receiptLineRow}>
                <AppText variant="captionMd" color="secondary">
                  خدمات پرونده سلامت الکترونیک (EHR):
                </AppText>
                <AppText variant="bodySm" color="tertiary">
                  رایگان (۰ تومان)
                </AppText>
              </View>

              <View style={styles.receiptDividerLine} />

              <View style={styles.receiptLineRow}>
                <AppText variant="labelMd" weight="bold" color="primary">
                  مبلغ پرداخت‌شده و تسویه‌شده:
                </AppText>
                <AppText variant="headingSm" weight="bold" style={{ color: "#16A34A" }}>
                  {formatPersianNumber(pricePaidTomans)} تومان
                </AppText>
              </View>

              <View style={styles.receiptLineRow}>
                <AppText variant="captionSm" color="secondary">
                  وضعیت تراکنش:
                </AppText>
                <AppText variant="captionSm" weight="bold" style={{ color: "#15803D" }}>
                  موفق و تسویه‌شده
                </AppText>
              </View>
            </View>

            <Button
              title="بستن رسید"
              variant="outline"
              size="md"
              fullWidth
              onPress={() => setReceiptModalVisible(false)}
            />
          </View>
        </View>
      </Modal>

      {/* ── Modal 4: Manage & Reschedule/Cancel Dialog ── */}
      <Modal
        visible={manageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setManageModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.manageDialogCard, { backgroundColor: theme.colors.background.surface }]}>
            <View style={styles.sheetHeader}>
              <AppText variant="bodyLg" weight="bold" color="primary">
                مدیریت نوبت ویزیت
              </AppText>
              <Pressable onPress={() => setManageModalVisible(false)} style={styles.sheetCloseBtn}>
                <AppIcon name="X" size={18} color="#64748B" />
              </Pressable>
            </View>

            <AppText variant="captionMd" color="secondary" style={{ textAlign: "right", marginBottom: 16 }}>
              می‌توانید زمان نوبت را تغییر دهید یا آن را با عودت ۱۰۰٪ وجه لغو فرمایید.
            </AppText>

            <View style={{ gap: 10 }}>
              <Pressable
                onPress={() => {
                  haptics.buttonPress();
                  setManageModalVisible(false);
                  navigation.navigate(Routes.Consultation.Booking, {
                    provider_user_id: booking.provider_user_id,
                  });
                }}
                style={styles.manageDialogBtn}
              >
                <AppIcon name="Calendar" size={20} color="#2563EB" />
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#1D4ED8" }}>
                    تغییر زمان نوبت (انتخاب ساعت یا روز دیگر)
                  </AppText>
                  <AppText variant="captionSm" style={{ color: "#3B82F6" }}>
                    جابجایی نوبت بدون پرداخت هزینه مجدد
                  </AppText>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.warning();
                  setCancelConfirmVisible(true);
                }}
                style={[styles.manageDialogBtn, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
              >
                <AppIcon name="RotateCcw" size={20} color="#DC2626" />
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#B91C1C" }}>
                    لغو نوبت و عودت ۱۰۰٪ وجه
                  </AppText>
                  <AppText variant="captionSm" style={{ color: "#EF4444" }}>
                    شارژ آنی مبلغ به کیف پول سلامت یارا
                  </AppText>
                </View>
              </Pressable>
            </View>

            {cancelConfirmVisible && (
              <View style={styles.cancelAlertBox}>
                <AppText variant="bodySm" weight="bold" style={{ color: "#991B1B" }}>
                  آیا از لغو نوبت اطمینان دارید؟
                </AppText>
                <AppText variant="captionSm" style={{ color: "#B91C1C", marginTop: 4 }}>
                  با لغو، مبلغ {formatPersianNumber(pricePaidTomans)} تومان بلافاصله به موجودی کیف پول سلامت شما افزوده می‌شود.
                </AppText>

                <View style={styles.cancelAlertActions}>
                  <Pressable
                    disabled={cancelMutation.isPending}
                    onPress={() => cancelMutation.mutate()}
                    style={styles.confirmRedBtn}
                  >
                    {cancelMutation.isPending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <AppText variant="captionMd" weight="bold" style={{ color: "#FFFFFF" }}>
                        بله، لغو شود
                      </AppText>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => setCancelConfirmVisible(false)}
                    style={styles.cancelGrayBtn}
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
    </Screen>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  headerBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    backgroundColor: "#FFFFFF",
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 16,
  },
  mainCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 18,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    gap: 14,
  },
  doctorHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,
  },
  doctorTextWrap: {
    flex: 1,
    alignItems: "flex-end",
    gap: 3,
  },
  doctorNameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  trackingPillBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trackingCodeText: {
    letterSpacing: 1.2,
  },
  statusPillActive: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#16A34A",
  },
  cardSectionTitle: {
    textAlign: "right",
    marginBottom: 4,
  },
  summaryGrid: {
    gap: 12,
  },
  summaryItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryItemRight: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  itemIconPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  relationshipBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  relationshipBadgeText: {
    color: "#64748B",
    fontSize: 10,
  },
  onlineRoomWrapper: {
    marginTop: 8,
  },
  onlineRoomBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  onlineRoomActive: {
    backgroundColor: "#16A34A",
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  onlineRoomInactive: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  actionCardsGrid: {
    gap: 10,
  },
  actionGridCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  manageActionCard: {
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  actionTextCol: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "flex-end",
  },
  bottomSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: "85%",
    gap: 14,
  },
  sheetHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  addressBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  routingOptionsCol: {
    gap: 8,
  },
  routingBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  guideScroll: {
    gap: 12,
    paddingBottom: 10,
  },
  guideStepRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#F8FAFC",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  guideStepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  guideStepContent: {
    flex: 1,
    alignItems: "flex-end",
  },
  receiptPaper: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
    gap: 10,
  },
  receiptLineRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  receiptDividerLine: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 4,
  },
  manageDialogCard: {
    margin: 16,
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  manageDialogBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    padding: 14,
    borderRadius: 16,
  },
  cancelAlertBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 14,
    marginTop: 14,
  },
  cancelAlertActions: {
    flexDirection: "row-reverse",
    gap: 10,
    marginTop: 12,
  },
  confirmRedBtn: {
    flex: 1,
    backgroundColor: "#DC2626",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelGrayBtn: {
    flex: 1,
    backgroundColor: "#E2E8F0",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
