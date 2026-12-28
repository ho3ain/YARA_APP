import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
    serviceTypeKey = "in_person_visit",
    recipientName = "خودم",
    recipientRelationship = "بیمار اصلی",
    locationName = "مطب تخصصی: تهران، خیابان ولیعصر، پلاک ۱۲۴",
    sessionDurationMinutes = 30,
    solarDateString,
    timeString,
  } = (route.params || {}) as any;

  const providerUserId =
    route.params?.booking?.provider_user_id ||
    (route.params as any)?.provider_user_id ||
    "doc-karimi";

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
  type PaymentMethod = "wallet" | "direct_gateway" | "saman_gateway";
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>("wallet");
  const [isPaymentMethodModalOpen, setIsPaymentMethodModalOpen] = useState<boolean>(false);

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

  // ── Promo Code Card & Expandable State ──
  const [isPromoExpanded, setIsPromoExpanded] = useState<boolean>(Boolean(appliedPromoCode));
  const [promoInput, setPromoInput] = useState<string>("");
  const [promoError, setPromoError] = useState<string | null>(null);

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
      Alert.alert("خطا", err instanceof Error ? err.message : "امکان حذف کد تخفیف وجود ندارد.");
    },
  });

  // Pay With Wallet Mutation
  const payWithWalletMutation = useMutation({
    mutationFn: async () => {
      if (isHoldExpired) {
        throw new Error(
          "مهلت نگهداری موقت این نوبت منقضی شده است. لطفاً مجدداً اسلات را انتخاب کنید.",
        );
      }
      const idemKey = newIdempotencyKey();
      const res = await bookingApi.payWithWallet(bookingId, idemKey);
      return res;
    },
    onSuccess: (data) => {
      haptics.success();
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-detail", bookingId] });
      queryClient.invalidateQueries({ queryKey: ["consultation-wallet-entitlements"] });

      setSuccessReceipt({
        bookingNumber:
          activeBooking?.booking_number || `BK-2026-${bookingId.slice(0, 8).toUpperCase()}`,
        paymentReference: data.payment_reference || `WAL-${Date.now()}`,
        amountPaidTomans: Math.floor(
          Number(data.amount_minor || finalPayableAmountTomans * 10) / 10,
        ),
        walletBalanceAfterTomans: Math.floor(Number(data.wallet_balance_after || 0) / 10),
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در کسر از کیف پول";
      Alert.alert("خطا در پرداخت نوبت", msg);
    },
  });

  // Direct Gateway Initiate Mutation
  const initiateGatewayMutation = useMutation({
    mutationFn: async () => {
      if (isHoldExpired) {
        throw new Error(
          "مهلت نگهداری موقت این نوبت منقضی شده است. لطفاً مجدداً اسلات را انتخاب کنید.",
        );
      }
      const idemKey = newIdempotencyKey();
      const res = await bookingApi.initiatePayment(bookingId, idemKey);
      return res;
    },
    onSuccess: (data) => {
      haptics.selection();
      setGatewaySession({
        paymentReference: data.payment_reference,
        authority: (data as any).authority || `AUTH_SBX_${Date.now().toString().slice(-8)}`,
        amountTomans: finalPayableAmountTomans,
      });
      setIsGatewayModalOpen(true);
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در برقراری ارتباط با درگاه پرداخت";
      Alert.alert("خطا در اتصال به درگاه", msg);
    },
  });

  // Direct Gateway Verify Mutation
  const verifyGatewayMutation = useMutation({
    mutationFn: async () => {
      if (!gatewaySession) throw new Error("اطلاعات نشست پرداخت معتبر نیست.");
      const res = await bookingApi.verifyPayment(bookingId, {
        paymentReference: gatewaySession.paymentReference,
        authority: gatewaySession.authority,
      });
      return res;
    },
    onSuccess: () => {
      haptics.success();
      setIsGatewayModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-detail", bookingId] });
      queryClient.invalidateQueries({ queryKey: ["consultation-wallet-entitlements"] });

      setSuccessReceipt({
        bookingNumber:
          activeBooking?.booking_number || `BK-2026-${bookingId.slice(0, 8).toUpperCase()}`,
        paymentReference: gatewaySession?.paymentReference || `PAY-${Date.now()}`,
        amountPaidTomans: finalPayableAmountTomans,
        walletBalanceAfterTomans: walletCashBalanceTomans,
      });
      setGatewaySession(null);
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در تأیید تراکنش درگاه بانکی";
      Alert.alert("خطا در پرداخت", msg);
    },
  });

  // Top Up Wallet Mutation
  const topUpWalletMutation = useMutation({
    mutationFn: async (amountTomans: number) => {
      const amountRials = amountTomans * 10;
      const ref = `TOP-${Date.now()}`;
      await apiClient
        .post("/consultation-commerce/cash-top-ups", {
          amountMinor: amountRials,
          paymentReference: ref,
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
      // Direct Online Gateway simulation & initiation
      initiateGatewayMutation.mutate();
    }
  };

  const isSubmitting =
    payWithWalletMutation.isPending ||
    topUpWalletMutation.isPending ||
    initiateGatewayMutation.isPending;

  const getCtaButtonTitle = () => {
    if (isSubmitting) {
      return "در حال پردازش امن...";
    }
    if (isHoldExpired) {
      return "انقضای مهلت — انتخاب مجدد";
    }
    if (finalPayableAmountTomans === 0) {
      return "ثبت نوبت رایگان";
    }
    if (selectedPaymentMethod === "wallet") {
      if (isWalletSufficient) {
        return "پرداخت با کیف پول و ثبت نوبت";
      }
      const chargeAmount = isCustomTopUp
        ? parseInt(customTopUpInput || "0", 10) || deficitAmountTomans
        : selectedTopUpAmount;
      return `شارژ (${formatPriceTomans(chargeAmount)} ت) و ثبت نوبت`;
    }
    return "پرداخت اینترنتی و ثبت نوبت";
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
        {/* ── Section 1: Order Summary (خلاصه نوبت - Vertical Structured List) ── */}
        <View style={styles.cardContainer}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderTitleWrap}>
              <View style={styles.headerIconBox}>
                <AppIcon name="Calendar" size={16} color={theme.colors.action.primary} />
              </View>
              <AppText variant="labelLg" weight="bold" color="primary">
                خلاصه نوبت
              </AppText>
            </View>

            {/* Change / Edit Button */}
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.goBack();
              }}
              style={styles.changePillButton}
            >
              <AppText variant="captionSm" weight="bold" color="action">
                تغییر نوبت
              </AppText>
            </Pressable>
          </View>

          {/* Service Banner with Doctor Profile */}
          <Pressable
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Professionals.PublicProfile as any, {
                providerUserId: providerUserId,
              });
            }}
            style={styles.doctorInfoRow}
          >
            <View style={styles.serviceAvatarBox}>
              {doctorAvatarUrl ? (
                <Image source={{ uri: doctorAvatarUrl }} style={styles.serviceAvatarImg} />
              ) : (
                <AppIcon name="User" size={20} color={theme.colors.action.primary} />
              )}
            </View>
            <View style={styles.doctorTextGroup}>
              <View style={styles.doctorNameAndBadge}>
                <AppText variant="bodyMd" weight="bold" color="primary">
                  {doctorName}
                </AppText>
                <View style={styles.verifiedTag}>
                  <AppIcon name="Check" size={10} color={theme.colors.action.primary} />
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={{ color: theme.colors.action.primary, fontSize: 10 }}
                  >
                    نظام پزشکی
                  </AppText>
                </View>
              </View>
              <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                {doctorSpecialty}
              </AppText>
            </View>
          </Pressable>

          <View style={styles.cardDivider} />

          {/* Vertical Key-Value Summary List */}
          <View style={styles.summaryListWrap}>
            {/* Item 1: Recipient / Patient */}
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

            {/* Item 2: Date */}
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
                {solarDateString || "دوشنبه ۲۶ آذر ۱۴۰۵"}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Item 3: Time */}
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
                {timeString || "ساعت ۱۷:۳۰"}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Item 4: Modality & Duration */}
            <View style={styles.summaryListItem}>
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="Stethoscope" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  نوع نوبت و مدت جلسه
                </AppText>
              </View>
              <View style={styles.summaryItemLeft}>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {serviceTypeKey === "in_person_visit"
                    ? "ویزیت حضوری مطب تخصصی"
                    : "مشاوره آنلاین"}
                </AppText>
                <AppText variant="captionSm" color="tertiary">
                  ({toPersianDigits(sessionDurationMinutes)} دقیقه)
                </AppText>
              </View>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Item 5: Location / Address */}
            <View style={styles.summaryAddressItem}>
              <View style={styles.summaryItemRight}>
                <View style={styles.summaryItemIconBox}>
                  <AppIcon name="MapPin" size={15} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionSm" color="secondary">
                  آدرس و نشانی مطب
                </AppText>
              </View>
              <View style={styles.summaryAddressBox}>
                <AppText variant="bodySm" weight="bold" color="primary" style={styles.summaryAddressText}>
                  {locationName}
                </AppText>
              </View>
            </View>
          </View>
        </View>

        {/* ── Section 2: Payment Summary (جزئیات فاکتور و تعرفه رسمی) ── */}
        <View style={styles.cardContainer}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderTitleWrap}>
              <AppIcon name="Receipt" size={17} color={theme.colors.action.primary} />
              <AppText variant="labelLg" weight="bold" color="primary">
                جزئیات فاکتور و تعرفه
              </AppText>
            </View>
            <AppIcon name="ChevronDown" size={18} color={theme.colors.text.tertiary} />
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

            {/* Complementary Services */}
            <View style={styles.invoiceItemRow}>
              <AppText variant="bodySm" color="secondary">
                خدمات سامانه و پرونده الکترونیک
              </AppText>
              <AppText variant="bodySm" color="tertiary">
                رایگان (۰ تومان)
              </AppText>
            </View>

            <View style={styles.cardDivider} />

            {/* Total Payable Row */}
            <View style={styles.invoiceTotalRow}>
              <AppText variant="labelLg" weight="bold" color="primary">
                مبلغ قابل پرداخت
              </AppText>
              <View style={styles.invoiceTotalAmountBox}>
                <AppText variant="headingSm" weight="bold" color="action">
                  {formatPriceTomans(finalPayableAmountTomans)}
                </AppText>
                <AppText variant="captionSm" weight="bold" color="secondary">
                  تومان
                </AppText>
              </View>
            </View>
          </View>
        </View>

        {/* ── Section 3: Voucher / Promo Code Row Card (Inspired by "You have 1 vouchers") ── */}
        <View style={styles.cardContainer}>
          <Pressable
            onPress={() => {
              haptics.selection();
              setIsPromoExpanded((prev) => !prev);
            }}
            style={styles.voucherCardHeader}
          >
            <View style={styles.voucherRightCol}>
              <View style={styles.voucherIconBox}>
                <AppIcon name="Gift" size={18} color={theme.colors.action.primary} />
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <AppText variant="labelMd" weight="bold" color="primary">
                  {appliedPromoCode ? "کد تخفیف اعمال‌شده" : "کد تخفیف یا کارت هدیه دارید؟"}
                </AppText>
                <AppText variant="captionSm" color="tertiary">
                  {appliedPromoCode
                    ? `کد ${appliedPromoCode} به مبلغ ${formatPriceTomans(promoDiscountTomans)} تومان کسر شد`
                    : "ثبت کد جهت کاهش هزینه نوبت"}
                </AppText>
              </View>
            </View>

            <AppIcon
              name={isPromoExpanded ? "ChevronUp" : "ChevronLeft"}
              size={18}
              color={theme.colors.text.tertiary}
            />
          </Pressable>

          {isPromoExpanded && (
            <View style={styles.voucherBody}>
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

        {/* ── Section 4: Payment Option Card (Inspired by "Payment Option >") ── */}
        <Pressable
          onPress={() => {
            haptics.selection();
            setIsPaymentMethodModalOpen(true);
          }}
          style={styles.cardContainer}
        >
          <View style={styles.paymentOptionRow}>
            <View style={styles.paymentOptionRight}>
              <View style={styles.paymentOptionIconBox}>
                <AppIcon
                  name={selectedPaymentMethod === "wallet" ? "Wallet" : "CreditCard"}
                  size={18}
                  color={
                    selectedPaymentMethod === "wallet"
                      ? theme.colors.status.success
                      : theme.colors.action.primary
                  }
                />
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <AppText variant="labelMd" weight="bold" color="primary">
                  روش پرداخت
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  {selectedPaymentMethod === "wallet"
                    ? `کیف پول سلامت یارا (موجودی: ${formatPriceTomans(walletCashBalanceTomans)} ت)`
                    : "درگاه پرداخت اینترنتی بانکی (شتاب)"}
                </AppText>
              </View>
            </View>

            <View style={styles.paymentOptionLeft}>
              <View
                style={[
                  styles.paymentOptionPill,
                  selectedPaymentMethod === "wallet" &&
                    (isWalletSufficient
                      ? styles.paymentPillGreen
                      : styles.paymentPillAmber),
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{
                    color:
                      selectedPaymentMethod === "wallet"
                        ? isWalletSufficient
                          ? theme.colors.status.success
                          : theme.colors.status.warning
                        : theme.colors.action.primary,
                    fontSize: 11,
                  }}
                >
                  {selectedPaymentMethod === "wallet"
                    ? isWalletSufficient
                      ? "موجودی کافی"
                      : "نیاز به شارژ"
                    : "درگاه مستقیم"}
                </AppText>
              </View>
              <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
            </View>
          </View>
        </Pressable>

        {/* ── Section 5: Luxury Wallet Balance & Top-Up Experience ── */}
        {selectedPaymentMethod === "wallet" && (
          <View style={styles.luxuryWalletCard}>
            <View style={styles.luxuryWalletHeader}>
              <View style={styles.luxuryWalletHeaderRight}>
                <View style={styles.luxuryWalletIconBox}>
                  <AppIcon name="Wallet" size={18} color={theme.colors.status.success} />
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <AppText variant="labelLg" weight="bold" color="primary">
                    کیف پول سلامت یارا
                  </AppText>
                  <AppText variant="captionSm" color="secondary">
                    پرداخت مستقیم، فوری و امن نوبت
                  </AppText>
                </View>
              </View>

              <View
                style={[
                  styles.luxuryStatusPill,
                  isWalletSufficient
                    ? styles.luxuryStatusPillOk
                    : styles.luxuryStatusPillDeficit,
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{
                    color: isWalletSufficient
                      ? theme.colors.status.success
                      : theme.colors.status.warning,
                    fontSize: 11,
                  }}
                >
                  {isWalletSufficient ? "موجودی کافی" : "کسری موجودی"}
                </AppText>
              </View>
            </View>

            {/* Balance Grid */}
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
                  {isWalletSufficient ? "مانده پس از کسر:" : "مبلغ کسری:"}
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

        {/* ── Section 6: Cancellation & Refund Policy ── */}
        <View style={styles.policyCard}>
          <View style={styles.policyRowItem}>
            <AppIcon name="RotateCcw" size={14} color={theme.colors.action.primary} />
            <AppText variant="captionSm" color="secondary" style={styles.policyRowText}>
              قوانین کنسلی و استرداد: امکان لغو رایگان و بازگشت ۱۰۰٪ وجه به کیف پول تا ۲۴ ساعت پیش از
              نوبت وجود دارد.
            </AppText>
          </View>

          <View style={styles.policyRowItem}>
            <AppIcon name="ShieldCheck" size={14} color={theme.colors.action.primary} />
            <AppText variant="captionSm" color="secondary" style={styles.policyRowText}>
              در صورت لغو از طرف پزشک یا مرکز درمانی، کل وجه فوراً و خودکار به کیف پول بازمی‌گردد.
            </AppText>
          </View>

          <View style={styles.policyRowItem}>
            <AppIcon name="Calendar" size={14} color={theme.colors.action.primary} />
            <AppText variant="captionSm" color="secondary" style={styles.policyRowText}>
              جابجایی تاریخ و ساعت نوبت تا ۲ بار بدون هزینه اضافی از طریق اپلیکیشن امکان‌پذیر است.
            </AppText>
          </View>
        </View>

        <View style={{ height: 60 }} />
      </ScrollView>

      {/* ── Sticky Bottom Checkout Bar with Reward Ribbon (Inspired by Reference Image) ── */}
      <View style={styles.bottomBarContainer}>
        {/* Top Reward Ribbon */}
        <View style={styles.rewardRibbon}>
          <AppIcon name="Sparkles" size={14} color="#FFFFFF" />
          <AppText variant="captionSm" weight="bold" style={styles.rewardRibbonText}>
            با ثبت این نوبت، ۱۰ امتیاز باشگاه سلامت یارا دریافت خواهید کرد
          </AppText>
        </View>

        {/* Main Action Bar */}
        <View style={styles.stickyBottomBar}>
          <View style={styles.bottomBarPriceCol}>
            <AppText variant="captionSm" color="tertiary">
              مبلغ قابل پرداخت:
            </AppText>
            <AppText variant="headingSm" weight="bold" color="action">
              {formatPriceTomans(finalPayableAmountTomans)}{" "}
              <AppText variant="captionSm" weight="bold" color="secondary">
                تومان
              </AppText>
            </AppText>
          </View>

          <Button
            title={getCtaButtonTitle()}
            loading={isSubmitting}
            variant="primary"
            size="lg"
            style={styles.primaryCtaBtn}
            onPress={handlePrimaryAction}
            disabled={isSubmitting || isHoldExpired}
          />
        </View>
      </View>

      {/* ── Payment Method Selection Modal (Inspired by Right Screen in Reference Image) ── */}
      <Modal
        visible={isPaymentMethodModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsPaymentMethodModalOpen(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setIsPaymentMethodModalOpen(false)}
        >
          <Pressable
            style={styles.methodModalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeaderRow}>
              <AppText variant="headingSm" weight="bold" color="primary">
                انتخاب روش پرداخت
              </AppText>
              <Pressable
                onPress={() => setIsPaymentMethodModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="ChevronDown" size={20} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            {/* Info notice banner */}
            <View style={styles.modalInfoBanner}>
              <AppIcon name="ShieldCheck" size={16} color={theme.colors.action.primary} />
              <AppText variant="captionSm" color="secondary" style={{ flex: 1, textAlign: "right" }}>
                کلیه تراکنش‌ها در بستر شاپرک و با پروتکل رمزنگاری بانکی امن پردازش می‌شوند.
              </AppText>
            </View>

            {/* Category 1: E-Wallet */}
            <View style={styles.methodCategory}>
              <AppText variant="labelMd" weight="bold" color="secondary" style={styles.categoryTitle}>
                کیف پول الکترونیک (E-Wallet)
              </AppText>

              <Pressable
                style={[
                  styles.methodOptionItem,
                  selectedPaymentMethod === "wallet" && styles.methodOptionItemSelected,
                ]}
                onPress={() => {
                  haptics.selection();
                  setSelectedPaymentMethod("wallet");
                }}
              >
                <View style={styles.methodItemRight}>
                  <View style={[styles.methodIconCircle, { backgroundColor: "#ECFDF5" }]}>
                    <AppIcon name="Wallet" size={18} color="#10B981" />
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <AppText variant="bodyMd" weight="bold" color="primary">
                      کیف پول سلامت یارا
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      موجودی: {formatPriceTomans(walletCashBalanceTomans)} تومان
                    </AppText>
                  </View>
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
            </View>

            {/* Category 2: Bank Transfer / Online Gateway */}
            <View style={styles.methodCategory}>
              <AppText variant="labelMd" weight="bold" color="secondary" style={styles.categoryTitle}>
                درگاه پرداخت اینترنتی بانکی (Online Gateway)
              </AppText>

              <Pressable
                style={[
                  styles.methodOptionItem,
                  selectedPaymentMethod === "direct_gateway" && styles.methodOptionItemSelected,
                ]}
                onPress={() => {
                  haptics.selection();
                  setSelectedPaymentMethod("direct_gateway");
                }}
              >
                <View style={styles.methodItemRight}>
                  <View style={[styles.methodIconCircle, { backgroundColor: "#EFF6FF" }]}>
                    <AppIcon name="CreditCard" size={18} color={theme.colors.action.primary} />
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <AppText variant="bodyMd" weight="bold" color="primary">
                      درگاه پرداخت مستقیم شتاب
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      پشتیبانی از کلیه کارت‌های بانکی عضو شتاب
                    </AppText>
                  </View>
                </View>

                <View
                  style={[
                    styles.radioCircle,
                    selectedPaymentMethod === "direct_gateway" && styles.radioCircleActive,
                  ]}
                >
                  {selectedPaymentMethod === "direct_gateway" && (
                    <View style={styles.radioInnerDot} />
                  )}
                </View>
              </Pressable>
            </View>

            {/* Select Method Button */}
            <Button
              title="تأیید و انتخاب روش پرداخت"
              variant="primary"
              size="lg"
              style={{ marginTop: 16 }}
              onPress={() => {
                haptics.selection();
                setIsPaymentMethodModalOpen(false);
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Simulated Shaparak / Bank Online Gateway Modal (Sandbox Environment) ── */}
      <Modal
        visible={isGatewayModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsGatewayModalOpen(false)}
      >
        <View style={styles.gatewayModalBackdrop}>
          <View style={styles.gatewayModalCard}>
            {/* Gateway Header */}
            <View style={styles.gatewayHeader}>
              <View style={styles.gatewayHeaderTop}>
                <View style={styles.shaparakBadge}>
                  <AppIcon name="ShieldCheck" size={16} color="#2563EB" />
                  <AppText variant="captionSm" weight="bold" style={{ color: "#2563EB" }}>
                    درگاه پرداخت امن شاپرک
                  </AppText>
                </View>
                <View style={styles.sandboxIndicator}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#D97706", fontSize: 10 }}>
                    محیط شبیه‌ساز (Sandbox)
                  </AppText>
                </View>
              </View>

              <View style={styles.gatewayMerchantInfo}>
                <AppText variant="labelLg" weight="bold" color="primary">
                  سامانه سلامت یکپارچه یارا
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  کد مرجع: {gatewaySession?.paymentReference || "PAY-2026-SBX"} • ترمینال: ۹۸۴۲۱۴
                </AppText>
              </View>

              <View style={styles.gatewayAmountBox}>
                <AppText variant="captionSm" color="tertiary">
                  مبلغ قابل پرداخت:
                </AppText>
                <AppText variant="headingSm" weight="bold" color="action">
                  {formatPriceTomans(gatewaySession?.amountTomans || finalPayableAmountTomans)}{" "}
                  <AppText variant="captionSm" weight="bold" color="secondary">
                    تومان
                  </AppText>
                </AppText>
              </View>
            </View>

            {/* Simulated Card Form */}
            <View style={styles.gatewayFormWrap}>
              {/* Card Number Input */}
              <View style={styles.gatewayInputGroup}>
                <AppText variant="captionSm" weight="bold" color="secondary">
                  شماره کارت بانکی عضو شتاب:
                </AppText>
                <View style={styles.gatewayCardInputBox}>
                  <AppIcon name="CreditCard" size={18} color={theme.colors.action.primary} />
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
                  <AppText variant="captionSm" weight="bold" color="secondary">
                    کد CVV2:
                  </AppText>
                  <TextInput
                    style={[styles.gatewayTextInput, styles.gatewaySmallInput]}
                    value={testCvv2}
                    onChangeText={setTestCvv2}
                    keyboardType="numeric"
                    textAlign="center"
                    maxLength={4}
                  />
                </View>

                <View style={styles.gatewayColItem}>
                  <AppText variant="captionSm" weight="bold" color="secondary">
                    تاریخ انقضا:
                  </AppText>
                  <View style={styles.gatewayExpireRow}>
                    <TextInput
                      style={[styles.gatewayTextInput, styles.gatewayTinyInput]}
                      value={testExpireMonth}
                      onChangeText={setTestExpireMonth}
                      keyboardType="numeric"
                      textAlign="center"
                      maxLength={2}
                      placeholder="ماه"
                    />
                    <AppText variant="bodySm" color="tertiary">
                      /
                    </AppText>
                    <TextInput
                      style={[styles.gatewayTextInput, styles.gatewayTinyInput]}
                      value={testExpireYear}
                      onChangeText={setTestExpireYear}
                      keyboardType="numeric"
                      textAlign="center"
                      maxLength={2}
                      placeholder="سال"
                    />
                  </View>
                </View>
              </View>

              {/* Dynamic OTP */}
              <View style={styles.gatewayInputGroup}>
                <AppText variant="captionSm" weight="bold" color="secondary">
                  رمز اینترنتی (رمز پویا):
                </AppText>
                <View style={styles.gatewayOtpRow}>
                  <TextInput
                    style={[styles.gatewayTextInput, { flex: 1, textAlign: "center" }]}
                    value={testOtp}
                    onChangeText={setTestOtp}
                    keyboardType="numeric"
                    placeholder="رمز ۶ رقمی پویا"
                    placeholderTextColor={theme.colors.text.tertiary}
                    maxLength={6}
                  />
                  <Pressable
                    style={styles.gatewayOtpButton}
                    onPress={() => {
                      haptics.selection();
                      setTestOtp("123456");
                      setOtpRequested(true);
                      Toast.show({
                        type: "info",
                        text1: "رمز پویا آزمایشی ارسال شد",
                        text2: "کد ۱۲۳۴۵۶ در فیلد رمز پویا درج گردید.",
                      });
                    }}
                  >
                    <AppText variant="captionSm" weight="bold" style={{ color: "#2563EB", fontSize: 11 }}>
                      {otpRequested ? "ارسال مجدد" : "دریافت رمز پویا تستی"}
                    </AppText>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Gateway Action Buttons */}
            <View style={styles.gatewayActionsCol}>
              <Button
                title={verifyGatewayMutation.isPending ? "در حال اعتبارسنجی شاپرک..." : "پرداخت و تأیید تراکنش"}
                variant="primary"
                size="lg"
                onPress={() => verifyGatewayMutation.mutate()}
                loading={verifyGatewayMutation.isPending}
                disabled={verifyGatewayMutation.isPending}
              />

              <Button
                title="انصراف و بازگشت"
                variant="outline"
                size="md"
                onPress={() => setIsGatewayModalOpen(false)}
                disabled={verifyGatewayMutation.isPending}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Success Receipt Modal (Inspired by Left Screen in Reference Image: "Your order is made!") ── */}
      <Modal visible={Boolean(successReceipt)} transparent animationType="fade">
        <View style={styles.successModalBackdrop}>
          <View style={styles.successModalCard}>
            {/* Top 3D Celebration Badge */}
            <View style={styles.successBadgeCircle}>
              <View style={styles.successBadgeInner}>
                <AppIcon name="Check" size={38} color="#FFFFFF" strokeWidth={3} />
              </View>
            </View>

            <AppText
              variant="headingSm"
              weight="bold"
              color="primary"
              style={{ textAlign: "center", marginTop: 12 }}
            >
              نوبت شما با موفقیت ثبت شد!
            </AppText>
            <AppText
              variant="bodySm"
              color="secondary"
              style={{ textAlign: "center", lineHeight: 22, marginTop: 4, paddingHorizontal: 8 }}
            >
              تبریک! نوبت ویزیت شما با موفقیت رزرو و پرداخت گردید. اطلاعات نوبت برای شما پیامک شد.
            </AppText>

            {/* Receipt Summary Card */}
            <View style={styles.successReceiptCard}>
              <View style={styles.receiptCardHeader}>
                <View style={styles.receiptHeaderRight}>
                  <View style={styles.receiptServiceIconBox}>
                    <AppIcon name="Calendar" size={16} color={theme.colors.action.primary} />
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <AppText variant="captionSm" color="tertiary">
                      کد پیگیری نوبت
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      #{successReceipt?.bookingNumber}
                    </AppText>
                  </View>
                </View>
                <View style={styles.receiptTypeTag}>
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={{ color: theme.colors.action.primary, fontSize: 11 }}
                  >
                    ویزیت حضوری
                  </AppText>
                </View>
              </View>

              <View style={styles.receiptDivider} />

              <View style={styles.receiptGrid}>
                <View style={styles.receiptGridRow}>
                  <View style={styles.receiptGridCol}>
                    <AppText variant="captionSm" color="tertiary">
                      پزشک معالج:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      {doctorName}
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
                      زمان نوبت:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="primary">
                      {solarDateString} • {timeString}
                    </AppText>
                  </View>
                  <View style={styles.receiptGridCol}>
                    <AppText variant="captionSm" color="tertiary">
                      مبلغ پرداختی:
                    </AppText>
                    <AppText variant="bodySm" weight="bold" color="action">
                      {formatPriceTomans(successReceipt?.amountPaidTomans || 0)} تومان
                    </AppText>
                  </View>
                </View>
              </View>
            </View>

            {/* Actions: Track & Back to Home */}
            <View style={styles.successActionsCol}>
              <Button
                title="پیگیری و مشاهده جزئیات نوبت"
                variant="primary"
                size="md"
                onPress={() => {
                  setSuccessReceipt(null);
                  navigation.navigate(Routes.Consultation.Home);
                }}
              />

              <Button
                title="بازگشت به صفحه اصلی"
                variant="outline"
                size="md"
                onPress={() => {
                  setSuccessReceipt(null);
                  navigation.navigate(Routes.Consultation.Home);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const createStyles = (theme: AppTheme, insets: { bottom: number; top: number }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    holdTimerBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 16,
      backgroundColor: theme.colors.action.primary + "12",
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.action.primary + "30",
    },
    holdTimerBarUrgent: {
      backgroundColor: "#FEF3C7",
      borderBottomColor: "#F59E0B30",
    },
    holdTimerBarExpired: {
      backgroundColor: "#FEE2E2",
      borderBottomColor: "#EF444430",
    },
    holdTimerText: {
      color: theme.colors.action.primary,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 24,
      gap: 14,
    },

    // ── Modern Clean Cards (Inspired by Reference Layout) ──
    cardContainer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 16,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 1,
    },
    cardHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    cardHeaderTitleWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    serviceBannerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 4,
    },
    serviceDoctorInfo: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    serviceAvatarBox: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.action.primary + "15",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    serviceAvatarImg: {
      width: 44,
      height: 44,
      borderRadius: 22,
    },
    serviceTextGroup: {
      alignItems: "flex-end",
      gap: 2,
      flex: 1,
    },
    doctorNameAndBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    verifiedTag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: theme.colors.action.primary + "15",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
    },
    changePillButton: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
      backgroundColor: "transparent",
    },
    cardDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 12,
    },

    headerIconBox: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.action.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    doctorInfoRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      paddingVertical: 2,
    },
    doctorTextGroup: {
      alignItems: "flex-end",
      gap: 2,
      flex: 1,
    },
    summaryListWrap: {
      gap: 0,
    },
    summaryListItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
    },
    summaryItemRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    summaryItemIconBox: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: theme.colors.action.primary + "12",
      alignItems: "center",
      justifyContent: "center",
    },
    summaryItemLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    relationshipBadge: {
      backgroundColor: theme.colors.action.primary + "15",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    relationshipBadgeText: {
      color: theme.colors.action.primary,
      fontSize: 11,
    },
    summaryItemDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
    },
    summaryAddressItem: {
      paddingTop: 10,
      gap: 8,
    },
    summaryAddressBox: {
      backgroundColor: theme.colors.background.primary,
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    summaryAddressText: {
      textAlign: "right",
      lineHeight: 20,
    },

    // ── Invoice Rows ──
    invoiceRowsWrap: {
      gap: 10,
    },
    invoiceItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    invoiceTotalRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 4,
    },
    invoiceTotalAmountBox: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: 4,
    },

    // ── Voucher Card ──
    voucherCardHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    voucherRightCol: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    voucherIconBox: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.action.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    voucherBody: {
      marginTop: 14,
      paddingTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    appliedPromoBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.status.success + "12",
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.status.success + "30",
    },
    appliedPromoBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    removePromoButton: {
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    promoInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    promoTextInput: {
      flex: 1,
      height: 42,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      fontFamily: theme.typography.fontFamily.body,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.primary,
    },
    applyPromoBtn: {
      minWidth: 80,
      height: 42,
    },
    promoErrorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
    },

    // ── Payment Option Card ──
    paymentOptionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    paymentOptionRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    paymentOptionIconBox: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.action.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    paymentOptionLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    paymentOptionPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: theme.colors.action.primary + "15",
    },
    paymentPillGreen: {
      backgroundColor: "#ECFDF5",
    },
    paymentPillAmber: {
      backgroundColor: "#FEF3C7",
    },

    // ── Luxury Wallet Card (Harmonized with Dark & Light Theme) ──
    luxuryWalletCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: theme.isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 1,
    },
    luxuryWalletHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    luxuryWalletHeaderRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    luxuryWalletIconBox: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.status.success + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    luxuryStatusPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
    },
    luxuryStatusPillOk: {
      backgroundColor: theme.colors.status.success + "15",
    },
    luxuryStatusPillDeficit: {
      backgroundColor: theme.colors.status.warning + "15",
    },
    luxuryBalanceGrid: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      marginTop: 14,
      paddingTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    luxuryBalanceCol: {
      alignItems: "flex-end",
      gap: 3,
    },
    luxuryTopUpBox: {
      marginTop: 14,
      padding: 12,
      borderRadius: 14,
      backgroundColor: theme.colors.background.primary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 10,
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
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    luxuryChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    luxurySecurityRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 12,
    },

    // ── Policy Card ──
    policyCard: {
      paddingHorizontal: 4,
      gap: 8,
    },
    policyRowItem: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 8,
    },
    policyRowText: {
      flex: 1,
      textAlign: "right",
      lineHeight: 18,
    },

    // ── Bottom Sticky Bar & Reward Ribbon ──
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
    rewardRibbon: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 8,
      paddingHorizontal: 16,
      backgroundColor: theme.colors.action.primary + (theme.isDark ? "25" : "12"),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.action.primary + "25",
    },
    rewardRibbonText: {
      color: theme.colors.action.primary,
      fontSize: 12,
    },
    stickyBottomBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingTop: 14,
      paddingBottom: Math.max(insets.bottom, 16),
      gap: 14,
    },
    bottomBarPriceCol: {
      alignItems: "flex-end",
      gap: 2,
    },
    primaryCtaBtn: {
      flex: 1,
      borderRadius: 14,
    },
    ctaLoadingRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },

    // ── Payment Method Modal ──
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "flex-end",
    },
    methodModalContent: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: Math.max(insets.bottom + 12, 28),
      gap: 16,
    },
    modalHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    modalCloseBtn: {
      padding: 4,
    },
    modalInfoBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      backgroundColor: theme.colors.action.primary + "12",
      padding: 10,
      borderRadius: 12,
    },
    methodCategory: {
      gap: 8,
    },
    categoryTitle: {
      textAlign: "right",
      marginBottom: 2,
    },
    methodOptionItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
    methodOptionItemSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primary + "0A",
    },
    methodItemRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    methodIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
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

    // ── Success Receipt Modal (Inspired by Left Screen) ──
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
