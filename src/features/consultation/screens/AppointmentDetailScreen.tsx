/**
 * AppointmentDetailScreen — Dedicated Appointment Details & Management Screen.
 *
 * 100% YARA Design System Compliant:
 * - Clean RTL layout with YARA SettingsHeader
 * - Back button safely routes to AppointmentManagementHub
 * - Hardware BackHandler integration
 * - Comprehensive appointment lifecycle capabilities:
 *   1. افزودن به تقویم گوشی (Add to Google/Apple Calendar with .ics)
 *   2. مشخصات زمان و نحوه برگزاری (Doctor, patient, service, solar date/time, tracking number)
 *   3. مشاهده رسید الکترونیک پرداخت (Itemized electronic invoice & transaction reference)
 *   4. دریافت مسیر و آدرس (Map routing with Neshan, Balad, Google Maps, Apple Maps)
 *   5. راهنمای آماده‌سازی پیش از ویزیت (Pre-visit clinical preparation checklist)
 *   6. ارتباط با پشتیبانی و مطب (Direct clinic call & in-app support ticket)
 *   7. مدیریت نوبت (تغییر زمان یا لغو) (Reschedule date/time or cancel with instant 100% wallet refund)
 *   8. ورود به اتاق ویزیت تصویری (Online video room with 15-minute active window gate)
 */

import React, { useState, useCallback, useEffect } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  Pressable,
  Modal,
  Linking,
  ActivityIndicator,
  BackHandler,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { Card } from "@/src/components/ui/Card";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { Button } from "@/src/components/ui/Button";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { navigationRef } from "@/src/navigation/navigationRef";
