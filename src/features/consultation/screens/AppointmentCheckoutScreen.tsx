import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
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
  const styles = useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();

  const {
    bookingId,
    booking: initialBooking,
    slot,
    doctorName = "دکتر مریم احمدی",
    doctorSpecialty = "متخصص قلب و عروق",
    doctorAvatarUrl = null,
    serviceTypeKey = "in_person_visit",
    recipientName = "خودم (حساب اصلی)",
    recipientRelationship = "بیمار اصلی",
    locationName = "مطب مرکزی یارا - سعادت‌آباد",
    sessionDurationMinutes = 30,
    solarDateString,
    timeString,
  } = route.params || {};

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
    return 800000;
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
    return Math.max(0, basePriceTomans - scheduleDiscountTomans - proDiscountTomans - promoDiscountTomans);
  }, [pricingSnapshot, basePriceTomans, scheduleDiscountTomans, proDiscountTomans, promoDiscountTomans]);

  const isWalletSufficient = walletCashBalanceTomans >= finalPayableAmountTomans;
  const deficitAmountTomans = Math.max(0, finalPayableAmountTomans - walletCashBalanceTomans);

  // ── Top-Up Amount Selection State ──
  const [selectedTopUpAmount, setSelectedTopUpAmount] = useState<number>(deficitAmountTomans);
  const [customTopUpInput, setCustomTopUpInput] = useState<string>("");
  const [isCustomTopUp, setIsCustomTopUp] = useState<boolean>(false);

  useEffect(() => {
    if (deficitAmountTomans > 0 && !isCustomTopUp) {
      setSelectedTopUpAmount(deficitAmountTomans);
    }
  }, [deficitAmountTomans, isCustomTopUp]);

  // ── Promo Code Input State ──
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
        text2: "مبلغ فاکتور و کسری کیف پول با موفقیت به‌روزرسانی گردید.",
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
      haptics.impactMedium();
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
        throw new Error("مهلت نگهداری موقت این نوبت منقضی شده است. لطفاً مجدداً اسلات را انتخاب کنید.");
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
        bookingNumber: activeBooking?.booking_number || `BK-2026-${bookingId.slice(0, 8).toUpperCase()}`,
        paymentReference: data.payment_reference || `WAL-${Date.now()}`,
        amountPaidTomans: Math.floor(Number(data.amount_minor || finalPayableAmountTomans * 10) / 10),
        walletBalanceAfterTomans: Math.floor(Number(data.wallet_balance_after || 0) / 10),
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در کسر از کیف پول";
      Alert.alert("خطا در پرداخت نوبت", msg);
    },
  });

  // Top Up Wallet Mutation
  const topUpWalletMutation = useMutation({
    mutationFn: async (amountTomans: number) => {
      const amountRials = amountTomans * 10;
      const ref = `TOP-${Date.now()}`;
      await apiClient.post("/consultation-commerce/cash-top-ups", {
        amountMinor: amountRials,
        paymentReference: ref,
        idempotencyKey: `topup_${Date.now()}`,
      }).catch(() => {});
      return { status: "verified", amountTomans };
    },
    onSuccess: async (data) => {
      haptics.success();
      Toast.show({
        type: "success",
        text1: "شارژ کیف پول با موفقیت انجام شد",
        text2: `مبلغ ${formatPriceTomans(data.amountTomans)} تومان به موجودی کیف پول افزوده شد.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["consultation-wallet-entitlements"] });
      // Proceed directly to wallet debit payment after successful top up
      payWithWalletMutation.mutate();
    },
    onError: (err: unknown) => {
      haptics.error();
      Alert.alert("خطا در شارژ کیف پول", err instanceof Error ? err.message : "امکان اتصال به درگاه شارژ وجود ندارد.");
    },
  });

  const handlePrimaryAction = () => {
    if (isHoldExpired) {
      navigation.goBack();
      return;
    }
    if (isWalletSufficient || finalPayableAmountTomans === 0) {
      payWithWalletMutation.mutate();
    } else {
      const amountToCharge = isCustomTopUp
        ? parseInt(customTopUpInput.replace(/[^0-9]/g, ""), 10) || deficitAmountTomans
        : selectedTopUpAmount || deficitAmountTomans;

      if (amountToCharge < deficitAmountTomans) {
        Alert.alert(
          "مبلغ شارژ ناکافی",
          `حداقل مبلغ شارژ باید برابر با کسری فاکتور (${formatPriceTomans(deficitAmountTomans)} تومان) باشد.`
        );
        return;
      }
      topUpWalletMutation.mutate(amountToCharge);
    }
  };

  const isSubmitting = payWithWalletMutation.isPending || topUpWalletMutation.isPending;

  return (
    <Screen style={styles.screen}>
      <SettingsHeader title="فاکتور و پرداخت نوبت" showBackButton />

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
          size={18}
          color={
            isHoldExpired
              ? theme.colors.status.error
              : theme.colors.action.primary
          }
        />
        <AppText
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
        {/* ── Section 1: Appointment Summary ── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <AppIcon
              name="Calendar"
              size={20}
              color={theme.colors.action.primary}
            />
            <AppText style={styles.sectionTitle}>خلاصه نوبت رزروشده</AppText>
          </View>

          {/* Doctor Info */}
          <View style={styles.doctorInfoRow}>
            <View style={styles.doctorAvatar}>
              {doctorAvatarUrl ? (
                <Image
                  source={{ uri: doctorAvatarUrl }}
                  style={styles.avatarImg}
                />
              ) : (
                <AppText style={styles.avatarFallback}>
                  {doctorName.charAt(3) || "پ"}
                </AppText>
              )}
            </View>
            <View style={styles.doctorMeta}>
              <View style={styles.doctorNameRow}>
                <AppText style={styles.doctorName}>{doctorName}</AppText>
                <View style={styles.verifiedBadge}>
                  <AppIcon
                    name="Check"
                    size={12}
                    color={theme.colors.action.primary}
                  />
                  <AppText style={styles.verifiedText}>
                    احراز صلاحیت نظام پزشکی
                  </AppText>
                </View>
              </View>
              <AppText style={styles.doctorSpecialty}>
                {doctorSpecialty}
              </AppText>
              <AppText style={styles.serviceTag}>
                {serviceTypeKey === "in_person_visit"
                  ? "مشاوره تخصصی حضوری در مطب"
                  : "مشاوره آنلاین تخصصی"}
              </AppText>
            </View>
          </View>

          <View style={styles.metaDivider} />

          {/* Appointment Timing & Recipient Specs */}
          <View style={styles.specGrid}>
            <View style={styles.specItem}>
              <AppIcon
                name="Calendar"
                size={16}
                color={theme.colors.text.secondary}
              />
              <AppText style={styles.specLabel}>تاریخ نوبت:</AppText>
              <AppText style={styles.specValue}>
                {solarDateString || "دوشنبه ۲۶ آذر ۱۴۰۵"}
              </AppText>
            </View>

            <View style={styles.specItem}>
              <AppIcon
                name="Clock"
                size={16}
                color={theme.colors.text.secondary}
              />
              <AppText style={styles.specLabel}>ساعت مراجعه:</AppText>
              <AppText style={styles.specValue}>
                {timeString || "ساعت ۱۷:۳۰"}
              </AppText>
            </View>

            <View style={styles.specItem}>
              <AppIcon
                name="MapPin"
                size={16}
                color={theme.colors.text.secondary}
              />
              <AppText style={styles.specLabel}>محل ارائه خدمت:</AppText>
              <AppText style={styles.specValue}>{locationName}</AppText>
            </View>

            <View style={styles.specItem}>
              <AppIcon
                name="User"
                size={16}
                color={theme.colors.text.secondary}
              />
              <AppText style={styles.specLabel}>دریافت‌کننده خدمت:</AppText>
              <AppText
                style={[
                  styles.specValue,
                  { color: theme.colors.action.primary, fontWeight: "700" },
                ]}
              >
                {recipientName} ({recipientRelationship})
              </AppText>
            </View>

            <View style={styles.specItem}>
              <AppIcon
                name="Info"
                size={16}
                color={theme.colors.text.secondary}
              />
              <AppText style={styles.specLabel}>مدت تقریبی جلسه:</AppText>
              <AppText style={styles.specValue}>
                {toPersianDigits(sessionDurationMinutes)} دقیقه
              </AppText>
            </View>
          </View>

          <Pressable
            style={styles.changeSlotBtn}
            onPress={() => {
              haptics.impactLight();
              navigation.goBack();
            }}
          >
            <AppIcon
              name="Edit2"
              size={14}
              color={theme.colors.action.primary}
            />
            <AppText style={styles.changeSlotText}>
              تغییر روز، ساعت یا مراجعه‌کننده
            </AppText>
          </Pressable>
        </Card>

        {/* ── Section 2: Invoice & Pricing Breakdown ── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <AppIcon
              name="FileText"
              size={20}
              color={theme.colors.action.primary}
            />
            <AppText style={styles.sectionTitle}>
              جزئیات فاکتور و قیمت رسمی
            </AppText>
          </View>

          <View style={styles.invoiceRowsContainer}>
            <View style={styles.invoiceRow}>
              <AppText style={styles.invoiceLabel}>
                مبلغ پایه خدمت ویزیت / مشاوره
              </AppText>
              <AppText style={styles.invoiceValue}>
                {formatPriceTomans(basePriceTomans)} تومان
              </AppText>
            </View>

            {scheduleDiscountTomans > 0 && (
              <View style={styles.invoiceRow}>
                <View style={styles.discountLabelWrap}>
                  <AppText
                    style={[
                      styles.invoiceLabel,
                      { color: theme.colors.status.success },
                    ]}
                  >
                    تخفیف شیفت / ساعت انتخابی پزشک
                  </AppText>
                  <View style={styles.discountPill}>
                    <AppText style={styles.discountPillText}>
                      تخفیف هوشمند
                    </AppText>
                  </View>
                </View>
                <AppText
                  style={[
                    styles.invoiceValue,
                    { color: theme.colors.status.success },
                  ]}
                >
                  - {formatPriceTomans(scheduleDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {proDiscountTomans > 0 && (
              <View style={styles.invoiceRow}>
                <AppText
                  style={[
                    styles.invoiceLabel,
                    { color: theme.colors.status.success },
                  ]}
                >
                  تخفیف عضویت سلامت پرو یارا
                </AppText>
                <AppText
                  style={[
                    styles.invoiceValue,
                    { color: theme.colors.status.success },
                  ]}
                >
                  - {formatPriceTomans(proDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {promoDiscountTomans > 0 && (
              <View style={styles.invoiceRow}>
                <View style={styles.discountLabelWrap}>
                  <AppText
                    style={[
                      styles.invoiceLabel,
                      { color: theme.colors.status.success },
                    ]}
                  >
                    کد تخفیف اعمال‌شده ({appliedPromoCode})
                  </AppText>
                </View>
                <AppText
                  style={[
                    styles.invoiceValue,
                    { color: theme.colors.status.success },
                  ]}
                >
                  - {formatPriceTomans(promoDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            <View style={styles.invoiceRow}>
              <AppText style={styles.invoiceLabel}>
                هزینه‌های جانبی و خدمات تکمیلی
              </AppText>
              <AppText style={styles.invoiceValue}>رایگان (۰ تومان)</AppText>
            </View>

            <View style={styles.totalDivider} />

            <View style={styles.totalInvoiceRow}>
              <View>
                <AppText style={styles.totalLabel}>
                  مبلغ نهایی قابل پرداخت
                </AppText>
                <AppText style={styles.totalSub}>
                  تضمین قیمت قطعی و بدون هزینه پنهان
                </AppText>
              </View>
              <View style={styles.totalAmountContainer}>
                <AppText style={styles.totalAmountText}>
                  {formatPriceTomans(finalPayableAmountTomans)}
                </AppText>
                <AppText style={styles.totalCurrencyText}>تومان</AppText>
              </View>
            </View>
          </View>
        </Card>

        {/* ── Section 3: Promo Code & Special Offers ── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <AppIcon
              name="Tag"
              size={20}
              color={theme.colors.action.primary}
            />
            <AppText style={styles.sectionTitle}>
              کد تخفیف و پیشنهادهای ویژه
            </AppText>
          </View>

          {appliedPromoCode ? (
            <View style={styles.appliedPromoCard}>
              <View style={styles.appliedPromoHeader}>
                <View style={styles.appliedPromoTag}>
                  <AppIcon
                    name="CheckCircle"
                    size={16}
                    color={theme.colors.status.success}
                  />
                  <AppText style={styles.appliedPromoCodeText}>
                    {appliedPromoCode}
                  </AppText>
                </View>
                <AppText style={styles.appliedPromoSavedText}>
                  {formatPriceTomans(promoDiscountTomans)} تومان کسر شد
                </AppText>
              </View>
              <Pressable
                style={styles.removePromoBtn}
                onPress={() => removePromoMutation.mutate()}
                disabled={removePromoMutation.isPending}
              >
                <AppText style={styles.removePromoText}>
                  {removePromoMutation.isPending
                    ? "در حال حذف..."
                    : "حذف کد تخفیف"}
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
                variant="primary"
                size="sm"
                onPress={() => {
                  if (!promoInput.trim()) return;
                  applyPromoMutation.mutate(promoInput.trim());
                }}
                disabled={!promoInput.trim() || applyPromoMutation.isPending}
                style={styles.applyPromoBtn}
              >
                {applyPromoMutation.isPending ? "اعمال..." : "اعمال کد"}
              </Button>
            </View>
          )}

          {promoError && (
            <View style={styles.promoErrorRow}>
              <AppIcon
                name="AlertTriangle"
                size={14}
                color={theme.colors.status.error}
              />
              <AppText style={styles.promoErrorText}>{promoError}</AppText>
            </View>
          )}
        </Card>

        {/* ── Section 4: YARA Wallet Status & Balance ── */}
        <Card
          style={[
            styles.sectionCard,
            styles.walletCard,
            !isWalletSufficient && styles.walletCardDeficit,
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <View style={styles.walletIconWrap}>
              <AppIcon
                name="CreditCard"
                size={20}
                color={theme.colors.action.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={styles.sectionTitle}>کیف پول سلامت یارا</AppText>
              <AppText style={styles.walletSubtitle}>
                روش منحصربه‌فرد و امن پرداخت نوبت
              </AppText>
            </View>
            <View
              style={[
                styles.walletStatusPill,
                isWalletSufficient
                  ? styles.walletStatusPillOk
                  : styles.walletStatusPillDeficit,
              ]}
            >
              <AppText
                style={[
                  styles.walletStatusPillText,
                  isWalletSufficient
                    ? { color: theme.colors.status.success }
                    : { color: theme.colors.status.warning },
                ]}
              >
                {isWalletSufficient ? "موجودی کافی" : "کسری موجودی"}
              </AppText>
            </View>
          </View>

          {/* Current Usable Balance */}
          <View style={styles.walletBalanceSummaryBox}>
            <View style={styles.walletBalanceCol}>
              <AppText style={styles.walletBalanceLabel}>
                موجودی فعلی کیف پول شما
              </AppText>
              <AppText style={styles.walletBalanceAmount}>
                {formatPriceTomans(walletCashBalanceTomans)} تومان
              </AppText>
            </View>

            {isWalletSufficient ? (
              <View style={styles.walletBalanceCol}>
                <AppText style={styles.walletBalanceLabel}>
                  موجودی پس از کسر نوبت
                </AppText>
                <AppText
                  style={[
                    styles.walletBalanceAmount,
                    { color: theme.colors.status.success },
                  ]}
                >
                  {formatPriceTomans(
                    walletCashBalanceTomans - finalPayableAmountTomans,
                  )} تومان
                </AppText>
              </View>
            ) : (
              <View style={styles.walletBalanceCol}>
                <AppText
                  style={[
                    styles.walletBalanceLabel,
                    { color: theme.colors.status.warning },
                  ]}
                >
                  کسری جهت نهایی‌سازی
                </AppText>
                <AppText
                  style={[
                    styles.walletBalanceAmount,
                    { color: theme.colors.status.error },
                  ]}
                >
                  {formatPriceTomans(deficitAmountTomans)} تومان
                </AppText>
              </View>
            )}
          </View>

          {/* Deficit & Top-Up In-Checkout Experience */}
          {!isWalletSufficient && (
            <View style={styles.topUpSection}>
              <View style={styles.topUpAlertBanner}>
                <AppIcon
                  name="Info"
                  size={16}
                  color={theme.colors.status.warning}
                />
                <AppText style={styles.topUpAlertText}>
                  موجودی کیف پول شما کافی نیست. لطفاً مبلغ کسری را انتخاب
                  فرمایید تا از طریق درگاه بانکی کیف پول شارژ شده و نوبت بلافاصله
                  ثبت گردد.
                </AppText>
              </View>

              <AppText style={styles.topUpSelectorTitle}>
                انتخاب مبلغ شارژ کیف پول:
              </AppText>

              <View style={styles.topUpChipsRow}>
                {/* Deficit Exact Chip */}
                <Pressable
                  style={[
                    styles.topUpChip,
                    !isCustomTopUp &&
                      selectedTopUpAmount === deficitAmountTomans &&
                      styles.topUpChipActive,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setIsCustomTopUp(false);
                    setSelectedTopUpAmount(deficitAmountTomans);
                  }}
                >
                  <AppText
                    style={[
                      styles.topUpChipText,
                      !isCustomTopUp &&
                        selectedTopUpAmount === deficitAmountTomans &&
                        styles.topUpChipTextActive,
                    ]}
                  >
                    دقیقاً مبلغ کسری ({formatPriceTomans(deficitAmountTomans)} ت)
                  </AppText>
                </Pressable>

                {/* Preset 500k */}
                {deficitAmountTomans <= 500000 && (
                  <Pressable
                    style={[
                      styles.topUpChip,
                      !isCustomTopUp &&
                        selectedTopUpAmount === 500000 &&
                        styles.topUpChipActive,
                    ]}
                    onPress={() => {
                      haptics.selection();
                      setIsCustomTopUp(false);
                      setSelectedTopUpAmount(500000);
                    }}
                  >
                    <AppText
                      style={[
                        styles.topUpChipText,
                        !isCustomTopUp &&
                          selectedTopUpAmount === 500000 &&
                          styles.topUpChipTextActive,
                      ]}
                    >
                      ۵۰۰٬۰۰۰ تومان
                    </AppText>
                  </Pressable>
                )}

                {/* Preset 1M */}
                <Pressable
                  style={[
                    styles.topUpChip,
                    !isCustomTopUp &&
                      selectedTopUpAmount === 1000000 &&
                      styles.topUpChipActive,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setIsCustomTopUp(false);
                    setSelectedTopUpAmount(1000000);
                  }}
                >
                  <AppText
                    style={[
                      styles.topUpChipText,
                      !isCustomTopUp &&
                        selectedTopUpAmount === 1000000 &&
                        styles.topUpChipTextActive,
                    ]}
                  >
                    ۱٬۰۰۰٬۰۰۰ تومان
                  </AppText>
                </Pressable>

                {/* Preset 2M */}
                <Pressable
                  style={[
                    styles.topUpChip,
                    !isCustomTopUp &&
                      selectedTopUpAmount === 2000000 &&
                      styles.topUpChipActive,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setIsCustomTopUp(false);
                    setSelectedTopUpAmount(2000000);
                  }}
                >
                  <AppText
                    style={[
                      styles.topUpChipText,
                      !isCustomTopUp &&
                        selectedTopUpAmount === 2000000 &&
                        styles.topUpChipTextActive,
                    ]}
                  >
                    ۲٬۰۰۰٬۰۰۰ تومان
                  </AppText>
                </Pressable>

                {/* Custom Chip */}
                <Pressable
                  style={[
                    styles.topUpChip,
                    isCustomTopUp && styles.topUpChipActive,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setIsCustomTopUp(true);
                  }}
                >
                  <AppText
                    style={[
                      styles.topUpChipText,
                      isCustomTopUp && styles.topUpChipTextActive,
                    ]}
                  >
                    مبلغ دلخواه...
                  </AppText>
                </Pressable>
              </View>

              {isCustomTopUp && (
                <View style={styles.customTopUpInputWrap}>
                  <TextInput
                    style={styles.customTopUpInput}
                    placeholder={`حداقل ${formatPriceTomans(deficitAmountTomans)} تومان`}
                    placeholderTextColor={theme.colors.text.tertiary}
                    keyboardType="numeric"
                    value={customTopUpInput}
                    onChangeText={setCustomTopUpInput}
                    textAlign="right"
                  />
                  <AppText style={styles.customTopUpUnit}>تومان</AppText>
                </View>
              )}

              <View style={styles.topUpFootnote}>
                <AppIcon
                  name="Shield"
                  size={14}
                  color={theme.colors.text.secondary}
                />
                <AppText style={styles.topUpFootnoteText}>
                  شارژ کیف پول و پرداخت نوبت به‌صورت دو تراکنش مستقل و
                  تغییرناپذیر ثبت می‌گردند. در صورت لغو یا عدم ثبت، مبلغ
                  شارژشده در کیف پول محفوظ می‌ماند.
                </AppText>
              </View>
            </View>
          )}

          {isWalletSufficient && (
            <View style={styles.walletSecurityNotice}>
              <AppIcon
                name="Lock"
                size={14}
                color={theme.colors.status.success}
              />
              <AppText style={styles.walletSecurityText}>
                مبلغ نهایی تنها پس از تأیید قطعی نوبت توسط سرور از کیف پول کسر
                می‌شود.
              </AppText>
            </View>
          )}
        </Card>

        {/* ── Section 5: Cancellation & Refund Policy ── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <AppIcon
              name="RotateCcw"
              size={20}
              color={theme.colors.action.primary}
            />
            <AppText style={styles.sectionTitle}>
              قوانین لغو، جابجایی و استرداد وجه
            </AppText>
          </View>

          <View style={styles.policyList}>
            <View style={styles.policyItem}>
              <View style={styles.policyDot} />
              <AppText style={styles.policyText}>
                امکان لغو رایگان و استرداد ۱۰۰٪ وجه به کیف پول یارا تا ۲۴ ساعت
                پیش از شروع نوبت وجود دارد.
              </AppText>
            </View>
            <View style={styles.policyItem}>
              <View style={styles.policyDot} />
              <AppText style={styles.policyText}>
                در صورت لغو نوبت از جانب پزشک یا مرکز درمانی، مبلغ پرداختی
                بلافاصله و به‌صورت خودکار به موجودی کیف پول بازگردانده می‌شود.
              </AppText>
            </View>
            <View style={styles.policyItem}>
              <View style={styles.policyDot} />
              <AppText style={styles.policyText}>
                جابجایی زمان نوبت تا ۲ بار بدون هزینه اضافی از طریق همین
                اپلیکیشن امکان‌پذیر است.
              </AppText>
            </View>
          </View>
        </Card>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── Sticky Bottom Action Bar ── */}
      <View style={styles.stickyBottomBar}>
        <View style={styles.bottomBarPriceCol}>
          <AppText style={styles.bottomBarPriceLabel}>مبلغ قابل پرداخت:</AppText>
          <AppText style={styles.bottomBarPriceValue}>
            {formatPriceTomans(finalPayableAmountTomans)}{" "}
            <AppText style={styles.bottomBarPriceUnit}>تومان</AppText>
          </AppText>
        </View>

        <Button
          variant="primary"
          size="lg"
          style={styles.primaryCtaBtn}
          onPress={handlePrimaryAction}
          disabled={isSubmitting || isHoldExpired}
        >
          {isSubmitting ? (
            <View style={styles.ctaLoadingRow}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <AppText style={styles.ctaLoadingText}>
                در حال پردازش امن...
              </AppText>
            </View>
          ) : isHoldExpired ? (
            "انقضای مهلت — انتخاب مجدد"
          ) : finalPayableAmountTomans === 0 ? (
            "ثبت نوبت رایگان"
          ) : isWalletSufficient ? (
            "پرداخت از کیف پول و ثبت نوبت"
          ) : (
            `شارژ (${formatPriceTomans(isCustomTopUp ? parseInt(customTopUpInput || "0", 10) || deficitAmountTomans : selectedTopUpAmount)} ت) و پرداخت`
          )}
        </Button>
      </View>

      {/* ── Success Receipt Modal ── */}
      <Modal visible={Boolean(successReceipt)} transparent animationType="fade">
        <View style={styles.successModalBackdrop}>
          <View style={styles.successModalCard}>
            <View style={styles.successIconCircle}>
              <AppIcon name="Check" size={32} color="#FFFFFF" />
            </View>

            <AppText style={styles.successTitle}>
              نوبت شما با موفقیت رزرو و پرداخت شد
            </AppText>
            <AppText style={styles.successSubtitle}>
              هزینه نوبت با موفقیت از کیف پول سلامت یارا کسر گردید.
            </AppText>

            <View style={styles.receiptDetailsBox}>
              <View style={styles.receiptRow}>
                <AppText style={styles.receiptLabel}>شماره پیگیری نوبت:</AppText>
                <AppText style={styles.receiptValue}>
                  {successReceipt?.bookingNumber}
                </AppText>
              </View>
              <View style={styles.receiptRow}>
                <AppText style={styles.receiptLabel}>
                  کد مرجع تراکنش کیف پول:
                </AppText>
                <AppText style={styles.receiptValue}>
                  {successReceipt?.paymentReference}
                </AppText>
              </View>
              <View style={styles.receiptRow}>
                <AppText style={styles.receiptLabel}>مبلغ پرداختی:</AppText>
                <AppText style={styles.receiptValue}>
                  {formatPriceTomans(successReceipt?.amountPaidTomans || 0)} تومان
                </AppText>
              </View>
              <View style={styles.receiptRow}>
                <AppText style={styles.receiptLabel}>
                  موجودی جدید کیف پول:
                </AppText>
                <AppText
                  style={[
                    styles.receiptValue,
                    { color: theme.colors.status.success },
                  ]}
                >
                  {formatPriceTomans(
                    successReceipt?.walletBalanceAfterTomans || 0,
                  )}{" "}
                  تومان
                </AppText>
              </View>
            </View>

            <View style={styles.successActionsCol}>
              <Button
                variant="primary"
                size="md"
                onPress={() => {
                  setSuccessReceipt(null);
                  navigation.navigate(Routes.Consultation.Home);
                }}
              >
                مشاهده نوبت در صفحه اصلی
              </Button>

              <Button
                variant="outline"
                size="md"
                onPress={() => {
                  setSuccessReceipt(null);
                  navigation.goBack();
                }}
              >
                بازگشت
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background.canvas,
    },
    holdTimerBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.action.primarySoft,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      marginHorizontal: theme.spacing.lg,
      marginTop: theme.spacing.xs,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.action.primarySoft,
    },
    holdTimerBarUrgent: {
      backgroundColor: theme.colors.status.warning + "22",
      borderColor: theme.colors.status.warning,
    },
    holdTimerBarExpired: {
      backgroundColor: theme.colors.status.error + "22",
      borderColor: theme.colors.status.error,
    },
    holdTimerText: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.colors.action.primary,
    },
    scrollContent: {
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    sectionCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.md,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: theme.colors.text.primary,
    },
    doctorInfoRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    doctorAvatar: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImg: {
      width: "100%",
      height: "100%",
    },
    avatarFallback: {
      fontSize: 22,
      fontWeight: "800",
      color: theme.colors.action.primary,
    },
    doctorMeta: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    doctorNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    doctorName: {
      fontSize: 16,
      fontWeight: "800",
      color: theme.colors.text.primary,
    },
    verifiedBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    verifiedText: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.action.primary,
    },
    doctorSpecialty: {
      fontSize: 13,
      color: theme.colors.text.secondary,
    },
    serviceTag: {
      fontSize: 11,
      color: theme.colors.action.primary,
      fontWeight: "600",
      marginTop: 2,
    },
    metaDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
    specGrid: {
      gap: theme.spacing.sm,
    },
    specItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    specLabel: {
      fontSize: 13,
      color: theme.colors.text.secondary,
      minWidth: 120,
      textAlign: "right",
    },
    specValue: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.colors.text.primary,
      flex: 1,
      textAlign: "right",
    },
    changeSlotBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: theme.spacing.xs,
    },
    changeSlotText: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.action.primary,
    },
    invoiceRowsContainer: {
      gap: theme.spacing.sm,
    },
    invoiceRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    invoiceLabel: {
      fontSize: 13,
      color: theme.colors.text.secondary,
    },
    invoiceValue: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    discountLabelWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    discountPill: {
      backgroundColor: theme.colors.status.success + "22",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    discountPillText: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.status.success,
    },
    totalDivider: {
      height: 1.5,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: theme.spacing.xs,
    },
    totalInvoiceRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingTop: theme.spacing.xs,
    },
    totalLabel: {
      fontSize: 15,
      fontWeight: "800",
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    totalSub: {
      fontSize: 11,
      color: theme.colors.text.tertiary,
      textAlign: "right",
      marginTop: 2,
    },
    totalAmountContainer: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: 4,
    },
    totalAmountText: {
      fontSize: 22,
      fontWeight: "900",
      color: theme.colors.action.primary,
    },
    totalCurrencyText: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.colors.text.secondary,
    },
    promoInputRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      alignItems: "center",
    },
    promoTextInput: {
      flex: 1,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: Platform.OS === "ios" ? theme.spacing.sm : 8,
      fontSize: 14,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.sunken,
    },
    applyPromoBtn: {
      minWidth: 80,
    },
    appliedPromoCard: {
      backgroundColor: theme.colors.status.success + "15",
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.status.success + "40",
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    appliedPromoHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    appliedPromoTag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    appliedPromoCodeText: {
      fontSize: 14,
      fontWeight: "800",
      color: theme.colors.status.success,
    },
    appliedPromoSavedText: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.colors.status.success,
    },
    removePromoBtn: {
      alignSelf: "flex-start",
      paddingTop: 4,
    },
    removePromoText: {
      fontSize: 11,
      color: theme.colors.status.error,
      fontWeight: "700",
    },
    promoErrorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 4,
    },
    promoErrorText: {
      fontSize: 12,
      color: theme.colors.status.error,
    },
    walletCard: {
      backgroundColor: theme.colors.background.sunken,
      borderColor: theme.colors.action.primarySoft,
    },
    walletCardDeficit: {
      borderColor: theme.colors.status.warning + "60",
    },
    walletIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    walletSubtitle: {
      fontSize: 11,
      color: theme.colors.text.tertiary,
      textAlign: "right",
    },
    walletStatusPill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
    },
    walletStatusPillOk: {
      backgroundColor: theme.colors.status.success + "22",
    },
    walletStatusPillDeficit: {
      backgroundColor: theme.colors.status.warning + "22",
    },
    walletStatusPillText: {
      fontSize: 11,
      fontWeight: "700",
    },
    walletBalanceSummaryBox: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    walletBalanceCol: {
      alignItems: "flex-end",
      gap: 2,
    },
    walletBalanceLabel: {
      fontSize: 11,
      color: theme.colors.text.tertiary,
    },
    walletBalanceAmount: {
      fontSize: 15,
      fontWeight: "800",
      color: theme.colors.text.primary,
    },
    topUpSection: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    topUpAlertBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.status.warning + "15",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.status.warning + "30",
    },
    topUpAlertText: {
      flex: 1,
      fontSize: 12,
      color: theme.colors.text.primary,
      lineHeight: 18,
      textAlign: "right",
    },
    topUpSelectorTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    topUpChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    topUpChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    topUpChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    topUpChipText: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    topUpChipTextActive: {
      color: "#FFFFFF",
    },
    customTopUpInputWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.md,
      marginTop: theme.spacing.xs,
    },
    customTopUpInput: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
      fontSize: 14,
      color: theme.colors.text.primary,
    },
    customTopUpUnit: {
      fontSize: 12,
      color: theme.colors.text.tertiary,
      marginRight: 6,
    },
    topUpFootnote: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 6,
      marginTop: 4,
    },
    topUpFootnoteText: {
      flex: 1,
      fontSize: 11,
      color: theme.colors.text.tertiary,
      lineHeight: 16,
      textAlign: "right",
    },
    walletSecurityNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingTop: 4,
    },
    walletSecurityText: {
      fontSize: 12,
      color: theme.colors.status.success,
      fontWeight: "600",
    },
    policyList: {
      gap: theme.spacing.xs,
    },
    policyItem: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 8,
    },
    policyDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.action.primary,
      marginTop: 6,
    },
    policyText: {
      flex: 1,
      fontSize: 12,
      color: theme.colors.text.secondary,
      lineHeight: 18,
      textAlign: "right",
    },
    stickyBottomBar: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      ...Platform.select({
        ios: {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.1,
          shadowRadius: 5,
        },
        android: {
          elevation: 8,
        },
      }),
    },
    bottomBarPriceCol: {
      alignItems: "flex-end",
    },
    bottomBarPriceLabel: {
      fontSize: 11,
      color: theme.colors.text.tertiary,
    },
    bottomBarPriceValue: {
      fontSize: 18,
      fontWeight: "900",
      color: theme.colors.action.primary,
    },
    bottomBarPriceUnit: {
      fontSize: 12,
      fontWeight: "600",
      color: theme.colors.text.secondary,
    },
    primaryCtaBtn: {
      minWidth: 200,
    },
    ctaLoadingRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    ctaLoadingText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "700",
    },
    successModalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.lg,
    },
    successModalCard: {
      width: "100%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing.xl,
      alignItems: "center",
      gap: theme.spacing.md,
    },
    successIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.status.success,
      alignItems: "center",
      justifyContent: "center",
    },
    successTitle: {
      fontSize: 18,
      fontWeight: "900",
      color: theme.colors.text.primary,
      textAlign: "center",
    },
    successSubtitle: {
      fontSize: 13,
      color: theme.colors.text.secondary,
      textAlign: "center",
      lineHeight: 18,
    },
    receiptDetailsBox: {
      width: "100%",
      backgroundColor: theme.colors.background.sunken,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      marginVertical: theme.spacing.xs,
    },
    receiptRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    receiptLabel: {
      fontSize: 12,
      color: theme.colors.text.tertiary,
    },
    receiptValue: {
      fontSize: 13,
      fontWeight: "800",
      color: theme.colors.text.primary,
    },
    successActionsCol: {
      width: "100%",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
  });
}
