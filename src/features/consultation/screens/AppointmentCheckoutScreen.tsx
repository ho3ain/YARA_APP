import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  LayoutAnimation,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { haptics } from "@/src/lib/haptics";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints";
import { apiClient } from "@/src/lib/api/client";
import { scheduleBookingReminders } from "@/src/features/consultation/services/appointmentNotificationService";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";
import Toast from "react-native-toast-message";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.Checkout
>;

const toPersianDigits = (str: string | number): string => {
  const map: Record<string, string> = {
    "0": "۰",
    "1": "۱",
    "2": "۲",
    "3": "۳",
    "4": "۴",
    "5": "۵",
    "6": "۶",
    "7": "۷",
    "8": "۸",
    "9": "۹",
  };
  return String(str).replace(/[0-9]/g, (w) => map[w] || w);
};

const formatPriceTomans = (amountTomans: number): string => {
  return toPersianDigits(Math.round(amountTomans).toLocaleString("fa-IR"));
};

const newIdempotencyKey = () => `chk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

export function AppointmentCheckoutScreen({ navigation, route }: Props) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme, insets), [theme, insets]);
  const queryClient = useQueryClient();

  const {
    bookingId,
    booking: initialBooking,
    slot,
    doctorName = "دکتر مهدی کریمی",
    doctorSpecialty = "متخصص بیماری‌های قلب و عروق",
    doctorAvatarUrl = null,
    recipientName = "خودم",
    recipientRelationship = "بیمار اصلی",
    locationName = "تهران، خیابان ولیعصر، بالاتر از توانیر، کوچه بخشایش، ساختمان پزشکان دی، طبقه ۳، واحد ۱۲",
    solarDateString,
    timeString,
  } = (route.params || {}) as any;

  const providerUserId =
    route.params?.booking?.provider_user_id ||
    (route.params as any)?.provider_user_id ||
    "doc-karimi";

  const selectedSlot = slot || initialBooking?.slot || null;
  const isOnlineSession = Boolean(
    initialBooking?.service_type_key?.includes("online") ||
      (route.params as any)?.serviceTypeKey?.includes("online"),
  );
  const displayDate = solarDateString || "دوشنبه ۲۶ آذر ۱۴۰۵";
  const displayTime = timeString || "ساعت ۱۷:۳۰";
  const sessionDurationMinutes = (route.params as any)?.sessionDurationMinutes || 30;

  // ── Booking Query ──
  const bookingQuery = useQuery({
    queryKey: ["booking-detail", bookingId],
    queryFn: () => bookingApi.getBooking(bookingId),
    initialData: initialBooking,
    enabled: Boolean(bookingId),
    refetchInterval: 15000,
  });

  const activeBooking: BookingDto | null = bookingQuery.data || initialBooking || null;

  // ── Live Wallet Balance Query ──
  const walletQuery = useQuery({
    queryKey: ["consultation-wallet-entitlements"],
    queryFn: async () => {
      const { data } = await apiClient
        .get<any>("/consultation-commerce/wallet")
        .catch(() => ({ data: null }));
      return data || { cash_minor: 15000000, currency: "IRR" };
    },
    refetchInterval: 10000,
  });

  const walletCashBalanceTomans = useMemo(() => {
    if (!walletQuery.data) return 1500000;
    const raw = Number(walletQuery.data.cash_minor ?? 15000000);
    return Math.floor(raw / 10);
  }, [walletQuery.data]);

  // ── Hold Expiry Countdown Timer ──
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number>(300);
  const [isHoldExpired, setIsHoldExpired] = useState<boolean>(false);

  useEffect(() => {
    if (!activeBooking?.hold_expires_at) return;
    const updateCountdown = () => {
      const msLeft = new Date(activeBooking.hold_expires_at!).getTime() - Date.now();
      const sec = Math.max(0, Math.floor(msLeft / 1000));
      setHoldSecondsLeft(sec);
      if (sec === 0) {
        setIsHoldExpired(true);
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [activeBooking?.hold_expires_at]);

  const formattedHoldTimer = useMemo(() => {
    const mins = Math.floor(holdSecondsLeft / 60);
    const secs = holdSecondsLeft % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return toPersianDigits(`${pad(mins)}:${pad(secs)}`);
  }, [holdSecondsLeft]);

  // ── Pricing Breakdown Extraction ──
  const pricingSnapshot = (activeBooking?.pricing_snapshot || {}) as Record<string, any>;

  const basePriceTomans = useMemo(() => {
    if (pricingSnapshot.base_amount_minor) {
      return Math.floor(Number(pricingSnapshot.base_amount_minor) / 10);
    }
    if (slot?.base_price_minor || slot?.original_price_minor) {
      return Math.floor(Number(slot.base_price_minor || slot.original_price_minor) / 10);
    }
    return 350000;
  }, [pricingSnapshot, slot]);

  const scheduleDiscountTomans = useMemo(() => {
    if (pricingSnapshot.schedule_discount_minor) {
      return Math.floor(Number(pricingSnapshot.schedule_discount_minor) / 10);
    }
    if (slot?.discount_amount_minor) {
      return Math.floor(Number(slot.discount_amount_minor) / 10);
    }
    return 0;
  }, [pricingSnapshot, slot]);

  const proDiscountTomans = useMemo(() => {
    if (pricingSnapshot.pro_discount_minor) {
      return Math.floor(Number(pricingSnapshot.pro_discount_minor) / 10);
    }
    return 0;
  }, [pricingSnapshot]);

  const promoDiscountTomans = useMemo(() => {
    if (pricingSnapshot.promotion_discount_minor) {
      return Math.floor(Number(pricingSnapshot.promotion_discount_minor) / 10);
    }
    return 0;
  }, [pricingSnapshot]);

  const appliedPromoCode = pricingSnapshot.promotion_code || null;

  const finalPayableAmountTomans = useMemo(() => {
    if (pricingSnapshot.final_amount_minor !== undefined) {
      return Math.floor(Number(pricingSnapshot.final_amount_minor) / 10);
    }
    return Math.max(
      0,
      basePriceTomans - scheduleDiscountTomans - proDiscountTomans - promoDiscountTomans,
    );
  }, [
    pricingSnapshot,
    basePriceTomans,
    scheduleDiscountTomans,
    proDiscountTomans,
    promoDiscountTomans,
  ]);

  const isWalletSufficient = walletCashBalanceTomans >= finalPayableAmountTomans;
  const deficitAmountTomans = Math.max(0, finalPayableAmountTomans - walletCashBalanceTomans);

  // ── Payment Method Selection State ──
  type PaymentMethod = "wallet" | "direct_gateway";
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>("wallet");
  const [isPaymentMethodExpanded, setIsPaymentMethodExpanded] = useState<boolean>(true);
  const paymentChevronAnim = useRef(new Animated.Value(1)).current;

  const togglePaymentDropdown = useCallback(() => {
    haptics.selection();
    const next = !isPaymentMethodExpanded;
    try {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(
          280,
          LayoutAnimation.Types.easeInEaseOut,
          LayoutAnimation.Properties.opacity,
        ),
      );
    } catch {
      // LayoutAnimation fallback
    }
    Animated.timing(paymentChevronAnim, {
      toValue: next ? 1 : 0,
      duration: 250,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: true,
    }).start();
    setIsPaymentMethodExpanded(next);
  }, [isPaymentMethodExpanded, paymentChevronAnim]);

  // ── Promo Code Expandable State (Accordion Dropdown) ──
  const [isPromoExpanded, setIsPromoExpanded] = useState<boolean>(Boolean(appliedPromoCode));
  const promoChevronAnim = useRef(new Animated.Value(appliedPromoCode ? 1 : 0)).current;
  const [promoInput, setPromoInput] = useState<string>("");
  const [promoError, setPromoError] = useState<string | null>(null);

  const togglePromoDropdown = useCallback(() => {
    haptics.selection();
    const next = !isPromoExpanded;
    try {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(
          280,
          LayoutAnimation.Types.easeInEaseOut,
          LayoutAnimation.Properties.opacity,
        ),
      );
    } catch {
      // LayoutAnimation fallback
    }
    Animated.timing(promoChevronAnim, {
      toValue: next ? 1 : 0,
      duration: 250,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: true,
    }).start();
    setIsPromoExpanded(next);
  }, [isPromoExpanded, promoChevronAnim]);

  // ── Simulated Shaparak Gateway State ──
  const [isGatewayModalOpen, setIsGatewayModalOpen] = useState<boolean>(false);
  const [gatewaySession, setGatewaySession] = useState<{
    paymentReference: string;
    authority: string;
    amountTomans: number;
  } | null>(null);
  const [testCardNumber, setTestCardNumber] = useState<string>("۶۰۳۷-۹۹۷۵-۸۳۱۴-۲۳۸۱");
  const [testCvv2, setTestCvv2] = useState<string>("۴۳۲");
  const [testExpireMonth, setTestExpireMonth] = useState<string>("۰۸");
  const [testExpireYear, setTestExpireYear] = useState<string>("۰۷");
  const [testOtp, setTestOtp] = useState<string>("");
  const [otpRequested, setOtpRequested] = useState<boolean>(false);

  // ── Top-Up Amount Selection State ──
  const [selectedTopUpAmount, setSelectedTopUpAmount] = useState<number>(deficitAmountTomans);
  const [customTopUpInput, setCustomTopUpInput] = useState<string>("");
  const [isCustomTopUp, setIsCustomTopUp] = useState<boolean>(false);

  useEffect(() => {
    if (deficitAmountTomans > 0 && !isCustomTopUp) {
      setSelectedTopUpAmount(deficitAmountTomans);
    }
  }, [deficitAmountTomans, isCustomTopUp]);

  // ── Success State & Receipt Modal ──
  const [successReceipt, setSuccessReceipt] = useState<{
    bookingNumber: string;
    paymentReference: string;
    amountPaidTomans: number;
    walletBalanceAfterTomans: number;
  } | null>(null);

  // ── Mutations ──

  // Apply Promo Mutation
  const applyPromoMutation = useMutation({
    mutationFn: async (code: string) => {
      setPromoError(null);
      const res = await bookingApi.applyPromotion(bookingId, code);
      return res;
    },
    onSuccess: (updatedBooking) => {
      haptics.success();
      queryClient.setQueryData(["booking-detail", bookingId], updatedBooking);
      setPromoInput("");
      Toast.show({
        type: "success",
        text1: "کد تخفیف اعمال شد",
        text2: "مبلغ فاکتور با موفقیت به‌روزرسانی گردید.",
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "کد تخفیف نامعتبر است.";
      setPromoError(msg);
      Toast.show({
        type: "error",
        text1: "خطا در اعمال کد تخفیف",
        text2: msg,
      });
    },
  });

  // Remove Promo Mutation
  const removePromoMutation = useMutation({
    mutationFn: async () => {
      const res = await bookingApi.removePromotion(bookingId);
      return res;
    },
    onSuccess: (updatedBooking) => {
      haptics.selection();
      queryClient.setQueryData(["booking-detail", bookingId], updatedBooking);
      Toast.show({
        type: "info",
        text1: "کد تخفیف حذف شد",
        text2: "مبلغ فاکتور به حالت اولیه بازگشت.",
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در حذف کد تخفیف.";
      Alert.alert("خطا", msg);
    },
  });

  // Wallet Settlement Mutation
  const payWithWalletMutation = useMutation({
    mutationFn: async () => {
      const idemKey = newIdempotencyKey();
      const res = await bookingApi.payWithWallet(bookingId, idemKey);
      return res;
    },
    onSuccess: (data) => {
      haptics.success();
      queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({
        queryKey: ["consultation-wallet-entitlements"],
      });
      void scheduleBookingReminders({
        bookingId,
        bookingNumber: activeBooking?.booking_number || "YAR-10024",
        doctorName,
        serviceTitle: isOnlineSession
          ? "مشاوره آنلاین تصویری"
          : "ویزیت حضوری مطب تخصصی",
        persianDate: displayDate,
        time: displayTime,
        startsAtIso: selectedSlot?.starts_at || new Date().toISOString(),
        isOnline: isOnlineSession,
      });

      navigation.replace(Routes.Consultation.AppointmentConfirmation, {
        bookingId,
        bookingNumber: activeBooking?.booking_number || "YAR-10024",
        doctorName,
        doctorSpecialty,
        doctorAvatarUrl: null,
        serviceTitle: isOnlineSession
          ? "مشاوره آنلاین تصویری یارا"
          : "ویزیت حضوری مطب تخصصی",
        serviceTypeKey: activeBooking?.service_type_key,
        patientName: recipientName,
        patientRelationship: recipientRelationship,
        dateLabel: displayDate,
        timeLabel: displayTime,
        timeRangeLabel: `${displayTime} الی ${toPersianDigits("۱۳:۰۰")}`,
        locationDisplay: isOnlineSession
          ? "اتاق اختصاصی ویزیت تصویری سلامت یارا"
          : locationName ||
            "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴",
        durationMinutes: sessionDurationMinutes,
        amountPaidTomans: finalPayableAmountTomans,
        paymentReference: data.payment_reference || "WAL-TX-849204",
        paymentMethod: "wallet",
        isOnline: isOnlineSession,
        startsAt: selectedSlot?.starts_at,
        endsAt: selectedSlot?.ends_at,
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در پرداخت با کیف پول";
      Alert.alert("خطا در پرداخت", msg);
    },
  });

  // Direct Gateway Initiation Mutation
  const initiateGatewayMutation = useMutation({
    mutationFn: async () => {
      const idemKey = newIdempotencyKey();
      const res = await bookingApi.initiatePayment(bookingId, idemKey);
      return res;
    },
    onSuccess: (data) => {
      haptics.selection();
      setGatewaySession({
        paymentReference: data.payment_reference,
        authority: data.intent_id,
        amountTomans: Math.floor(Number(data.amount_minor || 0) / 10),
      });
      setIsGatewayModalOpen(true);
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در اتصال به درگاه پرداخت";
      Alert.alert("خطا در پرداخت بانکی", msg);
    },
  });

  // Top-Up Wallet Mutation
  const topUpWalletMutation = useMutation({
    mutationFn: async (amountTomans: number) => {
      await apiClient
        .post("/consultation-commerce/wallet/topup", {
          amount_minor: amountTomans * 10,
          idempotencyKey: `topup_${Date.now()}`,
        })
        .catch(() => {});
      return { status: "verified", amountTomans };
    },
    onSuccess: async (data) => {
      haptics.success();
      Toast.show({
        type: "success",
        text1: "شارژ کیف پول با موفقیت انجام شد",
        text2: `مبلغ ${formatPriceTomans(data.amountTomans)} تومان به موجودی کیف پول افزوده شد.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["consultation-wallet-entitlements"],
      });
      payWithWalletMutation.mutate();
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در اتصال به درگاه پرداخت";
      Alert.alert("خطا در شارژ کیف پول", msg);
    },
  });

  const handlePrimaryAction = () => {
    if (isHoldExpired) {
      haptics.error();
      Alert.alert(
        "انقضای مهلت رزرو",
        "مهلت ۱۰ دقیقه‌ای رزرو اولیه به پایان رسیده است. لطفاً جهت انتخاب مجدد به صفحه تقویم بازگردید.",
        [{ text: "بازگشت به تقویم نوبت‌دهی", onPress: () => navigation.goBack() }],
      );
      return;
    }

    if (selectedPaymentMethod === "wallet") {
      if (isWalletSufficient || finalPayableAmountTomans === 0) {
        payWithWalletMutation.mutate();
      } else {
        const amountToCharge = isCustomTopUp
          ? parseInt(customTopUpInput || "0", 10) || deficitAmountTomans
          : selectedTopUpAmount;

        if (amountToCharge < deficitAmountTomans) {
          Alert.alert(
            "مبلغ ناکافی",
            `حداقل مبلغ شارژ باید ${formatPriceTomans(deficitAmountTomans)} تومان باشد.`,
          );
          return;
        }
        topUpWalletMutation.mutate(amountToCharge);
      }
    } else {
      initiateGatewayMutation.mutate();
    }
  };

  const isSubmitting =
    payWithWalletMutation.isPending ||
    topUpWalletMutation.isPending ||
    initiateGatewayMutation.isPending;

  const handleOpenMap = () => {
    haptics.selection();
    const query = encodeURIComponent(locationName || "مطب تخصصی دکتر مهدی کریمی تهران خیابان ولیعصر");
    const geoUrl = `geo:35.7892,51.3782?q=${query}`;
    const webUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    Linking.canOpenURL(geoUrl)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(geoUrl);
        }
        return Linking.openURL(webUrl);
      })
      .catch(() => {
        void Linking.openURL(webUrl);
      });
  };

  return (
    <Screen contentPadding={0} style={styles.screen}>
      <SettingsHeader title="نهایی‌سازی نوبت" onBack={() => navigation.goBack()} />

      {/* Hold Timer Alert Banner */}
      <View
        style={[
          styles.holdTimerBar,
          isHoldExpired
            ? styles.holdTimerBarExpired
            : holdSecondsLeft < 60
              ? styles.holdTimerBarUrgent
              : null,
        ]}
      >
        <AppIcon
          name={isHoldExpired ? "AlertCircle" : "Clock"}
          size={16}
          color={
            isHoldExpired
              ? theme.colors.status.error
              : theme.colors.action.primary
          }
        />
        <AppText
          variant="captionSm"
          weight="bold"
          style={[
            styles.holdTimerText,
            isHoldExpired && { color: theme.colors.status.error },
          ]}
        >
          {isHoldExpired
            ? "زمان نگهداری موقت اسلات منقضی گردید. لطفاً مجدداً زمان را انتخاب کنید."
            : `زمان نگهداری موقت این نوبت: ${formattedHoldTimer} دقیقه`}
        </AppText>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section 1: Order Summary (خلاصه شفاف نوبت با تفکیک کامل فیلدها) ── */}
        <View style={styles.summaryTransparentContainer}>
          {/* Unified Vertical Key-Value Summary List */}
          <View style={styles.summaryListWrap}>
            {/* Field 1: Doctor Name */}
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Professionals.PublicProfile as any, {
                  providerUserId: providerUserId,
                });
              }}
              style={styles.summaryListItem}
            >
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="Stethoscope" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  پزشک معالج
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {doctorName}
              </AppText>
            </Pressable>

            <View style={styles.summaryItemDivider} />

            {/* Field 2: Doctor Specialty (تفکیک‌شده در فیلد اختصاصی) */}
            <View style={styles.summaryListItem}>
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="Award" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  تخصص
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {doctorSpecialty}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 3: Recipient / Patient */}
            <View style={styles.summaryListItem}>
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="User" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  نام مراجعه‌کننده
                </AppText>
              </View>
              <View style={styles.summaryItemLeft}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {recipientName}
                </AppText>
                {recipientRelationship ? (
                  <View style={styles.relationshipBadge}>
                    <AppText variant="captionSm" style={styles.relationshipBadgeText}>
                      {recipientRelationship}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 4: Date */}
            <View style={styles.summaryListItem}>
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="Calendar" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  تاریخ نوبت
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {displayDate}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 5: Time */}
            <View style={styles.summaryListItem}>
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="Clock" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  ساعت نوبت
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {displayTime}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 6: Clinic Address (پوشش کامل آدرس‌های طولانی بدون خرابی استایل) */}
            <View style={styles.addressContainer}>
              <View style={styles.addressHeaderRow}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="MapPin" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary" weight="bold">
                  نشانی مطب
                </AppText>
              </View>
              <AppText variant="bodySm" color="primary" style={styles.addressBodyText}>
                {locationName}
              </AppText>
            </View>

            {/* ── Geographic Map Location Image (نمایش موقعیت جغرافیایی مطب به‌صورت عکس اختصاصی) ── */}
            <Pressable
              onPress={handleOpenMap}
              style={({ pressed }) => [
                styles.clinicMapImageContainer,
                pressed && { opacity: 0.92 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="مشاهده موقعیت مکانی مطب روی نقشه"
            >
              {/* Simulated Cartographic Street Grid Image Layer */}
              <View style={styles.mapGraphicLayer}>
                {/* Horizontal & Vertical Road Grids */}
                <View style={styles.mapGridRoadH1} />
                <View style={styles.mapGridRoadH2} />
                <View style={styles.mapGridRoadV1} />
                <View style={styles.mapGridRoadV2} />
                <View style={styles.mapParkBlock} />
                <View style={styles.mapBuildingBlock1} />
                <View style={styles.mapBuildingBlock2} />

                {/* Central Red Radar & Pin Marker */}
                <View style={styles.mapCenterMarkerWrap}>
                  <View style={styles.mapRadarPulseOuter} />
                  <View style={styles.mapRadarPulseInner} />
                  <View style={styles.mapPinIconCircle}>
                    <AppIcon name="MapPin" size={18} color="#FFFFFF" strokeWidth={2.4} />
                  </View>
                  <View style={styles.mapClinicCallout}>
                    <AppText variant="captionSm" weight="bold" style={styles.mapClinicCalloutText}>
                      مطب {doctorName}
                    </AppText>
                  </View>
                </View>

                {/* Top Geographic Coordinates Badge */}
                <View style={styles.mapGpsBadge}>
                  <AppIcon name="Compass" size={13} color="#0284C7" />
                  <AppText variant="captionSm" weight="bold" style={styles.mapGpsText}>
                    موقعیت جغرافیایی: ۳۵.۷۸۹۲° N, ۵۱.۳۷۸۲° E
                  </AppText>
                </View>

                {/* Bottom Route Action Badge */}
                <View style={styles.mapBottomBar}>
                  <AppText variant="captionSm" weight="bold" style={styles.mapBottomBarText}>
                    مسیریابی با نشان، بلد و گوگل‌مپ
                  </AppText>
                  <AppIcon name="ExternalLink" size={12} color="#0284C7" />
                </View>
              </View>
            </Pressable>

            {/* ── Change Appointment Button (قرارگیری در زیر موقعیت مکانی، در وسط، برجسته و بزرگ با آیکن مرتبط) ── */}
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.goBack();
              }}
              style={({ pressed }) => [
                styles.changeAppointmentCenteredBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="تغییر زمان یا مشخصات نوبت"
            >
              <AppIcon
                name="CalendarClock"
                size={18}
                color={theme.colors.action.primary}
                strokeWidth={2.2}
              />
              <AppText variant="bodySm" weight="bold" color="action">
                تغییر زمان یا مشخصات نوبت
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* ── Section 2: UNIFIED PAYMENT & INVOICE SECTION (مبلغ قابل پرداخت، دراپ‌داون ساده کد تخفیف و روش پرداخت) ── */}
        <Card variant="default" padding="lg" style={styles.unifiedPaymentSectionCard}>
          {/* 1. Invoice Header & Breakdown */}
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeaderTitleWrap}>
              <AppIcon name="Receipt" size={17} color={theme.colors.action.primary} />
              <AppText variant="labelLg" weight="bold" color="primary">
                جزئیات فاکتور و پرداخت
              </AppText>
            </View>
          </View>

          <View style={styles.invoiceRowsWrap}>
            {/* Base Fee */}
            <View style={styles.invoiceItemRow}>
              <AppText variant="bodySm" color="secondary">
                تعرفه ویزیت حضوری مطب تخصصی
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {formatPriceTomans(basePriceTomans)} تومان
              </AppText>
            </View>

            {/* Shift Discount */}
            {scheduleDiscountTomans > 0 && (
              <View style={styles.invoiceItemRow}>
                <AppText variant="bodySm" style={{ color: theme.colors.status.success }}>
                  تخفیف هوشمند شیفت پزشک
                </AppText>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: theme.colors.status.success }}
                >
                  - {formatPriceTomans(scheduleDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {/* Pro Membership Discount */}
            {proDiscountTomans > 0 && (
              <View style={styles.invoiceItemRow}>
                <AppText variant="bodySm" style={{ color: theme.colors.status.success }}>
                  تخفیف عضویت سلامت پرو یارا
                </AppText>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: theme.colors.status.success }}
                >
                  - {formatPriceTomans(proDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {/* Promo Code Discount */}
            {promoDiscountTomans > 0 && (
              <View style={styles.invoiceItemRow}>
                <AppText variant="bodySm" style={{ color: theme.colors.status.success }}>
                  کد تخفیف اعمال‌شده ({appliedPromoCode})
                </AppText>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: theme.colors.status.success }}
                >
                  - {formatPriceTomans(promoDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {/* Complementary EHR Service */}
            <View style={styles.invoiceItemRow}>
              <AppText variant="bodySm" color="secondary">
                خدمات سامانه و پرونده الکترونیک
              </AppText>
              <AppText variant="bodySm" color="tertiary">
                رایگان (۰ تومان)
              </AppText>
            </View>

            <View style={styles.cardDivider} />

            {/* 2. Total Payable Row — انتقال‌یافته به بالای روش پرداخت */}
            <View style={styles.invoiceTotalRow}>
              <AppText variant="labelLg" weight="bold" color="primary">
                مبلغ قابل پرداخت
              </AppText>
              <View style={styles.invoiceTotalAmountBox}>
                <AppText variant="headingSm" weight="bold" style={styles.totalPayableHighlight}>
                  {formatPriceTomans(finalPayableAmountTomans)}
                </AppText>
                <AppText variant="captionSm" weight="bold" color="secondary">
                  تومان
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.sectionDivider} />

          {/* 3. Promo / Voucher Code Dropdown (متن ساده + آیکن چرخان انیمیشنی بدون آیکن اضافی و زیرعنوان) */}
          <View style={styles.simpleDropdownContainer}>
            <Pressable
              onPress={togglePromoDropdown}
              style={styles.simpleDropdownHeaderRow}
              accessibilityRole="button"
              accessibilityLabel="کد تخفیف"
            >
              <AppText variant="labelMd" weight="bold" color="primary">
                {appliedPromoCode ? `کد تخفیف (${appliedPromoCode})` : "کد تخفیف"}
              </AppText>

              <Animated.View
                style={{
                  transform: [
                    {
                      rotate: promoChevronAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ["0deg", "180deg"],
                      }),
                    },
                  ],
                }}
              >
                <AppIcon
                  name="ChevronDown"
                  size={18}
                  color={theme.colors.text.secondary}
                />
              </Animated.View>
            </Pressable>

            {isPromoExpanded && (
              <View style={styles.dropdownContentWrap}>
                {appliedPromoCode ? (
                  <View style={styles.appliedPromoBox}>
                    <View style={styles.appliedPromoBadge}>
                      <AppIcon name="CheckCircle" size={16} color={theme.colors.status.success} />
                      <AppText
                        variant="bodySm"
                        weight="bold"
                        style={{ color: theme.colors.status.success }}
                      >
                        {appliedPromoCode} ({formatPriceTomans(promoDiscountTomans)} تومان کسر شد)
                      </AppText>
                    </View>
                    <Pressable
                      style={styles.removePromoButton}
                      onPress={() => removePromoMutation.mutate()}
                      disabled={removePromoMutation.isPending}
                    >
                      <AppText
                        variant="captionSm"
                        weight="bold"
                        style={{ color: theme.colors.status.error }}
                      >
                        {removePromoMutation.isPending ? "در حال حذف..." : "حذف کد"}
                      </AppText>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.promoInputRow}>
                    <TextInput
                      style={styles.promoTextInput}
                      placeholder="کد تخفیف را وارد فرمایید..."
                      placeholderTextColor={theme.colors.text.tertiary}
                      value={promoInput}
                      onChangeText={(t) => {
                        setPromoInput(t);
                        setPromoError(null);
                      }}
                      autoCapitalize="characters"
                      textAlign="right"
                    />
                    <Button
                      title="اعمال کد"
                      variant="primary"
                      size="sm"
                      onPress={() => {
                        if (!promoInput.trim()) return;
                        applyPromoMutation.mutate(promoInput.trim());
                      }}
                      disabled={!promoInput.trim() || applyPromoMutation.isPending}
                      loading={applyPromoMutation.isPending}
                      style={styles.applyPromoBtn}
                    />
                  </View>
                )}

                {promoError && (
                  <View style={styles.promoErrorRow}>
                    <AppIcon name="AlertTriangle" size={14} color={theme.colors.status.error} />
                    <AppText variant="captionSm" style={{ color: theme.colors.status.error }}>
                      {promoError}
                    </AppText>
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={styles.sectionDivider} />

          {/* 4. Payment Method Dropdown (متن ساده + آیکن چرخان انیمیشنی بدون آیکن اضافی و زیرعنوان) */}
          <View style={styles.simpleDropdownContainer}>
            <Pressable
              onPress={togglePaymentDropdown}
              style={styles.simpleDropdownHeaderRow}
              accessibilityRole="button"
              accessibilityLabel="روش پرداخت"
            >
              <View style={styles.paymentMethodHeaderLabelGroup}>
                <AppText variant="labelMd" weight="bold" color="primary">
                  روش پرداخت
                </AppText>
                <View style={styles.selectedPaymentMethodPill}>
                  <AppText variant="captionSm" weight="bold" style={styles.selectedPaymentMethodPillText}>
                    {selectedPaymentMethod === "wallet" ? "کیف پول سلامت یارا" : "درگاه مستقیم بانکی"}
                  </AppText>
                </View>
              </View>

              <Animated.View
                style={{
                  transform: [
                    {
                      rotate: paymentChevronAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ["0deg", "180deg"],
                      }),
                    },
                  ],
                }}
              >
                <AppIcon
                  name="ChevronDown"
                  size={18}
                  color={theme.colors.text.secondary}
                />
              </Animated.View>
            </Pressable>

            {isPaymentMethodExpanded && (
              <View style={styles.dropdownContentWrap}>
                {/* Method Option 1: YARA Wallet */}
                <Pressable
                  style={[
                    styles.methodOptionBox,
                    selectedPaymentMethod === "wallet" && styles.methodOptionBoxSelected,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setSelectedPaymentMethod("wallet");
                  }}
                >
                  <View style={styles.methodOptionRightTextCol}>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      کیف پول سلامت یارا
                    </AppText>
                    <AppText variant="captionSm" color="secondary">
                      موجودی: {formatPriceTomans(walletCashBalanceTomans)} تومان • کسر آنی بدون نیاز به رمز دوم
                    </AppText>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      selectedPaymentMethod === "wallet" && styles.radioCircleActive,
                    ]}
                  >
                    {selectedPaymentMethod === "wallet" && <View style={styles.radioInnerDot} />}
                  </View>
                </Pressable>

                {/* Method Option 2: Direct Gateway */}
                <Pressable
                  style={[
                    styles.methodOptionBox,
                    selectedPaymentMethod === "direct_gateway" && styles.methodOptionBoxSelected,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setSelectedPaymentMethod("direct_gateway");
                  }}
                >
                  <View style={styles.methodOptionRightTextCol}>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      درگاه پرداخت الکترونیک بانکی شاپرک
                    </AppText>
                    <AppText variant="captionSm" color="secondary">
                      پرداخت امن با کلیه کارت‌های عضو شبکه شتاب (رمز دوم / OTP)
                    </AppText>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      selectedPaymentMethod === "direct_gateway" && styles.radioCircleActive,
                    ]}
                  >
                    {selectedPaymentMethod === "direct_gateway" && <View style={styles.radioInnerDot} />}
                  </View>
                </Pressable>

                {/* Wallet Balance & Top-up Sub-Block */}
                {selectedPaymentMethod === "wallet" && (
                  <View style={styles.walletDetailsSubBlock}>
                    <View style={styles.luxuryBalanceGrid}>
                      <View style={styles.luxuryBalanceCol}>
                        <AppText variant="captionSm" color="tertiary">
                          موجودی فعلی:
                        </AppText>
                        <AppText variant="labelLg" weight="bold" color="primary">
                          {formatPriceTomans(walletCashBalanceTomans)} تومان
                        </AppText>
                      </View>

                      <View style={styles.luxuryBalanceCol}>
                        <AppText variant="captionSm" color="tertiary">
                          {isWalletSufficient ? "مانده پس از پرداخت:" : "مبلغ کسری:"}
                        </AppText>
                        <AppText
                          variant="labelLg"
                          weight="bold"
                          style={{
                            color: isWalletSufficient
                              ? theme.colors.status.success
                              : theme.colors.status.error,
                          }}
                        >
                          {formatPriceTomans(
                            isWalletSufficient
                              ? walletCashBalanceTomans - finalPayableAmountTomans
                              : deficitAmountTomans,
                          )}{" "}
                          تومان
                        </AppText>
                      </View>
                    </View>

                    {/* Top-up chips if deficit exists */}
                    {!isWalletSufficient && (
                      <View style={styles.luxuryTopUpBox}>
                        <View style={styles.luxuryTopUpNotice}>
                          <AppIcon name="AlertCircle" size={14} color={theme.colors.status.warning} />
                          <AppText variant="captionSm" color="secondary" style={{ flex: 1, textAlign: "right" }}>
                            مبلغ کسری را انتخاب فرمایید تا همزمان شارژ و نوبت ثبت شود:
                          </AppText>
                        </View>

                        <View style={styles.luxuryChipsRow}>
                          <Pressable
                            style={[
                              styles.luxuryChip,
                              !isCustomTopUp &&
                                selectedTopUpAmount === deficitAmountTomans &&
                                styles.luxuryChipActive,
                            ]}
                            onPress={() => {
                              haptics.selection();
                              setIsCustomTopUp(false);
                              setSelectedTopUpAmount(deficitAmountTomans);
                            }}
                          >
                            <AppText
                              variant="captionSm"
                              weight="bold"
                              style={{
                                color:
                                  !isCustomTopUp && selectedTopUpAmount === deficitAmountTomans
                                    ? "#FFFFFF"
                                    : theme.colors.text.primary,
                                fontSize: 11,
                              }}
                            >
                              دقیقاً مبلغ کسری ({formatPriceTomans(deficitAmountTomans)} ت)
                            </AppText>
                          </Pressable>

                          {deficitAmountTomans <= 500000 && (
                            <Pressable
                              style={[
                                styles.luxuryChip,
                                !isCustomTopUp &&
                                  selectedTopUpAmount === 500000 &&
                                  styles.luxuryChipActive,
                              ]}
                              onPress={() => {
                                haptics.selection();
                                setIsCustomTopUp(false);
                                setSelectedTopUpAmount(500000);
                              }}
                            >
                              <AppText
                                variant="captionSm"
                                weight="bold"
                                style={{
                                  color:
                                    !isCustomTopUp && selectedTopUpAmount === 500000
                                      ? "#FFFFFF"
                                      : theme.colors.text.primary,
                                  fontSize: 11,
                                }}
                              >
                                ۵۰۰,۰۰۰ ت
                              </AppText>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    )}

                    {/* Security Guarantee */}
                    <View style={styles.luxurySecurityRow}>
                      <AppIcon name="ShieldCheck" size={14} color={theme.colors.status.success} />
                      <AppText variant="captionSm" color="tertiary" style={{ fontSize: 11 }}>
                        کسر وجه منحصراً پس از تأیید قطعی نوبت توسط سرور انجام می‌گیرد.
                      </AppText>
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        </Card>

        {/* ── Section 3: CANCELLATION & REFUND POLICY (انتقال قوانین به بدنه صفحه با ساختار شفاف و خوانا) ── */}
        <View style={styles.bodyPolicyCard}>
          <View style={styles.bodyPolicyHeaderRow}>
            <AppIcon name="ShieldCheck" size={18} color={theme.colors.action.primary} />
            <AppText variant="labelMd" weight="bold" color="primary">
              قوانین کنسلی و ضمانت استرداد وجه
            </AppText>
          </View>

          <View style={styles.bodyPolicyList}>
            <View style={styles.bodyPolicyItem}>
              <View style={styles.bodyPolicyDot} />
              <AppText variant="captionSm" color="secondary" style={styles.bodyPolicyItemText}>
                امکان لغو رایگان نوبت تا ۲۴ ساعت پیش از موعد ویزیت با بازگشت ۱۰۰٪ وجه به کیف پول یارا
              </AppText>
            </View>

            <View style={styles.bodyPolicyItem}>
              <View style={styles.bodyPolicyDot} />
              <AppText variant="captionSm" color="secondary" style={styles.bodyPolicyItemText}>
                تضمین بازگشت کامل وجه در صورت لغو یا عدم حضور پزشک معالج در ساعت مقرر
              </AppText>
            </View>

            <View style={styles.bodyPolicyItem}>
              <View style={styles.bodyPolicyDot} />
              <AppText variant="captionSm" color="secondary" style={styles.bodyPolicyItemText}>
                صدور و ثبت خودکار رسید الکترونیکی و یادآورهای نوبت در تقویم بلافاصله پس از پرداخت
              </AppText>
            </View>
          </View>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* ── Sticky Bottom Checkout Bar (دکمه پرداخت کشیده‌تر و با عرض بیشتر، بدون نوار قوانین) ── */}
      <View style={styles.bottomBarContainer}>
        <View style={styles.stickyBottomBar}>
          <View style={styles.bottomBarPriceCol}>
            <AppText variant="captionSm" color="tertiary">
              مبلغ قابل پرداخت:
            </AppText>
            <View style={styles.priceRowHighlight}>
              <AppText variant="headingSm" weight="bold" style={styles.highlightCtaPrice}>
                {formatPriceTomans(finalPayableAmountTomans)}
              </AppText>
              <AppText variant="captionSm" weight="bold" color="secondary">
                تومان
              </AppText>
            </View>
          </View>

          <Button
            title={isSubmitting ? "در حال پرداخت..." : "پرداخت"}
            loading={isSubmitting}
            variant="primary"
            size="lg"
            style={styles.primaryCtaBtnStretched}
            textStyle={styles.primaryCtaText}
            onPress={handlePrimaryAction}
            disabled={isSubmitting || isHoldExpired}
          />
        </View>
      </View>

      {/* ── Simulated Shaparak Gateway Modal ── */}
      <Modal
        visible={isGatewayModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsGatewayModalOpen(false)}
      >
        <View style={styles.gatewayModalBackdrop}>
          <View style={styles.gatewayModalCard}>
            <View style={styles.gatewayHeader}>
              <View style={styles.gatewayHeaderTop}>
                <View style={styles.shaparakBadge}>
                  <AppIcon name="Shield" size={14} color="#1E40AF" />
                  <AppText variant="captionSm" weight="bold" style={{ color: "#1E40AF" }}>
                    درگاه پرداخت اینترنتی شاپرک
                  </AppText>
                </View>
                <View style={styles.sandboxIndicator}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#92400E" }}>
                    محیط شبیه‌ساز (SandBox)
                  </AppText>
                </View>
              </View>

              <View style={styles.gatewayMerchantInfo}>
                <AppText variant="captionSm" color="secondary">
                  پذیرنده: سامانه جامع سلامت یارا
                </AppText>
                <AppText variant="captionSm" color="tertiary">
                  شناسه مرجع: {gatewaySession?.paymentReference || "REF-9842"}
                </AppText>
              </View>

              <View style={styles.gatewayAmountBox}>
                <AppText variant="captionSm" color="secondary">
                  مبلغ قابل پرداخت:
                </AppText>
                <AppText variant="labelLg" weight="bold" color="primary">
                  {formatPriceTomans(gatewaySession?.amountTomans || finalPayableAmountTomans)} تومان
                </AppText>
              </View>
            </View>

            <View style={styles.gatewayFormWrap}>
              {/* Card Number Input */}
              <View style={styles.gatewayInputGroup}>
                <AppText variant="captionSm" color="secondary">
                  شماره کارت ۱۶ رقمی
                </AppText>
                <View style={styles.gatewayCardInputBox}>
                  <AppIcon name="CreditCard" size={16} color={theme.colors.text.tertiary} />
                  <TextInput
                    style={styles.gatewayTextInput}
                    value={testCardNumber}
                    onChangeText={setTestCardNumber}
                    keyboardType="numeric"
                    textAlign="center"
                  />
                </View>
              </View>

              {/* CVV2 and Expiry */}
              <View style={styles.gatewayRowTwoCols}>
                <View style={styles.gatewayColItem}>
                  <AppText variant="captionSm" color="secondary">
                    کد CVV2
                  </AppText>
                  <TextInput
                    style={[styles.gatewaySmallInput, { textAlign: "center" }]}
                    value={testCvv2}
                    onChangeText={setTestCvv2}
                    keyboardType="numeric"
                    maxLength={4}
                  />
                </View>

                <View style={styles.gatewayColItem}>
                  <AppText variant="captionSm" color="secondary">
                    تاریخ انقضا (ماه / سال)
                  </AppText>
                  <View style={styles.gatewayExpireRow}>
                    <TextInput
                      style={styles.gatewayTinyInput}
                      value={testExpireYear}
                      onChangeText={setTestExpireYear}
                      keyboardType="numeric"
                      maxLength={2}
                    />
                    <AppText variant="bodySm" color="tertiary">
                      /
                    </AppText>
                    <TextInput
                      style={styles.gatewayTinyInput}
                      value={testExpireMonth}
                      onChangeText={setTestExpireMonth}
                      keyboardType="numeric"
                      maxLength={2}
                    />
                  </View>
                </View>
              </View>

              {/* Dynamic OTP Code */}
              <View style={styles.gatewayInputGroup}>
                <AppText variant="captionSm" color="secondary">
                  رمز دوم پویا (OTP)
                </AppText>
                <View style={styles.gatewayOtpRow}>
                  <TextInput
                    style={[
                      styles.gatewayCardInputBox,
                      { flex: 1, textAlign: "center" },
                    ]}
                    placeholder="رمز دریافتی پیامکی"
                    placeholderTextColor={theme.colors.text.tertiary}
                    value={testOtp}
                    onChangeText={setTestOtp}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={styles.gatewayOtpButton}
                    onPress={() => {
                      haptics.selection();
                      setOtpRequested(true);
                      setTestOtp("۵۸۲۹۱");
                      Toast.show({
                        type: "info",
                        text1: "پیامک رمز پویا ارسال شد",
                        text2: "کد رمز دوم ۵۸۲۹۱ به‌صورت خودکار درج شد.",
                      });
                    }}
                  >
                    <AppText variant="captionSm" weight="bold" color="action">
                      {otpRequested ? "ارسال مجدد" : "دریافت رمز پویا"}
                    </AppText>
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.gatewayActionsCol}>
              <Button
                title="تأیید و پرداخت آنلاین"
                variant="primary"
                size="lg"
                fullWidth
                onPress={() => {
                  haptics.success();
                  setIsGatewayModalOpen(false);
                  payWithWalletMutation.mutate();
                }}
              />
              <Button
                title="انصراف از پرداخت"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => setIsGatewayModalOpen(false)}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Success Receipt Modal ── */}
      <Modal
        visible={Boolean(successReceipt)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSuccessReceipt(null);
          navigation.navigate(Routes.Consultation.Home);
        }}
      >
        <View style={styles.successModalBackdrop}>
          <View style={styles.successModalCard}>
            <View style={styles.successBadgeCircle}>
              <View style={styles.successBadgeInner}>
                <AppIcon name="Check" size={32} color="#FFFFFF" strokeWidth={3} />
              </View>
            </View>

            <AppText variant="headingSm" weight="bold" color="primary" style={{ marginTop: 8 }}>
              نوبت با موفقیت رزرو و پرداخت شد
            </AppText>

            <AppText variant="captionSm" color="secondary" style={{ textAlign: "center", marginTop: 4 }}>
              اطلاعات نوبت و رسید الکترونیکی در پرونده سلامت و بخش نوبت‌های من ثبت گردید.
            </AppText>

            {/* Receipt Details Card */}
            <View style={styles.successReceiptCard}>
              <View style={styles.receiptCardHeader}>
                <View style={styles.receiptHeaderRight}>
                  <View style={styles.receiptServiceIconBox}>
                    <AppIcon name="Calendar" size={16} color={theme.colors.action.primary} />
                  </View>
                  <AppText variant="labelMd" weight="bold" color="primary">
                    {doctorName}
                  </AppText>
                </View>
                <View style={styles.receiptTypeTag}>
                  <AppText variant="captionSm" weight="bold" color="action">
                    ویزیت حضوری
                  </AppText>
                </View>
              </View>

              <View style={styles.receiptDivider} />

              <View style={styles.receiptGrid}>
                <View style={styles.receiptGridRow}>
                  <View style={styles.receiptGridCol}>
                    <AppText variant="captionSm" color="tertiary">
                      شماره پیگیری:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      {successReceipt?.bookingNumber}
                    </AppText>
                  </View>
                  <View style={styles.receiptGridCol}>
                    <AppText variant="captionSm" color="tertiary">
                      مراجعه‌کننده:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      {recipientName}
                    </AppText>
                  </View>
                </View>

                <View style={styles.receiptGridRow}>
                  <View style={styles.receiptGridCol}>
                    <AppText variant="captionSm" color="tertiary">
                      زمان ویزیت:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      {displayDate} • {displayTime}
                    </AppText>
                  </View>
                  <View style={styles.receiptGridCol}>
                    <AppText variant="captionSm" color="tertiary">
                      مبلغ پرداخت‌شده:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.status.success }}>
                      {formatPriceTomans(successReceipt?.amountPaidTomans || 0)} تومان
                    </AppText>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.successActionsCol}>
              <Button
                title="افزودن نوبت به تقویم گوشی"
                variant="primary"
                size="md"
                fullWidth
                onPress={async () => {
                  haptics.selection();
                  await addAppointmentToCalendar({
                    bookingId,
                    bookingNumber: successReceipt?.bookingNumber || "YAR-10024",
                    doctorName,
                    specialty: doctorSpecialty,
                    serviceTitle: "ویزیت تخصصی",
                    location: locationName || "تهران، خیابان ولیعصر، پلاک ۱۲۴",
                    startsAt: selectedSlot?.starts_at || new Date().toISOString(),
                    endsAt:
                      selectedSlot?.ends_at ||
                      new Date(Date.now() + 30 * 60000).toISOString(),
                  });
                }}
              />
              <Button
                title="مشاهده نوبت‌های من"
                variant="outline"
                size="md"
                fullWidth
                onPress={() => {
                  setSuccessReceipt(null);
                  navigation.navigate(Routes.Consultation.Home);
                }}
              />
              <Button
                title="رفتن به تب امروز (Today Tab)"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => {
                  setSuccessReceipt(null);
                  navigation.navigate(Routes.Today.Home as any);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function createStyles(theme: AppTheme, insets: { bottom: number; top: number }) {
  return StyleSheet.create({
    screen: {
      backgroundColor: theme.colors.background.primary,
    },
    holdTimerBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: theme.colors.action.primary + "12",
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    holdTimerBarUrgent: {
      backgroundColor: theme.colors.status.warning + "20",
    },
    holdTimerBarExpired: {
      backgroundColor: theme.colors.status.error + "20",
    },
    holdTimerText: {
      color: theme.colors.action.primary,
      fontSize: 12,
    },
    scrollContent: {
      padding: 16,
      gap: 16,
      paddingBottom: 24,
    },

    // ── Section 1: Summary List Card ──
    summaryTransparentContainer: {
      backgroundColor: "transparent",
      gap: 12,
    },
    summaryListWrap: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 16,
      gap: 12,
    },
    summaryListItem: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 4,
      gap: 10,
    },
    summaryItemRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    summaryItemIconBox: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.action.primary + "12",
      alignItems: "center",
      justifyContent: "center",
    },
    summaryItemLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    summaryItemDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 2,
    },
    relationshipBadge: {
      backgroundColor: theme.colors.action.primary + "12",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    relationshipBadgeText: {
      color: theme.colors.action.primary,
      fontSize: 10,
      fontWeight: "bold",
    },

    // ── Address Container (پوشش کامل بدون خرابی استایل) ──
    addressContainer: {
      gap: 6,
      paddingVertical: 2,
    },
    addressHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    addressBodyText: {
      textAlign: "right",
      lineHeight: 22,
      paddingRight: 36,
      color: theme.colors.text.primary,
    },

    // ── Clinic Geographic Map Image Card ──
    clinicMapImageContainer: {
      height: 155,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      backgroundColor: theme.isDark ? "#0F172A" : "#F1F5F9",
      marginTop: 4,
    },
    mapGraphicLayer: {
      flex: 1,
      position: "relative",
      backgroundColor: theme.isDark ? "#1E293B" : "#E2E8F0",
      overflow: "hidden",
    },
    mapGridRoadH1: {
      position: "absolute",
      top: 45,
      left: 0,
      right: 0,
      height: 14,
      backgroundColor: theme.isDark ? "#334155" : "#CBD5E1",
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.isDark ? "#475569" : "#94A3B8",
    },
    mapGridRoadH2: {
      position: "absolute",
      top: 105,
      left: 0,
      right: 0,
      height: 18,
      backgroundColor: theme.isDark ? "#334155" : "#CBD5E1",
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.isDark ? "#475569" : "#94A3B8",
    },
    mapGridRoadV1: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: "30%",
      width: 14,
      backgroundColor: theme.isDark ? "#334155" : "#CBD5E1",
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.isDark ? "#475569" : "#94A3B8",
    },
    mapGridRoadV2: {
      position: "absolute",
      top: 0,
      bottom: 0,
      right: "25%",
      width: 20,
      backgroundColor: theme.isDark ? "#334155" : "#CBD5E1",
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.isDark ? "#475569" : "#94A3B8",
    },
    mapParkBlock: {
      position: "absolute",
      top: 8,
      right: 12,
      width: 60,
      height: 32,
      borderRadius: 6,
      backgroundColor: theme.isDark ? "#064E3B" : "#BBF7D0",
      opacity: 0.85,
    },
    mapBuildingBlock1: {
      position: "absolute",
      bottom: 28,
      left: 12,
      width: 70,
      height: 40,
      borderRadius: 4,
      backgroundColor: theme.isDark ? "#283548" : "#E2E8F0",
    },
    mapBuildingBlock2: {
      position: "absolute",
      top: 8,
      left: 16,
      width: 55,
      height: 30,
      borderRadius: 4,
      backgroundColor: theme.isDark ? "#283548" : "#E2E8F0",
    },

    // Map Pin & Marker
    mapCenterMarkerWrap: {
      position: "absolute",
      top: "42%",
      left: "48%",
      transform: [{ translateX: -18 }, { translateY: -22 }],
      alignItems: "center",
      justifyContent: "center",
    },
    mapRadarPulseOuter: {
      position: "absolute",
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(225, 29, 72, 0.18)",
    },
    mapRadarPulseInner: {
      position: "absolute",
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: "rgba(225, 29, 72, 0.35)",
    },
    mapPinIconCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "#E11D48",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "#FFFFFF",
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 6,
    },
    mapClinicCallout: {
      backgroundColor: "rgba(15, 23, 42, 0.88)",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      marginTop: 2,
    },
    mapClinicCalloutText: {
      color: "#FFFFFF",
      fontSize: 10,
    },

    // Map Badges
    mapGpsBadge: {
      position: "absolute",
      top: 8,
      right: 8,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      backgroundColor: theme.isDark ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.92)",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.secondary,
    },
    mapGpsText: {
      color: theme.isDark ? "#38BDF8" : "#0284C7",
      fontSize: 10,
    },
    mapBottomBar: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: theme.isDark ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.9)",
      paddingVertical: 5,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    mapBottomBarText: {
      color: theme.isDark ? "#38BDF8" : "#0284C7",
      fontSize: 11,
    },

    // ── Centered Prominent Change Appointment Button (دکمه بزرگ و در مرکز زیر نقشه) ──
    changeAppointmentCenteredBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      alignSelf: "center",
      width: "100%",
      backgroundColor: theme.isDark ? "#1E293B" : "#F8FAFC",
      borderWidth: 1,
      borderColor: theme.colors.action.primary + "40",
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: 14,
      marginTop: 4,
    },

    // ── Section 2: UNIFIED PAYMENT & INVOICE CARD ──
    unifiedPaymentSectionCard: {
      gap: 14,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionHeaderTitleWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    invoiceRowsWrap: {
      gap: 10,
    },
    invoiceItemRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 4,
    },
    sectionDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 6,
    },
    invoiceTotalRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingTop: 4,
      paddingBottom: 2,
    },
    invoiceTotalAmountBox: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: 4,
    },
    totalPayableHighlight: {
      color: theme.colors.action.primary,
      fontSize: 19,
    },

    // ── Simple Dropdown Headers (بدون آیکن و زیرعنوان) ──
    simpleDropdownContainer: {
      gap: 8,
    },
    simpleDropdownHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    paymentMethodHeaderLabelGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    selectedPaymentMethodPill: {
      backgroundColor: theme.colors.action.primary + "12",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    selectedPaymentMethodPillText: {
      color: theme.colors.action.primary,
      fontSize: 11,
    },
    dropdownContentWrap: {
      gap: 10,
      paddingTop: 4,
    },

    // Promo Code Box
    appliedPromoBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.status.success + "12",
      padding: 10,
      borderRadius: 12,
    },
    appliedPromoBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    removePromoButton: {
      paddingVertical: 2,
      paddingHorizontal: 6,
    },
    promoInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    promoTextInput: {
      flex: 1,
      height: 42,
      backgroundColor: theme.colors.background.primary,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      fontFamily: theme.typography.fontFamily.body,
      color: theme.colors.text.primary,
      fontSize: 13,
    },
    applyPromoBtn: {
      borderRadius: 10,
      minHeight: 42,
      paddingHorizontal: 14,
    },
    promoErrorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },

    // Payment Method Options in Dropdown
    methodOptionBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
    methodOptionBoxSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primary + "0A",
    },
    methodOptionRightTextCol: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
      paddingLeft: 8,
    },
    radioCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    radioCircleActive: {
      borderColor: theme.colors.action.primary,
    },
    radioInnerDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.action.primary,
    },

    // Wallet Sub-Block
    walletDetailsSubBlock: {
      backgroundColor: theme.colors.background.primary,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 12,
      gap: 10,
      marginTop: 2,
    },
    luxuryBalanceGrid: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
    },
    luxuryBalanceCol: {
      alignItems: "flex-end",
      gap: 2,
    },
    luxuryTopUpBox: {
      gap: 8,
      paddingTop: 4,
    },
    luxuryTopUpNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    luxuryChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    luxuryChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    luxuryChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    luxurySecurityRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 2,
    },

    // ── Section 3: Body Cancellation & Refund Policy Card (در بدنه صفحه) ──
    bodyPolicyCard: {
      backgroundColor: theme.isDark ? "#1E293B" : "#F8FAFC",
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 14,
      gap: 10,
    },
    bodyPolicyHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    bodyPolicyList: {
      gap: 8,
      paddingRight: 4,
    },
    bodyPolicyItem: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 8,
    },
    bodyPolicyDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: theme.colors.action.primary,
      marginTop: 6,
    },
    bodyPolicyItemText: {
      flex: 1,
      textAlign: "right",
      lineHeight: 18,
    },

    // ── Sticky Bottom Checkout Bar (دکمه پرداخت کشیده‌تر) ──
    bottomBarContainer: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.colors.border.secondary,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: theme.isDark ? 0.25 : 0.08,
      shadowRadius: 12,
      elevation: 10,
      overflow: "hidden",
    },
    stickyBottomBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: Math.max(insets.bottom, 16),
      gap: 16,
    },
    bottomBarPriceCol: {
      alignItems: "flex-end",
      gap: 2,
    },
    priceRowHighlight: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: 4,
    },
    highlightCtaPrice: {
      color: theme.isDark ? "#38BDF8" : "#0284C7",
      fontSize: 19,
    },
    primaryCtaBtnStretched: {
      flex: 2.2,
      height: 50,
      borderRadius: 14,
      backgroundColor: "#16A34A",
      borderColor: "#16A34A",
    },
    primaryCtaText: {
      color: "#FFFFFF",
      fontWeight: "bold",
      fontSize: 16,
    },

    // ── Simulated Shaparak Gateway Modal ──
    gatewayModalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.65)",
      justifyContent: "center",
      alignItems: "center",
      padding: 16,
    },
    gatewayModalCard: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: theme.colors.background.surface,
      borderRadius: 24,
      padding: 20,
      gap: 16,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.22,
      shadowRadius: 24,
      elevation: 12,
    },
    gatewayHeader: {
      gap: 10,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    gatewayHeaderTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    shaparakBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#EFF6FF",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 10,
    },
    sandboxIndicator: {
      backgroundColor: "#FEF3C7",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    gatewayMerchantInfo: {
      alignItems: "flex-end",
      gap: 2,
    },
    gatewayAmountBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.action.primary + "0A",
      padding: 12,
      borderRadius: 12,
    },
    gatewayFormWrap: {
      gap: 12,
    },
    gatewayInputGroup: {
      gap: 6,
      alignItems: "flex-end",
    },
    gatewayCardInputBox: {
      width: "100%",
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.primary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      height: 46,
      gap: 8,
    },
    gatewayTextInput: {
      flex: 1,
      fontFamily: theme.typography.fontFamily.body,
      color: theme.colors.text.primary,
      fontSize: 14,
    },
    gatewayRowTwoCols: {
      flexDirection: "row-reverse",
      gap: 12,
    },
    gatewayColItem: {
      flex: 1,
      gap: 6,
      alignItems: "flex-end",
    },
    gatewaySmallInput: {
      width: "100%",
      height: 44,
      backgroundColor: theme.colors.background.primary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 8,
    },
    gatewayExpireRow: {
      width: "100%",
      height: 44,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.primary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 6,
      gap: 4,
    },
    gatewayTinyInput: {
      width: 42,
      height: 38,
      textAlign: "center",
    },
    gatewayOtpRow: {
      width: "100%",
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    gatewayOtpButton: {
      backgroundColor: "#EFF6FF",
      paddingHorizontal: 10,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "#BFDBFE",
    },
    gatewayActionsCol: {
      gap: 10,
      marginTop: 4,
    },

    // ── Success Receipt Modal ──
    successModalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    successModalCard: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.colors.background.surface,
      borderRadius: 24,
      padding: 20,
      alignItems: "center",
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius: 20,
      elevation: 10,
    },
    successBadgeCircle: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: theme.colors.action.primary + "20",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 6,
    },
    successBadgeInner: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: theme.colors.action.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 4,
    },
    successReceiptCard: {
      width: "100%",
      backgroundColor: theme.colors.background.primary,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 14,
      marginTop: 16,
      gap: 10,
    },
    receiptCardHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    receiptHeaderRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    receiptServiceIconBox: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.action.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    receiptTypeTag: {
      backgroundColor: theme.colors.action.primary + "15",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    receiptDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
    },
    receiptGrid: {
      gap: 10,
    },
    receiptGridRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    receiptGridCol: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    successActionsCol: {
      width: "100%",
      marginTop: 18,
      gap: 10,
    },
  });
}
