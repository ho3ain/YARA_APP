/**
 * AppointmentConfirmationScreen — Post-Payment Thank You & Confirmation Report Screen.
 *
 * Provides deep psychological reassurance and a comprehensive booking report:
 * - Single-screen view (No scroll)
 * - Final Confirmation & Celebratory Status
 * - Booking Reference ID / Tracking Number
 * - Doctor / Provider Name & Verified Badge
 * - Specialty & Service Type
 * - Patient / Care Recipient Name & Relationship
 * - Persian Solar Date & Time
 * - Location Address / Online Telehealth Room
 * - Estimated Visit Duration
 * - Paid Amount & Payment Status
 * - Transaction Reference ID & Receipt Reference
 * - Share Appointment Capability (Share text / receipt to external apps)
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
import { generateNumericBookingNumber, generateNumericTrackingCode } from "@/src/utils/bookingIdentifiers";
import { haptics } from "@/src/lib/haptics";
import { celebrate } from "@/src/lib/celebration";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.AppointmentConfirmation
>;

export const AppointmentConfirmationScreen: React.FC<Props> = ({
  route,
  navigation,
}) => {
  const theme = useAppTheme();
  const params = route.params || { bookingId: "bk-default" };

  const bookingId = params.bookingId;
  const bookingNumber = params.bookingNumber || generateNumericBookingNumber();
  const doctorName = params.doctorName || "دکتر سارا احمدی";
  const doctorSpecialty = params.doctorSpecialty || "متخصص قلب و عروق";
  const doctorAvatarUrl = params.doctorAvatarUrl;
  const serviceTitle =
    params.serviceTitle ||
    (params.isOnline ? "مشاوره آنلاین تصویری" : "ویزیت حضوری مطب تخصصی");
  const patientName = params.patientName || "خودم (بیمار اصلی)";
  const patientRelationship = params.patientRelationship;
  const dateLabel = params.dateLabel || "دوشنبه ۲۶ آذر ۱۴۰۵";
  const timeRangeLabel = params.timeRangeLabel || params.timeLabel || "۱۱:۰۰ الی ۱۳:۰۰";
  const locationDisplay =
    params.locationDisplay ||
    (params.isOnline
      ? "اتاق اختصاصی ویزیت تصویری سلامت یارا"
      : "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴");
  const durationMinutes = params.durationMinutes || 30;
  const amountPaidTomans = params.amountPaidTomans ?? 250000;
  const paymentReference = params.paymentReference || generateNumericTrackingCode("wallet");
  const paymentMethod = params.paymentMethod || "wallet";
  const isOnline = params.isOnline ?? false;

  useEffect(() => {
    celebrate("occurrenceCompleted");
    haptics.success();
  }, []);

  const handleShareAppointment = async () => {
    haptics.selection();
    const shareMessage = [
      "🏥 رسید رسمی نوبت سلامت یارا",
      "━━━━━━━━━━━━━━━━━━━━━━",
      `📌 کد پیگیری نوبت: ${toPersianDigits(bookingNumber)}`,
      `👨‍⚕️ پزشک: ${doctorName} (${doctorSpecialty})`,
      `📅 تاریخ و ساعت: ${dateLabel} • ${timeRangeLabel}`,
      `🩺 نوع ویزیت: ${serviceTitle}`,
      `👤 دریافت‌کننده خدمت: ${patientName}${patientRelationship ? ` (${patientRelationship})` : ""}`,
      `📍 محل مراجعه / بستر: ${locationDisplay}`,
      `💳 مبلغ پرداخت‌شده: ${formatPersianNumber(amountPaidTomans)} تومان (پرداخت قطعی)`,
      `🔢 شناسه مرجع پرداخت: ${toPersianDigits(paymentReference)}`,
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
    navigation.navigate(Routes.Consultation.AppointmentDetail, {
      bookingId,
      doctorName,
      doctorSpecialty,
      doctorAvatarUrl,
      clinicName: "کلینیک تخصصی قلب و عروق نوربریج",
      locationAddress: locationDisplay,
      serviceTitle,
      patientName,
      patientRelationship,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      amountPaidTomans,
      isOnline,
    });
  };

  const handleGoToTodayTab = () => {
    haptics.buttonPress();
    navigationRef.navigate(Routes.Tabs.Today, {
      screen: Routes.Today.Home,
    });
  };

  return (
    <Screen
      contentPadding={0}
      edges={["top", "bottom"]}
      topInsetColor={theme.isDark ? "#0F172A" : "#F8FAFC"}
    >
      <View style={[styles.root, { backgroundColor: theme.isDark ? "#0F172A" : "#F8FAFC" }]}>
        {/* ── Top Bar with Share Action ── */}
        <View style={styles.topBar}>
          <Pressable
            onPress={handleShareAppointment}
            style={({ pressed }) => [
              styles.sharePillBtn,
              pressed && { opacity: 0.75 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="اشتراک‌گذاری رسید نوبت"
          >
            <AppIcon name="Share2" size={16} color="#0284C7" strokeWidth={2.4} />
            <AppText variant="captionSm" weight="bold" style={{ color: "#0284C7" }}>
              اشتراک‌گذاری
            </AppText>
          </Pressable>

          <View style={styles.receiptTag}>
            <AppIcon name="ShieldCheck" size={14} color="#16A34A" />
            <AppText variant="captionSm" weight="bold" style={{ color: "#16A34A" }}>
              رسید قطعی
            </AppText>
          </View>
        </View>

        {/* ── 1. Celebratory Hero Header (Compact) ── */}
        <View style={styles.celebrationHero}>
          <View style={styles.successBadgeOuter}>
            <View style={styles.successBadgeInner}>
              <AppIcon name="Check" size={26} color="#FFFFFF" strokeWidth={3.4} />
            </View>
          </View>

          <AppText variant="headingSm" weight="bold" color="primary" style={styles.heroTitle}>
            تأیید نهایی و رزرو موفق نوبت
          </AppText>

          <AppText variant="captionMd" color="secondary" style={styles.heroSubtitle}>
            نوبت شما با موفقیت قطعی شد و در پرونده سلامت شما ثبت گردید.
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
          {/* Table Header: Doctor Profile Cell */}
          <View style={styles.tableHeaderRow}>
            <Avatar
              uri={doctorAvatarUrl}
              name={doctorName}
              size={46}
            />
            <View style={styles.doctorInfoCol}>
              <View style={styles.doctorNameRow}>
                <AppText variant="bodyMd" weight="bold" color="primary">
                  {doctorName}
                </AppText>
                <View style={styles.verifiedBadge}>
                  <AppIcon name="Check" size={10} color="#FFFFFF" strokeWidth={2.6} />
                </View>
              </View>
              <AppText variant="captionSm" color="secondary">
                {doctorSpecialty}
              </AppText>
            </View>

            <View style={styles.modalityBadge}>
              <AppIcon
                name={isOnline ? "Video" : "MapPin"}
                size={12}
                color={isOnline ? "#0284C7" : "#059669"}
              />
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: isOnline ? "#0369A1" : "#047857" }}
              >
                {serviceTitle}
              </AppText>
            </View>
          </View>

          {/* Table Rows Body */}
          <View style={styles.tableBody}>
            {/* Row 1: Tracking Number */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="FileText" size={13} color="#64748B" />
                <AppText variant="captionSm" color="secondary">
                  کد پیگیری نوبت:
                </AppText>
              </View>
              <View style={styles.trackingTag}>
                <AppText variant="captionSm" weight="bold" style={styles.trackingCode}>
                  {toPersianDigits(bookingNumber)}
                </AppText>
              </View>
            </View>

            {/* Row 2: Date & Time */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="Calendar" size={13} color="#0284C7" />
                <AppText variant="captionSm" color="secondary">
                  زمان ویزیت:
                </AppText>
              </View>
              <AppText variant="captionSm" weight="bold" style={{ color: "#0284C7" }}>
                {dateLabel} • {timeRangeLabel}
              </AppText>
            </View>

            {/* Row 3: Recipient / Patient */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="User" size={13} color="#64748B" />
                <AppText variant="captionSm" color="secondary">
                  بیمار:
                </AppText>
              </View>
              <View style={styles.patientValueRow}>
                <AppText variant="captionSm" weight="bold" color="primary">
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

            {/* Row 4: Duration & Location */}
            <View style={[styles.tableRow, styles.tableRowBorder]}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name={isOnline ? "Video" : "MapPin"} size={13} color="#64748B" />
                <AppText variant="captionSm" color="secondary">
                  {isOnline ? "بستر ویزیت:" : "محل مراجعه:"}
                </AppText>
              </View>
              <AppText
                variant="captionSm"
                color="primary"
                weight="medium"
                numberOfLines={1}
                style={{ flex: 1, textAlign: "left" }}
              >
                {locationDisplay} ({toPersianDigits(durationMinutes)} دقیقه)
              </AppText>
            </View>

            {/* Row 5: Payment Amount & Status */}
            <View style={styles.tableRow}>
              <View style={styles.rowLabelGroup}>
                <AppIcon name="CreditCard" size={13} color="#16A34A" />
                <AppText variant="captionSm" color="secondary">
                  مبلغ پرداخت‌شده:
                </AppText>
              </View>
              <View style={styles.amountGroup}>
                <AppText variant="bodySm" weight="bold" style={{ color: "#16A34A" }}>
                  {formatPersianNumber(amountPaidTomans)} تومان
                </AppText>
                <View style={styles.paidPill}>
                  <AppText variant="captionSm" weight="bold" style={styles.paidPillText}>
                    {paymentMethod === "wallet" ? "کیف پول" : "شاپرک"}
                  </AppText>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* ── 3. Bottom Action Buttons ── */}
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
    paddingTop: 8,
    paddingBottom: 20,
  },
  topBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sharePillBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "#BAE6FD",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  receiptTag: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  celebrationHero: {
    alignItems: "center",
    paddingVertical: 4,
  },
  successBadgeOuter: {
    width: 56,
    height: 56,
    borderRadius: 28,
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
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 16,
  },
  heroSubtitle: {
    marginTop: 2,
    textAlign: "center",
    paddingHorizontal: 16,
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
    gap: 10,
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
    gap: 5,
  },
  verifiedBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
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
    paddingHorizontal: 12,
  },
  tableRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    gap: 8,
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
  trackingTag: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  trackingCode: {
    color: "#0F172A",
    letterSpacing: 0.8,
  },
  patientValueRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  relationBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 1,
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
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  paidPillText: {
    color: "#15803D",
    fontSize: 10,
  },

  /* ── Bottom Actions ── */
  bottomActions: {
    gap: 8,
  },
});
