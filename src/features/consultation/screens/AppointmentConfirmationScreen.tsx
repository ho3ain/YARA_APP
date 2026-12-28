/**
 * AppointmentConfirmationScreen — Post-Payment Thank You & Confirmation Report Screen.
 *
 * Provides deep psychological reassurance and a comprehensive booking report:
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
 * - Automatic Today Tab Sync Banner
 *
 * Strict Navigation Constraints (per spec):
 * - Exactly TWO action buttons:
 *   1. «مشاهده جزئیات قرار ملاقات» (Navigates to AppointmentDetailScreen)
 *   2. «رفتن به صفحه امروز (Today Tab)» (Navigates to Today.Home)
 */

import React, { useEffect } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  Pressable,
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
      topInsetColor="#F8FAFC"
    >
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Top Celebratory Header ── */}
        <View style={styles.celebrationHero}>
          <View style={styles.successBadgeOuter}>
            <View style={styles.successBadgeInner}>
              <AppIcon name="Check" size={36} color="#FFFFFF" strokeWidth={3.2} />
            </View>
          </View>

          <AppText variant="headingSm" weight="bold" color="primary" style={styles.heroTitle}>
            تأیید نهایی و رزرو موفق نوبت
          </AppText>

          <AppText variant="bodySm" color="secondary" style={styles.heroSubtitle}>
            نوبت شما با موفقیت قطعی شد و در پرونده سلامت و تقویم درمانی شما ثبت گردید.
          </AppText>
        </View>

        {/* ── 2. Automatic Today Tab Sync Banner ── */}
        <View style={styles.syncBanner}>
          <View style={styles.syncIconBox}>
            <AppIcon name="Sparkles" size={18} color="#0284C7" />
          </View>
          <View style={styles.syncTextCol}>
            <AppText variant="bodySm" weight="bold" style={{ color: "#0369A1" }}>
              افزوده شد به صفحه امروز
            </AppText>
            <AppText variant="captionSm" style={{ color: "#0284C7", marginTop: 2 }}>
              کارت این نوبت به‌صورت هوشمند در تب امروز قرار گرفت و یادآورهای آن فعال شد.
            </AppText>
          </View>
        </View>

        {/* ── 3. Comprehensive Appointment Report Card ── */}
        <View style={[styles.reportCard, { backgroundColor: theme.colors.background.surface }]}>
          {/* Tracking Number Header */}
          <View style={styles.trackingRow}>
            <View style={styles.trackingTag}>
              <AppIcon name="FileText" size={14} color="#0284C7" />
              <AppText variant="captionSm" weight="bold" style={{ color: "#0284C7" }}>
                کد پیگیری رسمی
              </AppText>
            </View>
            <AppText variant="labelLg" weight="bold" color="primary" style={styles.trackingCode}>
              {toPersianDigits(bookingNumber)}
            </AppText>
          </View>

          <View style={styles.cardDivider} />

          {/* Doctor Profile Block */}
          <View style={styles.doctorBlock}>
            <Avatar
              uri={doctorAvatarUrl}
              name={doctorName}
              size={54}
            />
            <View style={styles.doctorInfoCol}>
              <View style={styles.doctorNameRow}>
                <AppText variant="bodyLg" weight="bold" color="primary">
                  {doctorName}
                </AppText>
                <View style={styles.verifiedBadge}>
                  <AppIcon name="Check" size={11} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              </View>
              <AppText variant="captionMd" color="secondary">
                {doctorSpecialty}
              </AppText>
              <View style={styles.modalityPill}>
                <AppIcon
                  name={isOnline ? "Video" : "MapPin"}
                  size={12}
                  color={isOnline ? "#0284C7" : "#059669"}
                />
                <AppText
                  variant="captionSm"
                  weight="medium"
                  style={{ color: isOnline ? "#0369A1" : "#047857", marginRight: 4 }}
                >
                  {serviceTitle}
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.cardDivider} />

          {/* Key-Value Details Grid */}
          <View style={styles.detailsGrid}>
            {/* Recipient */}
            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name="User" size={14} color="#64748B" />
                <AppText variant="captionMd" color="secondary">
                  دریافت‌کننده خدمت:
                </AppText>
              </View>
              <View style={styles.gridValueCol}>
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

            {/* Date & Time */}
            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name="Calendar" size={14} color="#0284C7" />
                <AppText variant="captionMd" color="secondary">
                  تاریخ و ساعت ویزیت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" style={{ color: "#0284C7" }}>
                {dateLabel} • {timeRangeLabel}
              </AppText>
            </View>

            {/* Estimated Duration */}
            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name="Clock" size={14} color="#64748B" />
                <AppText variant="captionMd" color="secondary">
                  مدت تقریبی جلسه:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="medium" color="primary">
                {toPersianDigits(durationMinutes)} دقیقه
              </AppText>
            </View>

            {/* Location / Meeting Room */}
            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name={isOnline ? "Video" : "MapPin"} size={14} color="#64748B" />
                <AppText variant="captionMd" color="secondary">
                  محل مراجعه / بستر:
                </AppText>
              </View>
              <AppText
                variant="bodySm"
                color="primary"
                style={{ flex: 1, textAlign: "left", lineHeight: 20 }}
                numberOfLines={2}
              >
                {locationDisplay}
              </AppText>
            </View>
          </View>

          <View style={styles.cardDivider} />

          {/* Financial & Transaction Breakdown */}
          <View style={styles.financialSection}>
            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name="CreditCard" size={14} color="#16A34A" />
                <AppText variant="captionMd" color="secondary">
                  مبلغ پرداخت‌شده:
                </AppText>
              </View>
              <AppText variant="labelLg" weight="bold" style={{ color: "#16A34A" }}>
                {formatPersianNumber(amountPaidTomans)} تومان
              </AppText>
            </View>

            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name="ShieldCheck" size={14} color="#16A34A" />
                <AppText variant="captionMd" color="secondary">
                  وضعیت پرداخت:
                </AppText>
              </View>
              <View style={styles.paidBadge}>
                <AppText variant="captionSm" weight="bold" style={{ color: "#15803D" }}>
                  {paymentMethod === "wallet"
                    ? "تسویه از کیف پول سلامت"
                    : "پرداخت موفق شاپرک"}
                </AppText>
              </View>
            </View>

            <View style={styles.gridItemRow}>
              <View style={styles.gridLabelCol}>
                <AppIcon name="Hash" size={14} color="#64748B" />
                <AppText variant="captionMd" color="secondary">
                  شناسه مرجع تراکنش:
                </AppText>
              </View>
              <AppText variant="captionMd" weight="medium" color="secondary">
                {toPersianDigits(paymentReference)}
              </AppText>
            </View>
          </View>
        </View>

        {/* ── 4. Two Exclusive Actions (Strict User Requirement) ── */}
        <View style={styles.exclusiveActionsContainer}>
          {/* Action 1: View Appointment Details */}
          <Button
            testID="btn-confirmation-view-details"
            title="مشاهده جزئیات قرار ملاقات"
            variant="primary"
            size="lg"
            fullWidth
            onPress={handleGoToAppointmentDetail}
          />

          {/* Action 2: Go to Today Tab */}
          <Button
            testID="btn-confirmation-go-today"
            title="رفتن به صفحه امروز (Today Tab)"
            variant="outline"
            size="md"
            fullWidth
            onPress={handleGoToTodayTab}
          />
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 16,
  },
  celebrationHero: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 8,
  },
  successBadgeOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  successBadgeInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    marginTop: 14,
    textAlign: "center",
  },
  heroSubtitle: {
    marginTop: 6,
    textAlign: "center",
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  syncBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#E0F2FE",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#BAE6FD",
    padding: 14,
    gap: 12,
  },
  syncIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#BAE6FD",
    alignItems: "center",
    justifyContent: "center",
  },
  syncTextCol: {
    flex: 1,
    alignItems: "flex-end",
  },
  reportCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 18,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 4,
    gap: 14,
  },
  trackingRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  trackingTag: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F0F9FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  trackingCode: {
    letterSpacing: 1.2,
  },
  cardDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
  },
  doctorBlock: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,
  },
  doctorInfoCol: {
    flex: 1,
    alignItems: "flex-end",
    gap: 4,
  },
  doctorNameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  verifiedBadge: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  modalityPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    marginTop: 2,
  },
  detailsGrid: {
    gap: 12,
  },
  gridItemRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  gridLabelCol: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  gridValueCol: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  relationBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  relationBadgeText: {
    color: "#64748B",
    fontSize: 10,
  },
  financialSection: {
    gap: 10,
  },
  paidBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  exclusiveActionsContainer: {
    gap: 12,
    marginTop: 6,
  },
});