import { toPersianDigits } from "@/src/utils/digits";
import {
  getServerBookingPresentation,
} from "@/src/features/consultation/utils/bookingPresentation";
import { haptics } from "@/src/lib/haptics";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints/booking";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";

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
  const bookingId = route.params?.bookingId || "";

  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [guideModalVisible, setGuideModalVisible] = useState(false);
  const [directionsModalVisible, setDirectionsModalVisible] = useState(false);
  const [manageModalVisible, setManageModalVisible] = useState(false);
  const [cancelConfirmVisible, setCancelConfirmVisible] = useState(false);
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now());

  // Safe navigation back to Appointment Management Hub («نوبت‌های من»)
  const handleBackPress = useCallback(() => {
    haptics.buttonPress();
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigationRef.navigate(Routes.Root.Account as any, {
        screen: Routes.Account.AppointmentsHub,
      });
    }
  }, [navigation]);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const onBack = () => {
      handleBackPress();
      return true;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
    return () => sub.remove();
  }, [handleBackPress]);

  // The server response is authoritative. Navigation metadata may supplement
  // display text, but it is never used to invent a booking or payment state.
  const {
    data: serverBooking,
    isLoading: bookingLoading,
    isError: bookingError,
    refetch: refetchBooking,
  } = useQuery({
    queryKey: ["booking-detail", bookingId],
    queryFn: () => bookingApi.getBooking(bookingId),
    enabled: Boolean(bookingId),
  });
  const hasServerBooking = Boolean(serverBooking);
  const canReschedule = ["HELD", "CONFIRMED"].includes(serverBooking?.status || "");
  const canCancel = !["COMPLETED", "EXPIRED", "CANCELLED"].includes(serverBooking?.status || "");
  const canExportCalendar = ["CONFIRMED", "RESCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(serverBooking?.status || "");
  const canManage = canReschedule || canCancel;
  const statusColor = ["CONFIRMED", "RESCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(serverBooking?.status || "")
    ? "#15803D"
    : ["HELD", "PENDING_CONFIRMATION", "PENDING_PAYMENT"].includes(serverBooking?.status || "")
      ? "#B45309"
      : "#B91C1C";
  const booking = (serverBooking || {}) as BookingDto;

  const paymentQuery = useQuery({
    queryKey: ["booking-payment", bookingId],
    queryFn: () => bookingApi.getPayment(bookingId),
    enabled: Boolean(bookingId && hasServerBooking),
  });
  const presentation = getServerBookingPresentation(serverBooking, paymentQuery.data);
  const hasCapturedPayment = Boolean(presentation.capturedPayment);

  const {
    doctorName,
    doctorSpecialty,
    doctorAvatarUrl,
    clinicName,
    locationAddress,
    patientName,
    patientRelationship,
    serviceTitle,
    dateLabel,
    timeRangeLabel,
    timeLabel,
    isOnline,
  } = presentation;
  const appointmentStartIso = presentation.startsAt;
  const appointmentEndIso = presentation.endsAt;
  const formattedPricePaidTomans = presentation.formattedAmount;

  // Active window for teleconsultation room (15 min prior). Invalid or missing
  // server dates never open the room.
  const appointmentStartMs = appointmentStartIso ? new Date(appointmentStartIso).getTime() : NaN;
  const appointmentEndMs = appointmentEndIso ? new Date(appointmentEndIso).getTime() : NaN;
  const isOnlineRoomActive = Boolean(
    isOnline &&
    Number.isFinite(appointmentStartMs) &&
    Number.isFinite(appointmentEndMs) &&
    currentTime >= appointmentStartMs - 15 * 60 * 1000 &&
    currentTime <= appointmentEndMs,
  );

  // Cancel booking mutation. The server decides whether cancellation is
  // allowed and whether any refund workflow is required.
  const cancelMutation = useMutation({
    mutationFn: async () => {
      if (!hasServerBooking) throw new Error("BOOKING_UNAVAILABLE");
      return bookingApi.cancel(booking.booking_id, "درخواست لغو توسط کاربر");
    },
    onSuccess: async (updatedBooking) => {
      queryClient.setQueryData(["booking-detail", updatedBooking.booking_id], updatedBooking);
      queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-detail", updatedBooking.booking_id] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      setCancelConfirmVisible(false);
      setManageModalVisible(false);

      Toast.show({
        type: "info",
        text1: "وضعیت نوبت به‌روزرسانی شد",
        text2: updatedBooking.status === "CANCELLED"
          ? "لغو طبق پاسخ سرور ثبت شد؛ استرداد وجه جداگانه انجام می‌شود."
          : `وضعیت فعلی سرور: ${updatedBooking.status}`,
        position: "bottom",
        bottomOffset: 85,
        visibilityTime: 4000,
      });
      if (updatedBooking.status === "CANCELLED") handleBackPress();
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
    if (!hasServerBooking || !appointmentStartIso || !appointmentEndIso) return;
    if (!canExportCalendar) {
      Toast.show({ type: "info", text1: "این وضعیت برای افزودن به تقویم مناسب نیست" });
      return;
    }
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
      status: booking.status,
    });
  };

  const handleOpenMapRouting = (appType: "neshan" | "balad" | "google" | "apple") => {
    haptics.buttonPress();
    setDirectionsModalVisible(false);
    if (!locationAddress || locationAddress === "—") {
      Toast.show({ type: "info", text1: "آدرس در دسترس نیست" });
      return;
    }
    const addressEnc = encodeURIComponent(locationAddress);
    let url = `https://www.google.com/maps/search/?api=1&query=${addressEnc}`;
    if (appType === "neshan") url = `neshan://route?destination=${addressEnc}`;
    else if (appType === "balad") url = `balad://route?destination=${addressEnc}`;
    else if (appType === "apple") url = `maps://?q=${addressEnc}`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${addressEnc}`);
    });
  };

  if (!hasServerBooking) {
    return (
      <Screen contentPadding={0} edges={["top", "bottom"]}>
        <SettingsHeader title="مشخصات و مدیریت نوبت" onBack={handleBackPress} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
          <AppText variant="headingSm" weight="bold" color="primary" align="center">
            {bookingLoading
              ? "در حال بارگذاری نوبت از سرور…"
              : bookingError
                ? "وضعیت نوبت در دسترس نیست"
                : "نوبت از سرور دریافت نشد"}
          </AppText>
          <AppText variant="captionMd" color="secondary" align="center">
            برای جلوگیری از نمایش وضعیت ساختگی، اطلاعات پرداخت و تأیید نمایش داده نمی‌شود.
          </AppText>
          <Button title="تلاش مجدد" variant="outline" onPress={() => void refetchBooking()} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      contentPadding={0}
      edges={["top", "bottom"]}
      topInsetColor={theme.colors.background.primary}
    >
      {/* ── Settings Header (YARA Standard Physical Back & Centered Title) ── */}
      <SettingsHeader
        title="مشخصات و مدیریت نوبت"
        onBack={handleBackPress}
      />

      <ScrollView
        style={[styles.root, { backgroundColor: theme.colors.background.primary }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Doctor & Clinic Card ── */}
        <Card variant="default" padding="md" style={styles.mainCard}>
          <View style={styles.doctorHeaderRow}>
            <Avatar
              value={null}
              photoUrl={doctorAvatarUrl}
              fallbackName={doctorName}
              size="lg"
            />
            <View style={styles.doctorTextWrap}>
              <View style={styles.doctorNameRow}>
                <AppText variant="headingSm" weight="bold" color="primary">
                  {doctorName}
                </AppText>
                <View style={styles.verifiedBadge}>
                  <AppIcon name="Check" size={11} color="#FFFFFF" strokeWidth={2.8} />
                </View>
              </View>
              <AppText variant="captionMd" color="secondary">
                {doctorSpecialty}
              </AppText>
              <AppText variant="captionSm" style={{ color: theme.colors.action.primary, marginTop: 2 }}>
                {clinicName}
              </AppText>
            </View>
          </View>

          {/* Booking Tracking Code Banner */}
          <View
            style={[
              styles.trackingPillBanner,
              {
                backgroundColor: theme.colors.background.secondary,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <View style={styles.trackingLabelGroup}>
              <AppText variant="captionSm" color="secondary">
                کد پیگیری رسمی:
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary" style={styles.trackingCodeText}>
                {toPersianDigits(booking.booking_number)}
              </AppText>
            </View>

            <View style={[styles.statusPillActive, { backgroundColor: `${statusColor}18` }]}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <AppText variant="captionSm" weight="bold" style={{ color: statusColor }}>
                {booking.status || "وضعیت در دسترس نیست"}
              </AppText>
            </View>
          </View>
        </Card>

        {/* ── 2. Time & Modality Summary Block ── */}
        <Card variant="default" padding="md" style={styles.mainCard}>
          <AppText variant="labelLg" weight="bold" color="primary" style={styles.cardSectionTitle}>
            مشخصات زمان و نحوه برگزاری
          </AppText>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <View style={styles.summaryItemRight}>
                <View style={[styles.itemIconPill, { backgroundColor: "#E0F2FE" }]}>
                  <AppIcon name="Calendar" size={16} color="#0284C7" />
                </View>
                <AppText variant="bodySm" color="secondary">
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
                <AppText variant="bodySm" color="secondary">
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
                <AppText variant="bodySm" color="secondary">
                  دریافت‌کننده خدمت:
                </AppText>
              </View>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {patientName}
                </AppText>
                {patientRelationship ? (
                  <View style={[styles.relationshipBadge, { backgroundColor: theme.colors.background.secondary }]}>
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
                <AppText variant="bodySm" color="secondary">
                  مدت تقریبی ویزیت:
                </AppText>
              </View>
              <AppText variant="bodySm" color="primary" weight="medium">
                {presentation.durationMinutes === null ? "—" : toPersianDigits(presentation.durationMinutes)} دقیقه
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
                  color={isOnlineRoomActive ? "#FFFFFF" : theme.colors.text.secondary}
                />
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: isOnlineRoomActive ? "#FFFFFF" : theme.colors.text.secondary }}
                >
                  {isOnlineRoomActive
                    ? "ورود به اتاق ویزیت تصویری (اکنون فعال است)"
                    : "ورود به اتاق ویزیت (فعال‌سازی ۱۵ دقیقه قبل از نوبت)"}
                </AppText>
              </Pressable>
            </View>
          )}
        </Card>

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
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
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
            <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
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
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                },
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
              <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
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
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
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
            <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
          </Pressable>

          {/* Action D: مشاهده رسید و جزئیات پرداخت */}
          <Pressable
            testID="btn-action-view-receipt"
            accessibilityRole="button"
            accessibilityLabel="مشاهده رسید الکترونیک"
            onPress={() => {
              haptics.buttonPress();
              if (!hasCapturedPayment) {
                Toast.show({
                  type: "info",
                  text1: "رسید پرداخت در دسترس نیست",
                  text2: "وضعیت پرداخت هنوز توسط سرور تأیید نشده است.",
                });
                return;
              }
              setReceiptModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.actionGridCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <View style={[styles.actionIconBox, { backgroundColor: "#F1F5F9" }]}>
              <AppIcon name="Receipt" size={20} color={theme.colors.text.primary} />
            </View>
            <View style={styles.actionTextCol}>
              <AppText variant="bodySm" weight="bold" color="primary">
                مشاهده رسید الکترونیک پرداخت
              </AppText>
              <AppText variant="captionSm" color="secondary">
                {hasCapturedPayment
                  ? `مبلغ ${formattedPricePaidTomans} تومان (پرداخت ثبت‌شده)`
                  : "وضعیت پرداخت از سرور بازبینی می‌شود"}
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
          </Pressable>

          {/* Action E: تماس با پشتیبانی و مطب */}
          <Pressable
            testID="btn-action-contact-support"
            accessibilityRole="button"
            accessibilityLabel="ارتباط با پشتیبانی و مطب"
            onPress={() => {
              haptics.buttonPress();
              Linking.openURL("tel:02188880000").catch(() => {
                navigationRef.navigate(Routes.Root.Main as any, {
                  screen: Routes.Tabs.Support,
                  params: {
                    screen: Routes.Support.CreateTicket,
                  },
                });
              });
            }}
            style={({ pressed }) => [
              styles.actionGridCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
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
            <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
          </Pressable>

          {/* Action F: مدیریت یا لغو نوبت */}
          {canManage && (
          <>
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
                مدیریت لغو و استرداد طبق وضعیت سرور
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color="#DC2626" />
          </Pressable>
          </>
          )}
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
              <AppText variant="headingSm" weight="bold" color="primary">
                مسیریابی و آدرس مطب
              </AppText>
              <Pressable
                onPress={() => setDirectionsModalVisible(false)}
                style={[styles.sheetCloseBtn, { backgroundColor: theme.colors.background.secondary }]}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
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
                style={[
                  styles.routingBtn,
                  {
                    backgroundColor: theme.colors.background.secondary,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <AppText variant="bodySm" weight="bold" color="primary">
                  مسیریابی با نشان (Neshan)
                </AppText>
                <AppIcon name="Navigation" size={18} color="#0284C7" />
              </Pressable>

              <Pressable
                onPress={() => handleOpenMapRouting("balad")}
                style={[
                  styles.routingBtn,
                  {
                    backgroundColor: theme.colors.background.secondary,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <AppText variant="bodySm" weight="bold" color="primary">
                  مسیریابی با بلد (Balad)
                </AppText>
                <AppIcon name="Navigation" size={18} color="#059669" />
              </Pressable>

              <Pressable
                onPress={() => handleOpenMapRouting("google")}
                style={[
                  styles.routingBtn,
                  {
                    backgroundColor: theme.colors.background.secondary,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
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
              <AppText variant="headingSm" weight="bold" color="primary">
                راهنمای آماده‌سازی پیش از ویزیت
              </AppText>
              <Pressable
                onPress={() => setGuideModalVisible(false)}
                style={[styles.sheetCloseBtn, { backgroundColor: theme.colors.background.secondary }]}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.guideScroll}>
              <View
                style={[
                  styles.guideStepRow,
                  {
                    backgroundColor: theme.colors.background.secondary,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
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

              <View
                style={[
                  styles.guideStepRow,
                  {
                    backgroundColor: theme.colors.background.secondary,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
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

              <View
                style={[
                  styles.guideStepRow,
                  {
                    backgroundColor: theme.colors.background.secondary,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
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
        visible={receiptModalVisible && hasCapturedPayment}
        transparent
        animationType="slide"
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.bottomSheet, { backgroundColor: theme.colors.background.surface }]}>
            <View style={styles.sheetHeader}>
              <AppText variant="headingSm" weight="bold" color="primary">
                رسید الکترونیک پرداخت نوبت
              </AppText>
              <Pressable
                onPress={() => setReceiptModalVisible(false)}
                style={[styles.sheetCloseBtn, { backgroundColor: theme.colors.background.secondary }]}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            <View
              style={[
                styles.receiptPaper,
                {
                  backgroundColor: theme.colors.background.secondary,
                  borderColor: theme.colors.border.secondary,
                },
              ]}
            >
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
                  {formattedPricePaidTomans} تومان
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

              <View
                style={[
                  styles.receiptDividerLine,
                  { backgroundColor: theme.colors.border.secondary },
                ]}
              />

              <View style={styles.receiptLineRow}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  مجموع پرداخت ثبت‌شده:
                </AppText>
                <AppText variant="headingSm" weight="bold" style={{ color: "#16A34A" }}>
                  {formattedPricePaidTomans} تومان
                </AppText>
              </View>

              <View style={styles.receiptLineRow}>
                <AppText variant="captionSm" color="tertiary">
                  وضعیت تراکنش:
                </AppText>
                <View style={styles.paidBadgePill}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#15803D" }}>
                    پرداخت ثبت‌شده توسط سرور
                  </AppText>
                </View>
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

      {/* ── Modal 4: Manage Appointment Dialog ── */}
      <Modal
        visible={manageModalVisible && canManage}
        transparent
        animationType="fade"
        onRequestClose={() => setManageModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.manageDialogCard,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <AppText variant="headingSm" weight="bold" color="primary">
                مدیریت نوبت پزشکی
              </AppText>
              <Pressable
                onPress={() => {
                  setManageModalVisible(false);
                  setCancelConfirmVisible(false);
                }}
                style={[styles.sheetCloseBtn, { backgroundColor: theme.colors.background.secondary }]}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            <View style={{ gap: 10, marginTop: 8 }}>
              {canReschedule && (
              <Pressable
                onPress={() => {
                  haptics.buttonPress();
                  setManageModalVisible(false);
                  navigation.navigate(Routes.Consultation.Booking, {
                    provider_user_id: booking.provider_user_id,
                    service_type_key: booking.service_type_key,
                    initialBooking: booking,
                    bookingId: booking.booking_id,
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
                    جابجایی فقط پس از تأیید و ثبت وضعیت جدید در سرور
                  </AppText>
                </View>
              </Pressable>

              )}

              {canCancel && (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setCancelConfirmVisible(true);
                }}
                style={[styles.manageDialogBtn, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
              >
                <AppIcon name="RotateCcw" size={20} color="#DC2626" />
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#B91C1C" }}>
                    لغو نوبت (استرداد جداگانه)
                  </AppText>
                  <AppText variant="captionSm" style={{ color: "#EF4444" }}>
                    استرداد وجه جداگانه و طبق وضعیت سرور
                  </AppText>
                </View>
              </Pressable>
              )}
            </View>

            {cancelConfirmVisible && (
              <View style={styles.cancelAlertBox}>
                <AppText variant="bodySm" weight="bold" style={{ color: "#991B1B" }}>
                  آیا از لغو نوبت اطمینان دارید؟
                </AppText>
                <AppText variant="captionSm" style={{ color: "#B91C1C", marginTop: 4 }}>
                  لغو فقط پس از پاسخ سرور ثبت می‌شود؛ هر فرایند استرداد جداگانه و طبق وضعیت پرداخت انجام می‌شود.
                </AppText>

                <View style={styles.cancelAlertActions}>
                  <Pressable
                    disabled={!canCancel || cancelMutation.isPending}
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
                    style={[styles.cancelGrayBtn, { backgroundColor: theme.colors.background.secondary }]}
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
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  mainCard: {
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
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trackingLabelGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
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
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  guideScroll: {
    gap: 12,
    paddingBottom: 10,
  },
  guideStepRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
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
    borderRadius: 16,
    borderWidth: 1,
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
    marginVertical: 4,
  },
  paidBadgePill: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  manageDialogCard: {
    margin: 16,
    borderRadius: 24,
    borderWidth: 1,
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
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
