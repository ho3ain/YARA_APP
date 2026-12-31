/**
 * AppointmentConfirmationScreen — Post-Payment Thank You & Confirmation Report Screen.
 *
 * Provides deep psychological reassurance and a comprehensive booking report:
 * - Single-screen view (No scroll)
 * - Final Confirmation & Celebratory Status
 * - Booking Reference ID / Tracking Number (Large, clean, transparent background)
 * - Doctor / Provider Name & Verified Badge & Doctor Avatar
 * - Specialty & Service Type
 * - Patient / Care Recipient Name & Relationship
 * - Persian Solar Date & Time
 * - Location Address / Online Telehealth Room
 * - Estimated Visit Duration
 * - Paid Amount & Payment Status
 * - Transaction Reference ID & Receipt Reference
 * - Circular Share Button under the Table (Icon only, no text)
 *
 * Action Buttons:
 * 1. «مشاهده جزئیات قرار ملاقات» (Navigates to AppointmentDetailScreen)
 * 2. «رفتن به صفحه امروز (Today Tab)» (Navigates to Today.Home)
 */

import React, { useEffect } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Share,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { Button } from "@/src/components/ui/Button";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { navigationRef } from "@/src/navigation/navigationRef";
import { toPersianDigits } from "@/src/utils/digits";
import { haptics } from "@/src/lib/haptics";
import { celebrate } from "@/src/lib/celebration";
import { bookingApi } from "@/src/lib/api/endpoints";
import { isConfirmedBookingStatus } from "../utils/bookingPayment";
import {
  getCapturedPayment,
  getServerBookingPresentation,
} from "../utils/bookingPresentation";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.AppointmentConfirmation
>;

