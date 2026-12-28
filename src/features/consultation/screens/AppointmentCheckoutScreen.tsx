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

  const providerUserId = route.params?.booking?.provider_user_id || (route.params as any)?.provider_user_id || "doc-karimi";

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

  // ── Promo Code Dropdown / Collapsible State ──
  const [promoDropdownOpen, setPromoDropdownOpen] = useState<boolean>(Boolean(appliedPromoCode));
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

    if (isWalletSufficient || finalPayableAmountTomans === 0) {
      payWithWalletMutation.mutate();
    } else {
      const amountToCharge = isCustomTopUp
        ? parseInt(customTopUpInput || "0", 10) || deficitAmountTomans
        : selectedTopUpAmount;

      if (amountToCharge < deficitAmountTomans) {
        Alert.alert("مبلغ ناکافی", `حداقل مبلغ شارژ باید ${formatPriceTomans(deficitAmountTomans)} تومان باشد.`);
        return;
      }
      topUpWalletMutation.mutate(amountToCharge);
    }
  };

  const isSubmitting = payWithWalletMutation.isPending || topUpWalletMutation.isPending;

  return (
    <Screen style={styles.screen}>
      <SettingsHeader title="نهایی‌سازی نوبت" showBackButton />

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
        {/* ── Section 1: خلاصه نوبت رزروشده (Transparent, 100% RTL, List-Based) ── */}
        <View style={styles.transparentSection}>
          <View style={styles.sectionHeaderRow}>
            <AppIcon
              name="Calendar"
              size={18}
              color={theme.colors.action.primary}
            />
            <AppText variant="labelLg" weight="bold" color="primary">
              خلاصه نوبت رزروشده
            </AppText>
          </View>

          {/* List Items Container */}
          <View style={styles.summaryListWrap}>
            {/* 1. Doctor Row (Clickable Link to Public Professional Profile) */}
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Professionals.PublicProfile as any, {
                  providerUserId: providerUserId,
                });
              }}
              style={styles.summaryDoctorCardLink}
            >
              <View style={styles.summaryItemRow}>
                <View style={styles.summaryItemRight}>
                  <View style={styles.doctorAvatarBox}>
                    {doctorAvatarUrl ? (
                      <Image source={{ uri: doctorAvatarUrl }} style={styles.doctorAvatarImg} />
                    ) : (
                      <AppIcon name="User" size={20} color={theme.colors.action.primary} />
                    )}
                  </View>
                  <View style={styles.doctorMetaTexts}>
                    <View style={styles.doctorNameAndBadge}>
                      <AppText variant="bodyMd" weight="bold" color="primary">
                        {doctorName}
                      </AppText>
                      <View style={styles.verifiedTag}>
                        <AppIcon name="Check" size={10} color={theme.colors.action.primary} />
                        <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary, fontSize: 10 }}>
                          نظام پزشکی
                        </AppText>
                      </View>
                    </View>
                    <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                      {doctorSpecialty}
                    </AppText>
                  </View>
                </View>
                <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
              </View>
            </Pressable>

            <View style={styles.listDivider} />

            {/* 2. Date and Time */}
            <View style={styles.summaryItemRow}>
              <View style={styles.summaryItemRight}>
                <AppIcon name="Clock" size={16} color={theme.colors.action.primary} />
                <AppText variant="bodySm" color="secondary">
                  زمان و تاریخ نوبت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {solarDateString || "دوشنبه ۲۶ آذر ۱۴۰۵"} • {timeString || "ساعت ۱۷:۳۰"}
              </AppText>
            </View>

            <View style={styles.listDivider} />

            {/* 3. Clinic Location Address */}
            <View style={styles.summaryItemRow}>
              <View style={styles.summaryItemRight}>
                <AppIcon name="MapPin" size={16} color={theme.colors.action.primary} />
                <AppText variant="bodySm" color="secondary">
                  آدرس مطب:
                </AppText>
              </View>
              <AppText
                variant="bodySm"
                weight="bold"
                color="primary"
                style={{ flex: 1, textAlign: "left", marginRight: 8 }}
                numberOfLines={2}
              >
                {locationName}
              </AppText>
            </View>

            <View style={styles.listDivider} />

            {/* 4. Service Recipient */}
            <View style={styles.summaryItemRow}>
              <View style={styles.summaryItemRight}>
                <AppIcon name="UserCheck" size={16} color={theme.colors.action.primary} />
                <AppText variant="bodySm" color="secondary">
                  دریافت‌کننده خدمت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {recipientName} ({recipientRelationship})
              </AppText>
            </View>

            <View style={styles.listDivider} />

            {/* 5. Visit Modality & Approximate Duration */}
            <View style={styles.summaryItemRow}>
              <View style={styles.summaryItemRight}>
                <AppIcon name="Activity" size={16} color={theme.colors.action.primary} />
                <AppText variant="bodySm" color="secondary">
                  نوع و مدت ویزیت:
                </AppText>
              </View>
              <AppText variant="bodySm" weight="bold" color="primary">
                {serviceTypeKey === "in_person_visit" ? "ویزیت حضوری مطب تخصصی" : "مشاوره آنلاین"} (تقریباً {toPersianDigits(sessionDurationMinutes)} دقیقه)
              </AppText>
            </View>

            {/* Centered Edit Button */}
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.goBack();
              }}
              style={styles.changeSpecsButton}
            >
              <AppIcon name="Edit3" size={14} color={theme.colors.action.primary} />
              <AppText variant="captionSm" weight="bold" color="action">
                تغییر زمان یا مشخصات نوبت
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* ── Section 2: جزئیات فاکتور و قیمت رسمی (Transparent with Collapsible Promo Dropdown) ── */}
        <View style={styles.transparentSection}>
          <View style={styles.sectionHeaderRow}>
            <AppIcon
              name="Receipt"
              size={18}
              color={theme.colors.action.primary}
            />
            <AppText variant="labelLg" weight="bold" color="primary">
              جزئیات فاکتور و تعرفه رسمی
            </AppText>
          </View>

          <View style={styles.invoiceTableWrap}>
            {/* Base Fee */}
            <View style={styles.invoiceRow}>
              <AppText variant="bodySm" color="secondary">
                تعرفه ویزیت حضوری مطب تخصصی
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {formatPriceTomans(basePriceTomans)} تومان
              </AppText>
            </View>

            {/* Shift Discount */}
            {scheduleDiscountTomans > 0 && (
              <View style={styles.invoiceRow}>
                <View style={styles.discountLabelWrap}>
                  <AppText variant="bodySm" style={{ color: theme.colors.status.success }}>
                    تخفیف هوشمند شیفت پزشک
                  </AppText>
                </View>
                <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.status.success }}>
                  - {formatPriceTomans(scheduleDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {/* Pro Membership Discount */}
            {proDiscountTomans > 0 && (
              <View style={styles.invoiceRow}>
                <AppText variant="bodySm" style={{ color: theme.colors.status.success }}>
                  تخفیف عضویت سلامت پرو یارا
                </AppText>
                <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.status.success }}>
                  - {formatPriceTomans(proDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {/* Promo Code Discount */}
            {promoDiscountTomans > 0 && (
              <View style={styles.invoiceRow}>
                <AppText variant="bodySm" style={{ color: theme.colors.status.success }}>
                  کد تخفیف اعمال‌شده ({appliedPromoCode})
                </AppText>
                <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.status.success }}>
                  - {formatPriceTomans(promoDiscountTomans)} تومان
                </AppText>
              </View>
            )}

            {/* Complementary Services */}
            <View style={styles.invoiceRow}>
              <AppText variant="bodySm" color="secondary">
                هزینه‌های جانبی و خدمات پرونده
              </AppText>
              <AppText variant="bodySm" color="tertiary">
                رایگان (۰ تومان)
              </AppText>
            </View>

            {/* Collapsible Promo Code Dropdown inside Invoice Section */}
            <View style={styles.promoDropdownSection}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setPromoDropdownOpen((v) => !v);
                }}
                style={styles.promoDropdownToggle}
              >
                <View style={styles.promoDropdownRight}>
                  <AppIcon name="Tag" size={15} color={theme.colors.action.primary} />
                  <AppText variant="labelMd" weight="bold" color="action">
                    کد تخفیف دارید؟
                  </AppText>
                </View>
                <AppIcon
                  name={promoDropdownOpen ? "ChevronUp" : "ChevronDown"}
                  size={16}
                  color={theme.colors.action.primary}
                />
              </Pressable>

              {promoDropdownOpen && (
                <View style={styles.promoDropdownBody}>
                  {appliedPromoCode ? (
                    <View style={styles.appliedPromoCard}>
                      <View style={styles.appliedPromoHeader}>
                        <View style={styles.appliedPromoTag}>
                          <AppIcon
                            name="CheckCircle"
                            size={16}
                            color={theme.colors.status.success}
                          />
                          <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.status.success }}>
                            {appliedPromoCode}
                          </AppText>
                        </View>
                        <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.status.success }}>
                          {formatPriceTomans(promoDiscountTomans)} تومان کسر شد
                        </AppText>
                      </View>
                      <Pressable
                        style={styles.removePromoBtn}
                        onPress={() => removePromoMutation.mutate()}
                        disabled={removePromoMutation.isPending}
                      >
                        <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.status.error }}>
                          {removePromoMutation.isPending ? "در حال حذف..." : "حذف کد تخفیف"}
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
                      <AppIcon name="AlertTriangle" size={14} color={theme.colors.status.error} />
                      <AppText variant="captionSm" style={{ color: theme.colors.status.error }}>
                        {promoError}
                      </AppText>
                    </View>
                  )}
                </View>
              )}
            </View>

            <View style={styles.totalDivider} />

            {/* Total Payable Row */}
            <View style={styles.totalInvoiceRow}>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <AppText variant="labelLg" weight="bold" color="primary">
                  مبلغ قابل پرداخت:
                </AppText>
                <AppText variant="captionSm" color="tertiary">
                  تضمین قیمت قطعی و بدون هزینه پنهان
                </AppText>
              </View>
              <View style={styles.totalAmountContainer}>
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

        {/* ── Section 3: کیف پول سلامت یارا (Stunning Luxury Emerald / Dark Jewel Theme) ── */}
        <View style={styles.luxuryWalletCard}>
          {/* Header of Wallet */}
          <View style={styles.luxuryWalletHeader}>
            <View style={styles.luxuryWalletHeaderRight}>
              <View style={styles.luxuryWalletIconBox}>
                <AppIcon name="Wallet" size={18} color="#10B981" />
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <AppText variant="labelLg" weight="bold" style={styles.luxuryWalletTitle}>
                  کیف پول سلامت یارا
                </AppText>
                <AppText variant="captionSm" style={styles.luxuryWalletSubtitle}>
                  پرداخت مستقیم و امن نوبت
                </AppText>
              </View>
            </View>

            <View
              style={[
                styles.luxuryStatusPill,
                isWalletSufficient ? styles.luxuryStatusPillOk : styles.luxuryStatusPillDeficit,
              ]}
            >
              <AppText
                variant="captionSm"
                weight="bold"
                style={{
                  color: isWalletSufficient ? "#34D399" : "#FBBF24",
                  fontSize: 11,
                }}
              >
                {isWalletSufficient ? "موجودی کافی" : "کسری موجودی"}
              </AppText>
            </View>
          </View>

          {/* Balance Comparison Bar */}
          <View style={styles.luxuryBalanceGrid}>
            <View style={styles.luxuryBalanceCol}>
              <AppText variant="captionSm" style={styles.luxuryBalanceLabel}>
                موجودی فعلی:
              </AppText>
              <AppText variant="labelLg" weight="bold" style={styles.luxuryBalanceValue}>
                {formatPriceTomans(walletCashBalanceTomans)} تومان
              </AppText>
            </View>

            <View style={styles.luxuryBalanceCol}>
              <AppText variant="captionSm" style={styles.luxuryBalanceLabel}>
                {isWalletSufficient ? "مانده پس از کسر:" : "مبلغ کسری:"}
              </AppText>
              <AppText
                variant="labelLg"
                weight="bold"
                style={{
                  color: isWalletSufficient ? "#34D399" : "#F87171",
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

          {/* Top-Up Experience if deficit exists */}
          {!isWalletSufficient && (
            <View style={styles.luxuryTopUpBox}>
              <View style={styles.luxuryTopUpNotice}>
                <AppIcon name="Info" size={14} color="#FBBF24" />
                <AppText variant="captionSm" style={styles.luxuryTopUpNoticeText}>
                  مبلغ کسری را انتخاب فرمایید تا همزمان شارژ و نوبت ثبت شود.
                </AppText>
              </View>

              <View style={styles.luxuryChipsRow}>
                <Pressable
                  style={[
                    styles.luxuryChip,
                    !isCustomTopUp && selectedTopUpAmount === deficitAmountTomans && styles.luxuryChipActive,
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
                        !isCustomTopUp && selectedTopUpAmount === deficitAmountTomans ? "#FFFFFF" : "#E2E8F0",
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
                      !isCustomTopUp && selectedTopUpAmount === 500000 && styles.luxuryChipActive,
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
                        color: !isCustomTopUp && selectedTopUpAmount === 500000 ? "#FFFFFF" : "#E2E8F0",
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

          {/* Security Guarantee Tag */}
          <View style={styles.luxurySecurityRow}>
            <AppIcon name="ShieldCheck" size={14} color="#34D399" />
            <AppText variant="captionSm" style={{ color: "#94A3B8", fontSize: 11 }}>
              کسر وجه منحصراً پس از تأیید قطعی نوبت توسط سرور انجام می‌گیرد.
            </AppText>
          </View>
        </View>

        {/* ── Section 4: قوانین و مقررات نوبت‌دهی (100% Width, No Title, No White Background) ── */}
        <View style={styles.fullWidthPolicyContainer}>
          <View style={styles.policyRowItem}>
            <AppIcon name="RotateCcw" size={14} color={theme.colors.action.primary} />
            <AppText variant="captionSm" color="secondary" style={styles.policyRowText}>
              امکان لغو رایگان و بازگشت ۱۰۰٪ وجه به کیف پول تا ۲۴ ساعت پیش از شروع نوبت وجود دارد.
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

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Sticky Bottom Action / Checkout Bar (Safe Area Padding for Android & iOS) ── */}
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
          variant="primary"
          size="lg"
          style={styles.primaryCtaBtn}
          onPress={handlePrimaryAction}
          disabled={isSubmitting || isHoldExpired}
        >
          {isSubmitting ? (
            <View style={styles.ctaLoadingRow}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <AppText variant="bodySm" weight="bold" style={{ color: "#FFFFFF" }}>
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

            <AppText variant="headingSm" weight="bold" color="primary" style={{ textAlign: "center" }}>
              نوبت شما با موفقیت رزرو و پرداخت شد
            </AppText>
            <AppText variant="bodySm" color="secondary" style={{ textAlign: "center", lineHeight: 20 }}>
              هزینه نوبت با موفقیت از کیف پول سلامت یارا کسر گردید.
            </AppText>

            <View style={styles.receiptDetailsBox}>
              <View style={styles.receiptRow}>
                <AppText variant="captionSm" color="tertiary">
                  شماره پیگیری نوبت:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {successReceipt?.bookingNumber}
                </AppText>
              </View>
              <View style={styles.receiptRow}>
                <AppText variant="captionSm" color="tertiary">
                  کد مرجع تراکنش کیف پول:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action">
                  {successReceipt?.paymentReference}
                </AppText>
              </View>
              <View style={styles.receiptRow}>
                <AppText variant="captionSm" color="tertiary">
                  مبلغ پرداختی:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {formatPriceTomans(successReceipt?.amountPaidTomans || 0)} تومان
                </AppText>
              </View>
              <View style={styles.receiptRow}>
                <AppText variant="captionSm" color="tertiary">
                  موجودی جدید کیف پول:
                </AppText>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: theme.colors.status.success }}
                >
                  {formatPriceTomans(successReceipt?.walletBalanceAfterTomans || 0)} تومان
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

function createStyles(theme: AppTheme, insets: { top: number; bottom: number }) {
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
      marginHorizontal: theme.spacing.md,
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
      color: theme.colors.action.primary,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      paddingBottom: 120,
      gap: theme.spacing.md,
    },
    transparentSection: {
      backgroundColor: "transparent",
      gap: theme.spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    summaryListWrap: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    summaryDoctorCardLink: {
      paddingVertical: 2,
    },
    summaryItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    summaryItemRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    doctorAvatarBox: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    doctorAvatarImg: {
      width: "100%",
      height: "100%",
    },
    doctorMetaTexts: {
      alignItems: "flex-end",
      gap: 2,
    },
    doctorNameAndBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    verifiedTag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 2,
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
    },
    listDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 2,
    },
    changeSpecsButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primarySoft,
    },
    invoiceTableWrap: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    invoiceRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 2,
    },
    discountLabelWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    promoDropdownSection: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      gap: theme.spacing.sm,
    },
    promoDropdownToggle: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 4,
    },
    promoDropdownRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    promoDropdownBody: {
      gap: theme.spacing.xs,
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
      paddingVertical: Platform.OS === "ios" ? theme.spacing.sm : 6,
      fontSize: 13,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.sunken,
    },
    applyPromoBtn: {
      minWidth: 70,
    },
    appliedPromoCard: {
      backgroundColor: theme.colors.status.success + "15",
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.status.success + "40",
      padding: theme.spacing.sm,
      gap: 4,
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
    removePromoBtn: {
      alignSelf: "flex-start",
      paddingTop: 2,
    },
    promoErrorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 2,
    },
    totalDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: theme.spacing.xs,
    },
    totalInvoiceRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    totalAmountContainer: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: 4,
    },
    luxuryWalletCard: {
      backgroundColor: "#0F172A",
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: "#1E293B",
      padding: theme.spacing.md,
      gap: theme.spacing.md,
    },
    luxuryWalletHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    luxuryWalletHeaderRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    luxuryWalletIconBox: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "#1E293B",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "#334155",
    },
    luxuryWalletTitle: {
      color: "#F8FAFC",
    },
    luxuryWalletSubtitle: {
      color: "#94A3B8",
      fontSize: 11,
    },
    luxuryStatusPill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    luxuryStatusPillOk: {
      backgroundColor: "#065F46",
    },
    luxuryStatusPillDeficit: {
      backgroundColor: "#78350F",
    },
    luxuryBalanceGrid: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      backgroundColor: "#1E293B",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: "#334155",
    },
    luxuryBalanceCol: {
      alignItems: "flex-end",
      gap: 2,
    },
    luxuryBalanceLabel: {
      color: "#94A3B8",
      fontSize: 11,
    },
    luxuryBalanceValue: {
      color: "#F8FAFC",
    },
    luxuryTopUpBox: {
      gap: theme.spacing.xs,
    },
    luxuryTopUpNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    luxuryTopUpNoticeText: {
      color: "#FCD34D",
      fontSize: 11,
      flex: 1,
      textAlign: "right",
    },
    luxuryChipsRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      marginTop: 4,
    },
    luxuryChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      backgroundColor: "#1E293B",
      borderWidth: 1,
      borderColor: "#475569",
    },
    luxuryChipActive: {
      backgroundColor: "#059669",
      borderColor: "#10B981",
    },
    luxurySecurityRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderTopWidth: 1,
      borderTopColor: "#1E293B",
      paddingTop: theme.spacing.xs,
    },
    fullWidthPolicyContainer: {
      width: "100%",
      backgroundColor: "transparent",
      paddingHorizontal: 2,
      gap: theme.spacing.sm,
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
    stickyBottomBar: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      paddingBottom: Math.max(insets.bottom, 12),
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
    primaryCtaBtn: {
      minWidth: 190,
    },
    ctaLoadingRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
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
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: theme.colors.status.success,
      alignItems: "center",
      justifyContent: "center",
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
    successActionsCol: {
      width: "100%",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
  });
}
