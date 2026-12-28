/**
 * AppointmentPaymentFailedScreen — Dedicated Full-Screen Failure & Reassurance View.
 *
 * Requirements:
 * - Replaces intrusive Toast on payment failure with a clear, calm, and reassuring full-screen report.
 * - Displays purely numeric official tracking code and booking number.
 * - Reassures the patient regarding 72-hour automated bank refund (Shaparak) or wallet credit.
 * - Summary of doctor, appointment time, and failure reason.
 * - Clear primary retry and secondary calendar return actions.
 */

import React, { useEffect } from "react";
import { StyleSheet, View, ScrollView } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { Button } from "@/src/components/ui/Button";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { toPersianDigits, formatPersianNumber } from "@/src/utils/digits";
import { generateNumericTrackingCode, generateNumericBookingNumber } from "@/src/utils/bookingIdentifiers";
import { haptics } from "@/src/lib/haptics";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.AppointmentPaymentFailed
>;

export const AppointmentPaymentFailedScreen: React.FC<Props> = ({
  route,
  navigation,
}) => {
  const theme = useAppTheme();
  const params = route.params || {
    bookingId: "bk-default",
    amountTomans: 250000,
    trackingCode: generateNumericTrackingCode("error"),
    isWalletTopUp: false,
    paymentMethod: "direct_gateway" as const,
  };

  const bookingId = params.bookingId;
  const bookingNumber = params.bookingNumber || generateNumericBookingNumber();
  const amountTomans = params.amountTomans ?? 0;
  const trackingCode = params.trackingCode || generateNumericTrackingCode("error");
  const isWalletTopUp = Boolean(params.isWalletTopUp);
  const paymentMethod = params.paymentMethod || "direct_gateway";
  const reason = params.reason || "تراکنش توسط درگاه بانکی یا کاربر تکمیل نگردید.";
  const doctorName = params.doctorName || "دکتر سارا احمدی";
  const doctorSpecialty = params.doctorSpecialty || "متخصص قلب و عروق";
  const doctorAvatarUrl = params.doctorAvatarUrl;
  const serviceTitle =
    params.serviceTitle ||
    (params.isOnline ? "مشاوره آنلاین تصویری" : "ویزیت حضوری مطب تخصصی");
  const dateLabel = params.dateLabel || "دوشنبه ۲۶ آذر ۱۴۰۵";
  const timeLabel = params.timeLabel || "۱۱:۰۰";
  const isOnline = params.isOnline ?? false;

  useEffect(() => {
    haptics.error();
  }, []);

  const handleRetryPayment = () => {
    haptics.buttonPress();
    navigation.goBack();
  };

  const handleReturnToBooking = () => {
    haptics.selection();
    navigation.navigate(Routes.Consultation.Booking, {
      doctor_name: doctorName,
    });
  };

  return (
    <Screen
      contentPadding={0}
      edges={["top", "bottom"]}
      topInsetColor={theme.isDark ? theme.colors.background.primary : "#F8FAFC"}
    >
      <ScrollView
        style={[styles.root, { backgroundColor: theme.colors.background.primary }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Top Failure Indicator & Heading ── */}
        <View style={styles.heroSection}>
          <View style={styles.errorBadgeOuter}>
            <View style={styles.errorBadgeInner}>
              <AppIcon name="X" size={38} color="#FFFFFF" strokeWidth={3} />
            </View>
          </View>

          <AppText variant="headingSm" weight="bold" color="primary" style={styles.heroTitle}>
            تراکنش ناموفق پرداخت
          </AppText>

          <AppText variant="bodySm" color="secondary" style={styles.heroSubtitle}>
            فرآیند پرداخت در درگاه بانکی شاپرک تکمیل نگردید و رزرو نهایی نوبت ثبت نشد.
          </AppText>
        </View>

        {/* ── 2. Psychological Reassurance / Refund Policy Card ── */}
        <View
          style={[
            styles.policyCard,
            isWalletTopUp ? styles.policyCardWallet : styles.policyCardGateway,
          ]}
        >
          <View style={styles.policyHeaderRow}>
            <AppIcon
              name={isWalletTopUp ? "Wallet" : "RefreshCw"}
              size={18}
              color={isWalletTopUp ? "#D97706" : "#2563EB"}
            />
            <AppText
              variant="labelMd"
              weight="bold"
              style={{
                color: isWalletTopUp ? "#92400E" : "#1E40AF",
              }}
            >
              {isWalletTopUp
                ? "اطلاعیه انتقال به کیف پول یارا"
                : "ضمانت استرداد خودکار وجه (شاپرک)"}
            </AppText>
          </View>

          <AppText variant="captionMd" style={styles.policyDescription}>
            {isWalletTopUp
              ? "در صورتی که مبلغی از حساب بانکی شما کسر گردیده باشد، وجه ظرف حداکثر ۷۲ ساعت آینده به موجودی کیف پول یارا افزوده خواهد شد و می‌توانید برای نوبت‌ها یا خریدهای بعدی از آن استفاده نمایید."
              : "در صورتی که مبلغ از حساب بانکی شما کسر شده اما نوبت نهایی نشده باشد، بر اساس قوانین بانکی شاپرک، این مبلغ ظرف حداکثر ۷۲ ساعت کاری به صورت خودکار به حساب بانکی مبدا بازگردانده می‌شود."}
          </AppText>
        </View>

        {/* ── 3. Detailed Financial & Transaction Breakdown Card ── */}
        <View
          style={[
            styles.detailsCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          {/* Tracking Number Header */}
          <View style={styles.trackingHeaderRow}>
            <View style={styles.trackingBadge}>
              <AppIcon name="FileText" size={13} color="#DC2626" />
              <AppText variant="captionSm" weight="bold" style={{ color: "#DC2626" }}>
                کد پیگیری تراکنش
              </AppText>
            </View>
            <AppText variant="labelLg" weight="bold" color="primary" style={styles.trackingCodeText}>
              {toPersianDigits(trackingCode)}
            </AppText>
          </View>

          <View style={styles.cardDivider} />

          {/* Details Table */}
          <View style={styles.detailsGrid}>
            <View style={styles.gridRow}>
              <AppText variant="captionMd" color="secondary">
                شماره پیگیری نوبت:
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {toPersianDigits(bookingNumber)}
              </AppText>
            </View>

            <View style={styles.gridRow}>
              <AppText variant="captionMd" color="secondary">
                مبلغ تراکنش:
              </AppText>
              <AppText variant="labelMd" weight="bold" color="primary">
                {formatPersianNumber(amountTomans)} تومان
              </AppText>
            </View>

            <View style={styles.gridRow}>
              <AppText variant="captionMd" color="secondary">
                روش پرداخت انتخابی:
              </AppText>
              <AppText variant="captionMd" weight="bold" color="primary">
                {isWalletTopUp
                  ? "شارژ کیف پول و پرداخت"
                  : paymentMethod === "wallet"
                    ? "کیف پول سلامت یارا"
                    : "پرداخت مستقیم شتاب (شاپرک)"}
              </AppText>
            </View>

            <View style={styles.gridRow}>
              <AppText variant="captionMd" color="secondary">
                وضعیت:
              </AppText>
              <View style={styles.statusChipFailed}>
                <AppText variant="captionSm" weight="bold" style={{ color: "#DC2626" }}>
                  پرداخت ناموفق
                </AppText>
              </View>
            </View>

            <View style={styles.gridRow}>
              <AppText variant="captionMd" color="secondary">
                علت وضعیت:
              </AppText>
              <AppText
                variant="captionMd"
                style={{ color: theme.colors.status.error, fontWeight: "bold", flex: 1, textAlign: "left" }}
                numberOfLines={2}
              >
                {reason}
              </AppText>
            </View>
          </View>

          <View style={styles.cardDivider} />

          {/* Doctor & Appointment Quick Summary */}
          <View style={styles.doctorSummaryRow}>
            <Avatar uri={doctorAvatarUrl} name={doctorName} size={44} />
            <View style={styles.doctorInfoCol}>
              <AppText variant="bodySm" weight="bold" color="primary">
                {doctorName}
              </AppText>
              <AppText variant="captionSm" color="secondary">
                {doctorSpecialty} • {serviceTitle}
              </AppText>
              <AppText variant="captionSm" color="tertiary" style={{ marginTop: 2 }}>
                زمان رزرو: {dateLabel} - ساعت {timeLabel}
              </AppText>
            </View>
          </View>
        </View>

        {/* ── 4. Action Buttons ── */}
        <View style={styles.actionsContainer}>
          <Button
            testID="btn-failed-retry"
            title="تلاش مجدد برای پرداخت"
            variant="primary"
            size="lg"
            fullWidth
            onPress={handleRetryPayment}
          />

          <Button
            testID="btn-failed-calendar"
            title="بازگشت به تقویم نوبت‌دهی"
            variant="outline"
            size="md"
            fullWidth
            onPress={handleReturnToBooking}
          />
        </View>
      </ScrollView>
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
    gap: 16,
  },
  heroSection: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 8,
  },
  errorBadgeOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#DC2626",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  errorBadgeInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#DC2626",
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
  policyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  policyCardWallet: {
    backgroundColor: "#FEF3C7",
    borderColor: "#FDE68A",
  },
  policyCardGateway: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  policyHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  policyDescription: {
    textAlign: "right",
    lineHeight: 20,
    color: "#334155",
  },
  detailsCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  trackingHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  trackingBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  trackingCodeText: {
    letterSpacing: 1.2,
  },
  cardDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
  },
  detailsGrid: {
    gap: 10,
  },
  gridRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  statusChipFailed: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  doctorSummaryRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  doctorInfoCol: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  actionsContainer: {
    gap: 12,
    marginTop: 6,
  },
});