export const AppointmentConfirmationScreen: React.FC<Props> = ({
  route,
  navigation,
}) => {
  const theme = useAppTheme();
  const bookingId = route.params?.bookingId || "";
  const bookingQuery = useQuery({
    queryKey: ["booking-detail", bookingId],
    queryFn: () => bookingApi.getBooking(bookingId),
    enabled: Boolean(bookingId),
  });
  const serverBooking = bookingQuery.data;
  const paymentQuery = useQuery({
    queryKey: ["booking-payment", bookingId],
    queryFn: () => bookingApi.getPayment(bookingId),
    enabled: Boolean(bookingId && serverBooking),
  });
  const capturedPayment = getCapturedPayment(paymentQuery.data, serverBooking);
  const serverConfirmed = Boolean(
    serverBooking &&
      isConfirmedBookingStatus(serverBooking.status) &&
      capturedPayment,
  );
  const presentation = getServerBookingPresentation(serverBooking, paymentQuery.data);
  const {
    bookingNumber,
    doctorName,
    doctorSpecialty,
    doctorAvatarUrl,
    serviceTitle,
    patientName,
    patientRelationship,
    dateLabel,
    timeRangeLabel,
    durationMinutes,
    formattedAmount,
    paymentReference,
    paymentMethod,
    isOnline,
  } = presentation;
  const locationDisplay = presentation.locationAddress;

  useEffect(() => {
    if (!serverConfirmed) return;
    celebrate("occurrenceCompleted");
    haptics.success();
  }, [serverConfirmed]);

  const handleShareAppointment = async () => {
    haptics.selection();
    const shareMessage = [
      "🏥 مشخصات و رسید نوبت سلامت یارا",
      "━━━━━━━━━━━━━━━━━━━━━━",
      `📌 کد پیگیری نوبت: ${toPersianDigits(bookingNumber)}`,
      `👨‍⚕️ پزشک: ${doctorName} (${doctorSpecialty})`,
      `📅 تاریخ و ساعت: ${dateLabel} • ${timeRangeLabel}`,
      `🩺 نوع ویزیت: ${serviceTitle}`,
      `👤 دریافت‌کننده خدمت: ${patientName}${patientRelationship ? ` (${patientRelationship})` : ""}`,
      `📍 محل مراجعه / بستر: ${locationDisplay}`,
      `💳 مبلغ پرداخت‌شده: ${formattedAmount} تومان (پرداخت قطعی)`,
      `🔢 شناسه مرجع پرداخت: ${toPersianDigits(paymentReference)}`,
      `🔐 روش پرداخت: ${paymentMethod}`,
      "━━━━━━━━━━━━━━━━━━━━━━",
      "سامانه سلامت و مشاوره پزشکی یارا",
    ].join("\n");

    try {
      await Share.share({
        title: "مشخصات و رسید نوبت سلامت یارا",
        message: shareMessage,
      });
    } catch {
      // Ignored
    }
  };

  const handleGoToAppointmentDetail = () => {
    haptics.buttonPress();
    navigation.replace(Routes.Consultation.AppointmentDetail, { bookingId });
  };

  const handleGoToTodayTab = () => {
    haptics.buttonPress();
    navigationRef.navigate(Routes.Root.Main, {
      screen: Routes.Tabs.Today,
      params: {
        screen: Routes.Today.Home,
      },
    });
  };

  if (!serverConfirmed) {
    const loading = bookingQuery.isLoading || (serverBooking && paymentQuery.isLoading);
    return (
      <Screen contentPadding={0} edges={["top", "bottom"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
          <AppText variant="headingSm" weight="bold" color="primary" align="center">
            {loading ? "در حال بازبینی وضعیت پرداخت و نوبت…" : "تأیید قطعی نوبت هنوز در دسترس نیست"}
          </AppText>
          <AppText variant="captionMd" color="secondary" align="center">
            برای جلوگیری از نمایش رسید ساختگی، وضعیت سرور بازبینی می‌شود. در صورت پرداخت ثبت‌شده، بازبینی مجدد می‌تواند تأیید را کامل کند.
          </AppText>
          <Button
            title="بازبینی مجدد"
            variant="outline"
            onPress={() => {
              void bookingQuery.refetch();
              if (serverBooking) void paymentQuery.refetch();
            }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      contentPadding={0}
      edges={["top", "bottom"]}
      topInsetColor={theme.isDark ? "#0F172A" : "#F8FAFC"}
    >
      <View style={[styles.root, { backgroundColor: theme.isDark ? "#0F172A" : "#F8FAFC" }]}>
        {/* ── 1. Celebratory Hero Header (Psychological Reassurance) ── */}
        <View style={styles.celebrationHero}>
          <View style={styles.successBadgeOuter}>
            <View style={styles.successBadgeInner}>
              <AppIcon name="Check" size={28} color="#FFFFFF" strokeWidth={3.4} />
            </View>
          </View>

          <AppText variant="headingSm" weight="bold" color="primary" style={styles.heroTitle}>
            تأیید نهایی و رزرو موفق نوبت
          </AppText>

          <AppText variant="captionMd" color="secondary" style={styles.heroSubtitle}>
            وضعیت قطعی نوبت و پرداخت آن از سرور تأیید شده است.
          </AppText>
        </View>

        {/* ── 2. Structured Table Card with Rounded Corners & Elegant Rows ── */}
        <View
          style={[
            styles.tableCard,
            {
              backgroundColor: theme.isDark ? "#1E293B" : "#FFFFFF",
              borderColor: theme.isDark ? "#334155" : "#E2E8F0",
            },
          ]}
        >
          {/* Table Header: Doctor Profile Cell with Avatar & Verified Badge */}
          <View style={styles.tableHeaderRow}>
            <Avatar
              value={null}
              photoUrl={doctorAvatarUrl}
              fallbackName={doctorName}
              size="lg"
            />
            <View style={styles.doctorInfoCol}>
              <View style={styles.doctorNameRow}>
                <AppText variant="bodyLg" weight="bold" color="primary">
                  {doctorName}
                </AppText>
                <View style={styles.verifiedBadge}>
                  <AppIcon name="Check" size={10} color="#FFFFFF" strokeWidth={2.8} />
                </View>
              </View>
              <AppText variant="captionMd" color="secondary">
                {doctorSpecialty}
              </AppText>
            </View>
          </View>

          {/* Table Rows Body */}
          <View style={styles.tableBody}>
            {/* Row 1: Tracking Number (Larger, Transparent Background) */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="FileText" size={15} color="#0284C7" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  کد پیگیری نوبت:
                </AppText>
              </View>
              <AppText variant="bodyLg" weight="bold" color="primary" style={styles.trackingCode}>
                {toPersianDigits(bookingNumber)}
              </AppText>
            </View>

            {/* Row 2: Service Type / نوع خدمت */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name={isOnline ? "Video" : "Stethoscope"} size={15} color="#0284C7" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  نوع خدمت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {serviceTitle}
              </AppText>
            </View>

            {/* Row 3: Date & Time */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="Calendar" size={15} color="#0284C7" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  زمان ویزیت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                {dateLabel} • {timeRangeLabel}
              </AppText>
            </View>

            {/* Row 4: Recipient / Patient */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="User" size={15} color="#64748B" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  دریافت‌کننده خدمت:
                </AppText>
              </View>
              <View style={styles.patientValueRow}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {patientName}
                </AppText>
                {patientRelationship ? (
                  <View style={styles.relationBadge}>
                    <AppText variant="captionSm" style={styles.relationBadgeText}>
                      {patientRelationship}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Row 5: Duration & Location with Full Dynamic Wrapping */}
            <View style={[styles.tableRow, styles.locationRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name={isOnline ? "Video" : "MapPin"} size={15} color="#64748B" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  {isOnline ? "بستر ویزیت:" : "محل مراجعه:"}
                </AppText>
              </View>
              <View style={styles.locationValueContainer}>
                <AppText
                  variant="bodySm"
                  color="primary"
                  weight="medium"
                  style={styles.locationText}
                >
                  {locationDisplay} ({durationMinutes === null ? "—" : toPersianDigits(durationMinutes)} دقیقه)
                </AppText>
              </View>
            </View>

            {/* Row 6: Payment Amount & Status */}
            <View style={styles.tableRow}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="CreditCard" size={15} color="#16A34A" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  مبلغ پرداخت‌شده:
                </AppText>
              </View>
              <View style={styles.amountGroup}>
                <AppText variant="bodyMd" weight="bold" style={{ color: "#16A34A" }}>
                  {formattedAmount} تومان
                </AppText>
                <View style={styles.paidPill}>
                  <AppIcon name="CheckCircle2" size={12} color="#15803D" />
                  <AppText variant="captionSm" weight="bold" style={styles.paidPillText}>
                    پرداخت موفق
                  </AppText>
                </View>
              </View>
            </View>

            <View style={styles.tableRow}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="FileText" size={15} color="#64748B" />
                <AppText variant="bodySm" color="secondary" weight="medium">
                  مرجع و روش پرداخت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {toPersianDigits(paymentReference)} ({paymentMethod})
              </AppText>
            </View>
          </View>
        </View>

        {/* ── Circular Share Icon Button (Placed below the receipt table, white bg, matching icon & border, no shadow) ── */}
        <View style={styles.shareRowUnderTable}>
          <Pressable
            onPress={handleShareAppointment}
            style={({ pressed }) => [
              styles.circularShareBtn,
              {
                backgroundColor: theme.isDark ? "#1E293B" : "#FFFFFF",
                borderColor: theme.isDark ? "#38BDF8" : "#0284C7",
              },
              pressed && { opacity: 0.7, transform: [{ scale: 0.93 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="اشتراک‌گذاری رسید و مشخصات نوبت"
            testID="btn-confirmation-share"
          >
            <AppIcon
              name="Share2"
              size={20}
              color={theme.isDark ? "#38BDF8" : "#0284C7"}
              strokeWidth={2.2}
            />
          </Pressable>
        </View>

        {/* ── 3. Bottom Action Buttons (World-Class Copywriting) ── */}
        <View style={styles.bottomActions}>
          <Button
            testID="btn-confirmation-view-details"
            title="مشاهده جزئیات قرار ملاقات"
            variant="primary"
            size="lg"
            fullWidth
            onPress={handleGoToAppointmentDetail}
          />

          <Button
            testID="btn-confirmation-go-today"
            title="رفتن به صفحه امروز (Today Tab)"
            variant="outline"
            size="md"
            fullWidth
            onPress={handleGoToTodayTab}
          />
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
  },
  celebrationHero: {
    alignItems: "center",
    paddingVertical: 6,
  },
  successBadgeOuter: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  successBadgeInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    marginTop: 10,
    textAlign: "center",
    fontSize: 17,
  },
  heroSubtitle: {
    marginTop: 4,
    textAlign: "center",
    paddingHorizontal: 12,
    lineHeight: 18,
  },

  /* ── Structured Table Card ── */
  tableCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  tableHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 12,
    gap: 12,
    backgroundColor: "rgba(241, 245, 249, 0.45)",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  doctorInfoCol: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  doctorNameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  verifiedBadge: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  modalityBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  tableBody: {
    paddingHorizontal: 14,
  },
  tableRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    gap: 8,
  },
  locationRow: {
    alignItems: "flex-start",
  },
  locationValueContainer: {
    flex: 1,
    alignItems: "flex-start",
  },
  locationText: {
    textAlign: "left",
    lineHeight: 20,
    flexWrap: "wrap",
  },
  tableRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  rowLabelGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  trackingCode: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1.2,
    backgroundColor: "transparent",
  },
  patientValueRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  relationBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  relationBadgeText: {
    color: "#64748B",
    fontSize: 10,
  },
  amountGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  paidPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  paidPillText: {
    color: "#15803D",
    fontSize: 11,
  },

  /* ── Circular Share Icon Button under Table ── */
  shareRowUnderTable: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 4,
  },
  circularShareBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },

  /* ── Bottom Actions ── */
  bottomActions: {
    gap: 8,
  },
});
