import React, { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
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
import { bookingApi } from "@/src/lib/api/endpoints/booking";
import { haptics } from "@/src/lib/haptics";
import { toPersianDigits, formatPersianNumber } from "@/src/utils/digits";
import {
  filterBookingPaymentDetails,
  isConfirmedBookingStatus,
} from "../utils/bookingPayment";
import { getServerBookingPresentation } from "../utils/bookingPresentation";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.AppointmentPaymentFailed
>;

const paymentStatusLabel = (status: unknown): string => {
  const labels: Record<string, string> = {
    CAPTURED: "پرداخت قطعی ثبت شده",
    PARTIALLY_REFUNDED: "پرداخت قطعی با استرداد جزئی",
    REFUNDED: "وجه بازگردانده شده",
    FAILED: "پرداخت ناموفق",
    CANCELLED: "پرداخت لغو شده",
    EXPIRED: "مهلت پرداخت منقضی شده",
  };
  return labels[String(status)] || String(status || "وضعیت نامشخص");
};

export const AppointmentPaymentFailedScreen: React.FC<Props> = ({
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
  const paymentQuery = useQuery({
    queryKey: ["booking-payment", bookingId],
    queryFn: () => bookingApi.getPayment(bookingId),
    enabled: Boolean(bookingId && bookingQuery.data),
  });
  const serverBooking = bookingQuery.data;
  const paymentDetails = filterBookingPaymentDetails(
    paymentQuery.data,
    serverBooking,
  );
  const presentation = getServerBookingPresentation(serverBooking, paymentDetails);
  const intents = paymentDetails.intents;
  // bookingApi.getPayment returns intents newest first.
  const financialIntent = intents.find((intent) =>
    ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(String(intent.status)),
  );
  const refundedIntent = intents.find((intent) => intent.status === "REFUNDED");
  const latestIntent = intents[0];
  const serverConfirmed = Boolean(
    serverBooking && isConfirmedBookingStatus(serverBooking.status),
  );
  const showReceipt = Boolean(serverConfirmed && presentation.capturedPayment);
  const refundedOnly = Boolean(refundedIntent && !presentation.capturedPayment);
  const displayedFinancialIntent = presentation.capturedPayment ?? refundedIntent ?? financialIntent;
  const loading = bookingQuery.isLoading || Boolean(serverBooking && paymentQuery.isLoading);
  const unavailable = bookingQuery.isError || paymentQuery.isError;
  const capturedAmountMinor = displayedFinancialIntent?.amount_minor;
  const capturedAmountTomans = capturedAmountMinor === undefined || capturedAmountMinor === null
    ? null
    : Math.floor(Number(capturedAmountMinor) / 10);
  const paymentReference = presentation.paymentReference !== "—"
    ? presentation.paymentReference
    : typeof latestIntent?.payment_reference === "string"
      ? latestIntent.payment_reference
      : "—";
  const paymentMethod = presentation.paymentMethod !== "—"
    ? presentation.paymentMethod
    : typeof latestIntent?.gateway === "string"
      ? latestIntent.gateway
      : "—";
  const statusLabel = financialIntent
    ? paymentStatusLabel(financialIntent.status)
    : paymentStatusLabel(latestIntent?.status || serverBooking?.status);
  const refunds = paymentDetails.refunds || [];

  useEffect(() => {
    if (loading || unavailable) return;
    if (showReceipt) haptics.success();
    else haptics.error();
  }, [loading, unavailable, showReceipt]);

  const goToAppointments = () => {
    haptics.selection();
    navigationRef.navigate(Routes.Root.Account as any, {
      screen: Routes.Account.AppointmentsHub,
    });
  };

  if (!bookingId || loading || unavailable) {
    return (
      <Screen contentPadding={0} edges={["top", "bottom"]}>
        <View style={styles.stateWrap}>
          <AppText variant="headingSm" weight="bold" color="primary" align="center">
            {!bookingId
              ? "شناسه نوبت در دسترس نیست"
              : unavailable
                ? "وضعیت پرداخت در دسترس نیست"
                : "در حال بازبینی وضعیت پرداخت…"}
          </AppText>
          <AppText variant="captionMd" color="secondary" align="center">
            برای جلوگیری از نمایش رسید یا ادعای استرداد ساختگی، وضعیت سرور بازبینی می‌شود.
          </AppText>
          {bookingId ? (
            <Button
              title="بازبینی مجدد"
              variant="outline"
              onPress={() => {
                void bookingQuery.refetch();
                if (serverBooking) void paymentQuery.refetch();
              }}
            />
          ) : null}
          <Button title="مرکز نوبت‌های من" variant="ghost" onPress={goToAppointments} />
        </View>
      </Screen>
    );
  }

  const title = showReceipt
    ? "پرداخت قطعی و نوبت تأیید شده است"
    : refundedOnly
      ? "وجه این نوبت بازپرداخت شده است"
      : financialIntent && !serverConfirmed
        ? "پرداخت ثبت شده؛ تأیید نوبت نیاز به بازبینی دارد"
        : "پرداخت قطعی برای این نوبت ثبت نشده است";
  const description = showReceipt
    ? "وضعیت قطعی نوبت و پرداخت از سرور تأیید شده است. رسید رسمی از همان وضعیت سرور نمایش داده می‌شود."
    : refundedOnly
      ? "وضعیت بازپرداخت از سرور تأیید شده است؛ رسید پرداخت قطعی نمایش داده نمی‌شود."
      : financialIntent
        ? "وجود تراکنش مالی را نباید با لغو یا استرداد خودکار یکی دانست. وضعیت نوبت و هر استرداد از سرور بازبینی می‌شود."
        : "نتیجه پرداخت قطعی نشده است. اگر وجهی کسر شده باشد، وضعیت استرداد باید جداگانه از سرور بازبینی شود.";

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.badge, showReceipt ? styles.successBadge : styles.errorBadge]}>
          <AppIcon
            name={showReceipt ? "Check" : financialIntent ? "AlertCircle" : "X"}
            size={34}
            color="#FFFFFF"
            strokeWidth={3}
          />
        </View>
        <AppText variant="headingSm" weight="bold" color="primary" align="center">
          {title}
        </AppText>
        <AppText variant="bodySm" color="secondary" align="center" style={styles.description}>
          {description}
        </AppText>

        <View style={[styles.card, { backgroundColor: theme.colors.background.surface }]}>
          <View style={styles.row}>
            <AppText variant="captionMd" color="secondary">وضعیت ثبت‌شده:</AppText>
            <AppText variant="bodySm" weight="bold" color="primary">{statusLabel}</AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="captionMd" color="secondary">کد پیگیری نوبت:</AppText>
            <AppText variant="bodySm" weight="bold" color="primary">
              {toPersianDigits(presentation.bookingNumber)}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="captionMd" color="secondary">مرجع پرداخت:</AppText>
            <AppText variant="bodySm" weight="bold" color="primary">
              {toPersianDigits(paymentReference)}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="captionMd" color="secondary">
              {refundedOnly ? "مبلغ تراکنش بازپرداخت‌شده:" : "مبلغ تراکنش ثبت‌شده:"}
            </AppText>
            <AppText variant="bodySm" weight="bold" color="primary">
              {capturedAmountTomans === null || !Number.isFinite(capturedAmountTomans)
                ? "—"
                : `${formatPersianNumber(capturedAmountTomans)} تومان`}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="captionMd" color="secondary">روش پرداخت:</AppText>
            <AppText variant="bodySm" weight="bold" color="primary">{paymentMethod}</AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="captionMd" color="secondary">استرداد در پاسخ سرور:</AppText>
            <AppText variant="bodySm" weight="bold" color="primary">
              {refunds.length > 0 ? `${toPersianDigits(refunds.length)} مورد ثبت شده` : "موردی ثبت نشده است"}
            </AppText>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.colors.background.surface }]}>
          <View style={styles.doctorRow}>
            <Avatar
              value={null}
              photoUrl={presentation.doctorAvatarUrl}
              fallbackName={presentation.doctorName}
              size="md"
            />
            <View style={styles.doctorText}>
              <AppText variant="bodySm" weight="bold" color="primary">
                {presentation.doctorName}
              </AppText>
              <AppText variant="captionSm" color="secondary">
                {presentation.doctorSpecialty} • {presentation.serviceTitle}
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                {presentation.dateLabel} • {presentation.timeLabel}
              </AppText>
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          {showReceipt ? (
            <Button
              testID="btn-failed-view-receipt"
              title="مشاهده رسید و تأیید نوبت"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() =>
                navigation.replace(Routes.Consultation.AppointmentConfirmation, { bookingId })
              }
            />
          ) : (
            <Button
              testID="btn-failed-retry"
              title="بازگشت و تلاش مجدد برای پرداخت"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => navigation.goBack()}
            />
          )}
          <Button
            testID="btn-failed-appointments"
            title="مرکز نوبت‌های من"
            variant="outline"
            size="md"
            fullWidth
            onPress={goToAppointments}
          />
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stateWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 },
  content: { padding: 20, gap: 16, alignItems: "center" },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  successBadge: { backgroundColor: "#16A34A" },
  errorBadge: { backgroundColor: "#DC2626" },
  description: { lineHeight: 22 },
  card: { width: "100%", borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: "#E2E8F0" },
  row: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", gap: 12 },
  doctorRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  doctorText: { flex: 1, alignItems: "flex-end", gap: 3 },
  actions: { width: "100%", gap: 10, marginTop: 4 },
});
