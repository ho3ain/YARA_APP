import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  LayoutAnimation,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
// The sticky bottom checkout bar must clear the system navigation inset.
// eslint-disable-next-line no-restricted-imports
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { resolveFontFamily } from "@/src/constants/fonts";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { haptics } from "@/src/lib/haptics";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints";
import { apiClient } from "@/src/lib/api/client";
import { scheduleBookingReminders } from "@/src/features/consultation/services/appointmentNotificationService";
import Toast from "react-native-toast-message";
import { resolveWalletPaymentAttempt } from "@/src/features/consultation/utils/bookingPayment";
import { getServerBookingPresentation } from "@/src/features/consultation/utils/bookingPresentation";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { navigationRef } from "@/src/navigation/navigationRef";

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

const formatPriceTomans = (amountTomans: number | null): string => {
  if (amountTomans === null || !Number.isFinite(amountTomans)) return "—";
  return toPersianDigits(Math.round(amountTomans).toLocaleString("fa-IR"));
};

const minorToTomans = (value: unknown): number | null => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.floor(parsed / 10) : null;
};

const newIdempotencyKey = () =>
  `chk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

export function AppointmentCheckoutScreen({ navigation, route }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  let insets = { top: 0, bottom: 0, left: 0, right: 0 };
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    insets = useSafeAreaInsets();
  } catch {
    // Jest safe fallback
  }
  const queryClient = useQueryClient();

  const params: ConsultationStackParamList[typeof Routes.Consultation.Checkout] =
    route.params ?? { bookingId: "" };
  const {
    bookingId,
    booking: initialBooking,
    slot,
    doctorName: routeDoctorName,
    doctorSpecialty: routeDoctorSpecialty,
    doctorAvatarUrl: routeDoctorAvatarUrl = null,
    recipientName: routeRecipientName,
    recipientRelationship: routeRecipientRelationship,
    locationName: routeLocationName,
    solarDateString,
    timeString,
    providerUserId: routeProviderUserId,
    provider_user_id: legacyProviderUserId,
  } = params;

  // ── Booking Query ──
  const bookingQuery = useQuery({
    queryKey: ["booking-detail", bookingId],
    queryFn: () => bookingApi.getBooking(bookingId),
    enabled: Boolean(bookingId),
    refetchInterval: 15000,
  });

  const activeBooking: BookingDto | null = bookingQuery.data || null;
  const isRescheduledCheckout = activeBooking?.status === "RESCHEDULED";
  const refetchBooking = bookingQuery.refetch;
  const presentationBooking = activeBooking || initialBooking || null;
  const serverPresentation = getServerBookingPresentation(presentationBooking);

  const providerUserId =
    activeBooking?.provider_user_id ||
    initialBooking?.provider_user_id ||
    legacyProviderUserId ||
    routeProviderUserId ||
    "";

  const selectedSlot = activeBooking?.slot || slot || initialBooking?.slot || null;
  const initialSnapshot = (initialBooking?.pricing_snapshot || {}) as Record<string, any>;
  const slotMatchesBooking = Boolean(
    !presentationBooking?.slot_id ||
      !selectedSlot?.slot_id ||
      selectedSlot.slot_id === presentationBooking.slot_id,
  );
  const hasPresentationBooking = Boolean(presentationBooking);
  const hasUnresolvedLinkedSlot = Boolean(
    presentationBooking?.slot_id && !serverPresentation.startsAt,
  );
  const currentSlot =
    slotMatchesBooking && !hasUnresolvedLinkedSlot ? selectedSlot : null;
  const doctorName = serverPresentation.doctorName !== "—"
    ? serverPresentation.doctorName
    : routeDoctorName || (!hasPresentationBooking ? initialSnapshot.doctor_name : null) || "—";
  const doctorSpecialty = serverPresentation.doctorSpecialty !== "—"
    ? serverPresentation.doctorSpecialty
    : routeDoctorSpecialty || (!hasPresentationBooking ? initialSnapshot.doctor_specialty : null) || "—";
  const doctorAvatarUrl = serverPresentation.doctorAvatarUrl ||
    (!hasPresentationBooking ? initialSnapshot.doctor_avatar_url : null) ||
    routeDoctorAvatarUrl;
  const recipientName = serverPresentation.patientName !== "—"
    ? serverPresentation.patientName
    : presentationBooking?.subject_display_name || routeRecipientName ||
      (!hasPresentationBooking ? initialSnapshot.patient_name : null) || "—";
  const recipientRelationship = serverPresentation.patientRelationship ||
    routeRecipientRelationship ||
    (!hasPresentationBooking ? initialSnapshot.patient_relationship : null);
  const locationName = hasPresentationBooking
    ? serverPresentation.locationAddress
    : currentSlot?.location_address || routeLocationName || "—";
  const presentationStartsAt = hasUnresolvedLinkedSlot
    ? ""
    : currentSlot?.starts_at || serverPresentation.startsAt;
  const presentationTimeTarget = hasUnresolvedLinkedSlot
    ? ""
    : currentSlot?.display_starts_at ||
      currentSlot?.starts_at ||
      serverPresentation.startsAt;
  const displayDate = presentationStartsAt
    ? formatJalaliDayFa(presentationStartsAt) || "—"
    : !hasPresentationBooking
      ? solarDateString || "—"
      : "—";
  const displayTime = useMemo(() => {
    const extractTimeHHMM = (raw: any): string => {
      if (!raw) return "";
      let str = "";
      if (typeof raw === "object") {
        str = String(raw.display_starts_at || raw.starts_at || raw.start || "").trim();
      } else {
        str = String(raw).trim();
      }
      if (!str) return "";

      const latinStr = str
        .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
        .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

      if (latinStr.includes("T")) {
        const afterT = latinStr.split("T")[1];
        const match = afterT.match(/(\d{1,2}):(\d{2})/);
        if (match) {
          const h = match[1].padStart(2, "0");
          const m = match[2];
          return `${h}:${m}`;
        }
      }

      if (latinStr.includes(" ")) {
        const parts = latinStr.split(/\s+/);
        for (const part of parts) {
          const match = part.match(/^(\d{1,2}):(\d{2})/);
          if (match) {
            const h = match[1].padStart(2, "0");
            const m = match[2];
            return `${h}:${m}`;
          }
        }
      }

      const directMatch = latinStr.match(/(\d{1,2}):(\d{2})/);
      if (directMatch) {
        const h = directMatch[1].padStart(2, "0");
        const m = directMatch[2];
        return `${h}:${m}`;
      }

      return "";
    };

    const target =
      presentationTimeTarget || (!hasPresentationBooking ? timeString : "");

    const extracted = extractTimeHHMM(target);
    return extracted ? `ساعت ${toPersianDigits(extracted)}` : "—";
  }, [timeString, presentationTimeTarget, hasPresentationBooking]);

  // ── Live Wallet Balance Query ──
  const walletQuery = useQuery({
    queryKey: ["consultation-wallet-entitlements"],
    queryFn: async () => {
      const { data } = await apiClient.get<any>("/consultation-commerce/wallet");
      return data;
    },
    refetchInterval: 10000,
  });

  const walletCashBalanceTomans = useMemo(() => {
    const raw = walletQuery.data?.cash_minor;
    return raw === undefined || raw === null ? null : Math.floor(Number(raw) / 10);
  }, [walletQuery.data]);
  const walletBalanceKnown = walletCashBalanceTomans !== null;

  // ── Hold Expiry Countdown Timer ──
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number>(0);
  const [isHoldExpired, setIsHoldExpired] = useState<boolean>(false);
  const holdExpiryRefreshRef = useRef<string | null>(null);

  useEffect(() => {
    const expiresAt = activeBooking?.hold_expires_at;
    if (!expiresAt || activeBooking?.status !== "HELD") {
      holdExpiryRefreshRef.current = null;
      const reset = setTimeout(() => {
        setIsHoldExpired(false);
        setHoldSecondsLeft(0);
      }, 0);
      return () => clearTimeout(reset);
    }
    const updateCountdown = () => {
      const msLeft = new Date(expiresAt).getTime() - Date.now();
      const sec = Math.max(0, Math.floor(msLeft / 1000));
      setHoldSecondsLeft(sec);
      setIsHoldExpired(sec === 0);
      if (sec === 0) {
        const refreshKey = `${activeBooking.booking_id}:${expiresAt}`;
        if (holdExpiryRefreshRef.current !== refreshKey) {
          holdExpiryRefreshRef.current = refreshKey;
          // A local zero never cancels or invalidates a captured payment. Reload
          // the server booking; payment retry can still reconcile a captured
          // intent even when this hold has elapsed.
          void refetchBooking();
        }
      }
    };
    const initial = setTimeout(updateCountdown, 0);
    const interval = setInterval(updateCountdown, 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [
    activeBooking?.booking_id,
    activeBooking?.hold_expires_at,
    activeBooking?.status,
    refetchBooking,
  ]);

  const formattedHoldTimer = useMemo(() => {
    const mins = Math.floor(holdSecondsLeft / 60);
    const secs = holdSecondsLeft % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return toPersianDigits(`${pad(mins)}:${pad(secs)}`);
  }, [holdSecondsLeft]);

  // ── Pricing Breakdown Extraction ──
  const pricingSnapshot = useMemo(
    () => (activeBooking?.pricing_snapshot || {}) as Record<string, any>,
    [activeBooking?.pricing_snapshot],
  );

  const basePriceTomans = useMemo(
    () => minorToTomans(
      pricingSnapshot.base_amount_minor ??
        pricingSnapshot.base_price_minor ??
        currentSlot?.base_price_minor ??
        currentSlot?.original_price_minor,
    ),
    [pricingSnapshot, currentSlot],
  );

  const scheduleDiscountTomans = useMemo(
    () => minorToTomans(
      pricingSnapshot.schedule_discount_minor ?? currentSlot?.discount_amount_minor,
    ),
    [pricingSnapshot, currentSlot],
  );

  const proDiscountTomans = useMemo(
    () => minorToTomans(pricingSnapshot.pro_discount_minor),
    [pricingSnapshot],
  );

  const promoDiscountTomans = useMemo(
    () => minorToTomans(pricingSnapshot.promotion_discount_minor),
    [pricingSnapshot],
  );

  const appliedPromoCode = pricingSnapshot.promotion_code || null;

  const finalPayableAmountTomans = useMemo(() => {
    // This is the amount the backend will debit. Never reconstruct it from a
    // slot or from individual discount fields: those are estimates and may use
    // a different rule version or provider timezone than the persisted snapshot.
    return minorToTomans(
      pricingSnapshot.final_amount_minor ??
        pricingSnapshot.final_price_minor ??
        pricingSnapshot.final_payable_amount_minor,
    );
  }, [pricingSnapshot]);

  const isWalletSufficient =
    walletCashBalanceTomans !== null &&
    finalPayableAmountTomans !== null &&
    walletCashBalanceTomans >= finalPayableAmountTomans;
  const deficitAmountTomans =
    walletCashBalanceTomans === null || finalPayableAmountTomans === null
      ? null
      : Math.max(0, finalPayableAmountTomans - walletCashBalanceTomans);

  // ── Promo Code Expandable State (Accordion Dropdown) ──
  const [isPromoExpanded, setIsPromoExpanded] = useState<boolean>(Boolean(appliedPromoCode));
  const [isPaymentMethodExpanded, setIsPaymentMethodExpanded] = useState<boolean>(true);
  const [promoChevronAnim] = useState(
    () => new Animated.Value(appliedPromoCode ? 1 : 0),
  );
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

  // ── Cancel Reservation Confirmation Modal State ──
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState<boolean>(false);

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

  // Complete a booking only from the authoritative server DTO returned by the
  // payment resolver. The confirmation screen reloads booking and payment evidence.
  const completeConfirmedBooking = useCallback(
    (confirmedBooking: BookingDto) => {
      const upsertBooking = (old: any) => {
        if (!Array.isArray(old)) return [confirmedBooking];
        const exists = old.some(
          (item: any) => item.booking_id === confirmedBooking.booking_id,
        );
        return exists
          ? old.map((item: any) =>
              item.booking_id === confirmedBooking.booking_id
                ? confirmedBooking
                : item,
            )
          : [confirmedBooking, ...old];
      };
      queryClient.setQueryData(["booking-mine"], upsertBooking);
      queryClient.setQueryData(["booking", "mine"], upsertBooking);
      queryClient.setQueryData(["booking-detail", bookingId], confirmedBooking);
      void queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-slots"] });
      void queryClient.invalidateQueries({
        queryKey: ["consultation-wallet-entitlements"],
      });

      const presentation = getServerBookingPresentation(confirmedBooking);
      const startsAtIso = presentation.startsAt || currentSlot?.starts_at || "";
      if (
        startsAtIso &&
        doctorName !== "—" &&
        displayDate !== "—" &&
        displayTime !== "—"
      ) {
        void scheduleBookingReminders({
          bookingId: confirmedBooking.booking_id,
          bookingNumber: confirmedBooking.booking_number,
          doctorName,
          serviceTitle: presentation.serviceTitle,
          persianDate: displayDate,
          time: displayTime,
          startsAtIso,
          isOnline: presentation.isOnline,
        });
      }

      navigation.replace(Routes.Consultation.AppointmentConfirmation, {
        bookingId: confirmedBooking.booking_id,
      });
    },
    [
      queryClient,
      bookingId,
      doctorName,
      displayDate,
      displayTime,
      currentSlot,
      navigation,
    ],
  );

  // Failure Navigation Handler. Payment errors never cancel a booking locally:
  // the failure screen reloads authoritative booking and payment state.
  const handlePaymentFailure = useCallback(
    (reason: string) => {
      haptics.error();
      void queryClient.invalidateQueries({ queryKey: ["booking-detail", bookingId] });
      void queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      void queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-availability"] });

      navigation.navigate(Routes.Consultation.AppointmentPaymentFailed, {
        bookingId,
        reason,
      });
    },
    [navigation, bookingId, queryClient],
  );

  // Wallet Settlement Mutation. The idempotency key survives retries within
  // this checkout so a lost response can be reconciled, not duplicated.
  const paymentAttempt = useMemo(
    () => ({ bookingId, idempotencyKey: newIdempotencyKey() }),
    [bookingId],
  );
  const paymentIdempotencyKey = paymentAttempt.idempotencyKey;

  const payWithWalletMutation = useMutation({
    mutationFn: () =>
      resolveWalletPaymentAttempt({
        idempotencyKey: paymentIdempotencyKey,
        pay: (key) => bookingApi.payWithWallet(bookingId, key),
        getBooking: () => bookingApi.getBooking(bookingId),
        getPayment: () => bookingApi.getPayment(bookingId),
      }),
    onSuccess: (resolution) => {
      if (resolution.booking) {
        queryClient.setQueryData(
          ["booking-detail", bookingId],
          resolution.booking,
        );
      }
      if (resolution.kind === "confirmed") {
        haptics.success();
        completeConfirmedBooking(resolution.booking);
        return;
      }

      void queryClient.invalidateQueries({ queryKey: ["booking-detail", bookingId] });
      void queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      void queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-availability"] });

      if (resolution.kind === "failed") {
        if (resolution.reason.includes("INSUFFICIENT_WALLET_BALANCE")) {
          Toast.show({
            type: "info",
            text1: "موجودی کیف پول کافی نیست",
            text2: "برای افزایش موجودی، صفحه کیف پول را باز کنید. رزرو موقت به‌صورت خودکار منقضی می‌شود.",
          });
          navigation.navigate(Routes.Consultation.Wallet);
          return;
        }
        handlePaymentFailure(resolution.reason);
        return;
      }

      haptics.error();
      Toast.show({
        type: "error",
        text1: "نیاز به بازبینی وضعیت پرداخت",
        text2: "وضعیت پرداخت یا تأیید نوبت هنوز توسط سرور قطعی نشده است. برای جلوگیری از پرداخت مجدد، دوباره تلاش کنید.",
      });
    },
    onError: (error: unknown) => {
      handlePaymentFailure(
        error instanceof Error ? error.message : "PAYMENT_RESULT_UNVERIFIED",
      );
    },
  });

  const handlePrimaryAction = () => {
    if (!activeBooking) {
      Toast.show({ type: "info", text1: "وضعیت نوبت هنوز از سرور دریافت نشده است" });
      void refetchBooking();
      return;
    }
    if (isRescheduledCheckout) {
      Toast.show({
        type: "info",
        text1: "نوبت جابه‌جا شده است",
        text2: "برای پیگیری وضعیت جدید، صفحه جزئیات نوبت را باز کنید.",
      });
      navigation.replace(Routes.Consultation.AppointmentDetail, {
        bookingId: activeBooking.booking_id,
      });
      return;
    }
    if (["CANCELLED", "EXPIRED", "COMPLETED", "REJECTED", "NO_SHOW"].includes(activeBooking.status)) {
      Toast.show({ type: "info", text1: `وضعیت فعلی سرور: ${activeBooking.status}` });
      void refetchBooking();
      return;
    }
    if (finalPayableAmountTomans === null && activeBooking.status !== "CONFIRMED") {
      Toast.show({ type: "error", text1: "مبلغ قطعی از سرور در دسترس نیست" });
      return;
    }
    if (
      walletCashBalanceTomans !== null &&
      finalPayableAmountTomans !== null &&
      !isWalletSufficient &&
      activeBooking.status === "HELD"
    ) {
      navigation.navigate(Routes.Consultation.Wallet);
      return;
    }
    // Even an elapsed local timer may belong to a captured payment. Let the
    // server replay/reconcile it instead of blocking recovery or cancelling.
    payWithWalletMutation.mutate();
  };

  // Cancel Reservation Mutation
  const cancelBookingMutation = useMutation({
    mutationFn: async () => {
      if (!bookingId) throw new Error("BOOKING_ID_REQUIRED");
      return bookingApi.cancel(bookingId, "انصراف توسط بیمار در صفحه پرداخت");
    },
    onSuccess: (updatedBooking) => {
      queryClient.setQueryData(["booking-detail", bookingId], updatedBooking);
      haptics.selection();
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      Toast.show({
        type: "info",
        text1: "وضعیت رزرو به‌روزرسانی شد",
        text2:
          updatedBooking.status === "CANCELLED"
            ? "رزرو طبق پاسخ سرور لغو شد و ظرفیت طبق وضعیت سرور آزاد گردید."
            : `وضعیت تأییدشده سرور: ${updatedBooking.status}`,
      });
      if (updatedBooking.status === "CANCELLED") navigation.goBack();
    },
    onError: async (error: unknown) => {
      haptics.error();
      // Reload before showing an error; never hide a server-confirmed booking
      // behind a local cancellation or a sandbox fallback.
      const latest = await bookingApi
        .getBooking(bookingId)
        .catch(() => null);
      if (latest) {
        queryClient.setQueryData(["booking-detail", bookingId], latest);
      }
      const msg = error instanceof Error ? error.message : "خطا در لغو رزرو نوبت";
      Alert.alert("وضعیت رزرو", latest ? `وضعیت سرور: ${latest.status}. ${msg}` : msg);
    },
  });

  const handleConfirmCancelBooking = useCallback(() => {
    haptics.selection();
    setIsCancelConfirmOpen(true);
  }, []);

  const isSubmitting =
    payWithWalletMutation.isPending || cancelBookingMutation.isPending;

  const handleOpenMap = () => {
    haptics.selection();
    if (!locationName || locationName === "—") {
      Toast.show({ type: "info", text1: "آدرس از سرور در دسترس نیست" });
      return;
    }
    const query = encodeURIComponent(locationName);
    const webUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    Linking.openURL(webUrl).catch(() => {
      Toast.show({ type: "error", text1: "امکان باز کردن مسیریاب وجود ندارد" });
    });
  };

  const checkoutTerminal = Boolean(
    activeBooking &&
    ["CANCELLED", "EXPIRED", "COMPLETED", "REJECTED", "NO_SHOW"].includes(activeBooking.status),
  );
  const checkoutAmountUnknown =
    finalPayableAmountTomans === null &&
    activeBooking?.status !== "CONFIRMED" &&
    !isRescheduledCheckout;
  const canCancelCheckout = Boolean(
    activeBooking && !checkoutTerminal,
  );

  return (
    <Screen contentPadding={0} style={styles.screen}>
      <SettingsHeader title="نهایی‌سازی نوبت" onBack={() => navigation.goBack()} />

      {bookingQuery.isLoading ? (
        <View style={styles.holdTimerBar}>
          <AppText variant="captionSm" color="secondary">در حال بازبینی نوبت از سرور…</AppText>
        </View>
      ) : null}
      {bookingQuery.isError ? (
        <View style={styles.holdTimerBar}>
          <AppText variant="captionSm" color="secondary" style={{ flex: 1 }}>
            وضعیت نوبت در دسترس نیست؛ پرداخت بدون بازبینی سرور انجام نمی‌شود.
          </AppText>
          <Button title="تلاش مجدد" variant="outline" size="sm" onPress={() => void refetchBooking()} />
        </View>
      ) : null}

      {/* Hold Timer Alert Banner: only a server-HELD booking has an active timer. */}
      {activeBooking?.status === "HELD" && activeBooking.hold_expires_at ? (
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
            color={isHoldExpired ? theme.colors.status.error : theme.colors.action.primary}
          />
          <AppText
            variant="captionSm"
            weight="bold"
            style={[styles.holdTimerText, isHoldExpired && { color: theme.colors.status.error }]}
          >
            {isHoldExpired
              ? "مهلت محلی پایان یافته است؛ برای بازبینی پرداخت و وضعیت سرور تلاش کنید."
              : `زمان نگهداری موقت این نوبت: ${formattedHoldTimer} دقیقه`}
          </AppText>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section 1: Order Summary (خلاصه نوبت با ردیف‌های کم‌ارتفاع و بدون آیکن) ── */}
        <View style={styles.summaryTransparentContainer}>
          <View style={styles.summaryListWrap}>
            {/* Field 1: Doctor Name */}
            <Pressable
              onPress={() => {
                haptics.selection();
                if (!providerUserId) return;
                navigationRef.navigate(Routes.Root.Professionals, {
                  screen: Routes.Professionals.Profile,
                  params: { profileId: providerUserId },
                });
              }}
              style={styles.summaryListItem}
            >
              <AppText variant="captionMd" color="secondary">
                پزشک معالج
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {doctorName}
              </AppText>
            </Pressable>

            <View style={styles.summaryItemDivider} />

            {/* Field 2: Doctor Specialty */}
            <View style={styles.summaryListItem}>
              <AppText variant="captionMd" color="secondary">
                تخصص
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {doctorSpecialty}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 3: Recipient / Patient */}
            <View style={styles.summaryListItem}>
              <AppText variant="captionMd" color="secondary">
                نام مراجعه‌کننده
              </AppText>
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
              <AppText variant="captionMd" color="secondary">
                تاریخ نوبت
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {displayDate}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 5: Time */}
            <View style={styles.summaryListItem}>
              <AppText variant="captionMd" color="secondary">
                ساعت نوبت
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {displayTime}
              </AppText>
            </View>

            <View style={styles.summaryItemDivider} />

            {/* Field 6: Clinic Address */}
            <View style={styles.addressContainer}>
              <AppText variant="captionMd" color="secondary" weight="bold">
                نشانی مطب
              </AppText>
              <AppText variant="bodySm" color="primary" style={styles.addressBodyText}>
                {locationName}
              </AppText>
            </View>

            {/* ── Geographic Map Location Image ── */}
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
                    مسیریابی بر اساس نشانی ثبت‌شده در سرور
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

            {/* ── Change Appointment Button ── */}
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Consultation.Booking, {
                  provider_user_id: providerUserId,
                  doctor_name: doctorName,
                  doctor_specialty: doctorSpecialty,
                  doctor_avatar_url: doctorAvatarUrl,
                  slot: currentSlot,
                  slotId: currentSlot?.slot_id,
                  initialSlotId: currentSlot?.slot_id,
                  selectedDateStr: currentSlot?.starts_at?.slice(0, 10),
                  initialDateStr: currentSlot?.starts_at?.slice(0, 10),
                  initialBooking: activeBooking,
                  bookingId: bookingId,
                  service_type_key: activeBooking?.service_type_key,
                });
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

        {/* ── Section 2: UNIFIED PAYMENT & INVOICE SECTION ── */}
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
                تعرفه خدمت نوبت
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {formatPriceTomans(basePriceTomans)} تومان
              </AppText>
            </View>

            {/* Shift Discount */}
            {scheduleDiscountTomans !== null && scheduleDiscountTomans > 0 && (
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
            {proDiscountTomans !== null && proDiscountTomans > 0 && (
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
            {promoDiscountTomans !== null && promoDiscountTomans > 0 && (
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

            {/* 2. Total Payable Row */}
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

          {/* 3. Promo / Voucher Code Section */}
          <View style={styles.simpleDropdownContainer}>
            {appliedPromoCode ? (
              /* When promo is applied: Label on right, Code + X button on left */
              <View style={styles.simpleDropdownHeaderRow}>
                <AppText variant="labelMd" weight="bold" color="primary">
                  کد تخفیف
                </AppText>
                <View style={styles.appliedPromoHeaderGroup}>
                  <View style={styles.appliedPromoBadge}>
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{ color: theme.colors.status.success }}
                    >
                      {appliedPromoCode} ({formatPriceTomans(promoDiscountTomans)} ت کسر شد)
                    </AppText>
                  </View>
                  <Pressable
                    onPress={() => removePromoMutation.mutate()}
                    disabled={removePromoMutation.isPending}
                    style={styles.appliedPromoRemoveBtn}
                    accessibilityRole="button"
                    accessibilityLabel="حذف کد تخفیف"
                    hitSlop={8}
                  >
                    <AppIcon name="X" size={16} color={theme.colors.status.error} />
                  </Pressable>
                </View>
              </View>
            ) : (
              /* When no promo: Collapsible dropdown with transparent input & soft button */
              <>
                <Pressable
                  onPress={togglePromoDropdown}
                  style={styles.simpleDropdownHeaderRow}
                  accessibilityRole="button"
                  accessibilityLabel="کد تخفیف"
                >
                  <AppText variant="labelMd" weight="bold" color="primary">
                    کد تخفیف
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
                    <View style={styles.promoInputRow}>
                      <TextInput
                        style={styles.promoTextInputUnderline}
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
                      <Pressable
                        onPress={() => {
                          if (!promoInput.trim()) return;
                          applyPromoMutation.mutate(promoInput.trim());
                        }}
                        disabled={!promoInput.trim() || applyPromoMutation.isPending}
                        style={({ pressed }) => [
                          styles.applyPromoBtnSoft,
                          (!promoInput.trim() || applyPromoMutation.isPending) && { opacity: 0.5 },
                          pressed && { opacity: 0.8 },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="اعمال کد تخفیف"
                      >
                        {applyPromoMutation.isPending ? (
                          <ActivityIndicator size="small" color={theme.colors.action.primaryDark || theme.colors.action.primary} />
                        ) : (
                          <AppText variant="captionSm" weight="bold" style={styles.applyPromoBtnSoftText}>
                            اعمال کد
                          </AppText>
                        )}
                      </Pressable>
                    </View>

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
              </>
            )}
          </View>

          <View style={styles.sectionDivider} />

          {/* 4. Payment Method Section */}
          <View style={styles.simpleDropdownContainer}>
            <Pressable
              style={styles.simpleDropdownHeaderRow}
              onPress={() => {
                haptics.selection();
                setIsPaymentMethodExpanded((prev) => !prev);
              }}
            >
              <AppText variant="labelMd" weight="bold" color="primary">
                روش پرداخت
              </AppText>
              <AppIcon
                name={isPaymentMethodExpanded ? "ChevronUp" : "ChevronDown"}
                size={18}
                color={theme.colors.text.secondary}
              />
            </Pressable>

            {isPaymentMethodExpanded && (
              <View style={styles.dropdownContentWrap}>
                <View style={[styles.methodOptionBox, styles.methodOptionBoxSelected]}>
                  <View style={styles.methodOptionHeaderRow}>
                    <View style={styles.methodRadioRow}>
                      <View style={[styles.methodRadioCircle, styles.methodRadioCircleActive]}>
                        <View style={styles.methodRadioInner} />
                      </View>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        کیف پول یارا
                      </AppText>
                    </View>

                    <Pressable
                      onPress={() => {
                        haptics.selection();
                        navigation.navigate(Routes.Consultation.Wallet);
                      }}
                      style={({ pressed }) => [
                        styles.walletBalanceBadgePressable,
                        pressed && { opacity: 0.7 },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="مدیریت موجودی کیف پول"
                    >
                      <AppText
                        variant="captionSm"
                        weight="bold"
                        style={{
                          color: walletBalanceKnown && isWalletSufficient
                            ? theme.colors.status.success
                            : theme.colors.status.error,
                          textAlign: "left",
                        }}
                      >
                        {walletBalanceKnown
                          ? `موجودی: ${formatPriceTomans(walletCashBalanceTomans!)} تومان${!isWalletSufficient ? ` (کسری: ${formatPriceTomans(deficitAmountTomans)} ت)` : ""}`
                          : "موجودی در دسترس نیست"}
                      </AppText>
                    </Pressable>
                  </View>

                  {walletBalanceKnown && !isWalletSufficient ? (
                    <View style={styles.walletDeficitExpandBox}>
                      <View style={styles.deficitHeaderNotice}>
                        <AppIcon name="AlertCircle" size={14} color={theme.colors.status.warning} />
                        <AppText variant="captionSm" color="secondary" style={{ flex: 1, textAlign: "right" }}>
                          برای افزایش موجودی، صفحه کیف پول را باز کنید. پرداخت نوبت فقط پس از تأیید سرور انجام می‌شود.
                        </AppText>
                      </View>
                      <Button
                        title="مدیریت موجودی کیف پول"
                        variant="outline"
                        size="sm"
                        onPress={() => navigation.navigate(Routes.Consultation.Wallet)}
                      />
                    </View>
                  ) : null}

                  {!walletBalanceKnown ? (
                    <AppText variant="captionSm" color="secondary" style={{ marginTop: 8, textAlign: "right" }}>
                      موجودی محلی ساخته نمی‌شود؛ سرور موجودی و نتیجه پرداخت را کنترل می‌کند.
                    </AppText>
                  ) : null}
                </View>
              </View>
            )}
          </View>
        </Card>

        {/* ── Section 3: CANCELLATION & REFUND POLICY ── */}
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
                امکان لغو و استرداد فقط طبق وضعیت نوبت و تراکنش در سرور تعیین می‌شود
              </AppText>
            </View>

            <View style={styles.bodyPolicyItem}>
              <View style={styles.bodyPolicyDot} />
              <AppText variant="captionSm" color="secondary" style={styles.bodyPolicyItemText}>
                در صورت وجود پرداخت قطعی، لغو بدون تکمیل فرایند استرداد طبق پاسخ سرور انجام نمی‌شود
              </AppText>
            </View>

            <View style={styles.bodyPolicyItem}>
              <View style={styles.bodyPolicyDot} />
              <AppText variant="captionSm" color="secondary" style={styles.bodyPolicyItemText}>
                رسید پس از بازبینی سرور نمایش داده می‌شود؛ ثبت یادآور تقویم با تأیید کاربر انجام می‌شود
              </AppText>
            </View>
          </View>
        </View>

        {/* ── Section 4: Cancel Reservation Red Text Button ── */}
        {canCancelCheckout ? (
        <View style={styles.cancelReservationWrap}>
          <Pressable
            style={({ pressed }) => [
              styles.cancelReservationBtn,
              pressed && { opacity: 0.6 },
            ]}
            onPress={handleConfirmCancelBooking}
            accessibilityRole="button"
            accessibilityLabel="لغو نوبت"
          >
            <AppText
              variant="bodySm"
              weight="bold"
              style={styles.cancelReservationBtnText}
            >
              لغو رزرو نوبت
            </AppText>
          </Pressable>
        </View>
        ) : null}

        <View style={{ height: 16 }} />
      </ScrollView>

      {/* ── Sticky Bottom Checkout Bar ── */}
      <View
        style={[styles.bottomBarContainer, { paddingBottom: insets.bottom }]}
        testID="checkout-bottom-bar"
      >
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
            title={
              isSubmitting
                ? "در حال پردازش..."
                : isRescheduledCheckout
                  ? "مشاهده وضعیت نوبت"
                  : isHoldExpired
                    ? "بازبینی وضعیت رزرو و پرداخت"
                    : "پرداخت با کیف پول"
            }
            loading={isSubmitting}
            variant="primary"
            size="lg"
            style={styles.primaryCtaBtnStretched}
            textStyle={styles.primaryCtaText}
            onPress={handlePrimaryAction}
            disabled={isSubmitting || checkoutAmountUnknown}
          />
        </View>
      </View>

      {/* ── Cancel Reservation Confirmation Modal (RTL, No Description Body) ── */}
      <Modal
        visible={isCancelConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCancelConfirmOpen(false)}
      >
        <Pressable
          style={styles.cancelConfirmBackdrop}
          onPress={() => setIsCancelConfirmOpen(false)}
        >
          <View
            style={styles.cancelConfirmCard}
            onStartShouldSetResponder={() => true}
          >
            <AppText
              variant="headingSm"
              weight="bold"
              style={styles.cancelConfirmTitle}
            >
              آیا از لغو نوبت مطمئن هستید؟
            </AppText>

            <View style={styles.cancelConfirmActionsRow}>
              <Pressable
                style={styles.cancelConfirmActionBtnRed}
                onPress={() => {
                  haptics.buttonPress();
                  setIsCancelConfirmOpen(false);
                  cancelBookingMutation.mutate();
                }}
                accessibilityRole="button"
                accessibilityLabel="لغو نوبت"
              >
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={styles.cancelConfirmActionTextRed}
                >
                  لغو نوبت
                </AppText>
              </Pressable>

              <Pressable
                style={styles.cancelConfirmActionBtnNeutral}
                onPress={() => {
                  haptics.selection();
                  setIsCancelConfirmOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="بازگشت"
              >
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={styles.cancelConfirmActionTextNeutral}
                >
                  بازگشت
                </AppText>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  const fontRegular = resolveFontFamily("persian", "400") || "Vazirmatn";
  const fontBold = resolveFontFamily("persian", "700") || "Vazirmatn-Bold";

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
      fontFamily: fontBold,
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
      padding: 14,
      gap: 8,
    },
    summaryListItem: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 4,
      gap: 10,
    },
    summaryItemLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    summaryItemDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 1,
    },
    relationshipBadge: {
      backgroundColor: theme.colors.action.primary + "12",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    relationshipBadgeText: {
      color: theme.colors.action.primary,
      fontFamily: fontBold,
      fontSize: 10,
    },

    // ── Address Container ──
    addressContainer: {
      gap: 4,
      paddingVertical: 2,
    },
    addressBodyText: {
      textAlign: "right",
      lineHeight: 20,
      fontFamily: fontRegular,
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
      fontFamily: fontBold,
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
      fontFamily: fontBold,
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
      fontFamily: fontBold,
      fontSize: 11,
    },

    // ── Centered Prominent Change Appointment Button ──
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
      fontFamily: fontBold,
      fontSize: 19,
    },

    // ── Simple Dropdown Headers ──
    simpleDropdownContainer: {
      gap: 8,
    },
    simpleDropdownHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    dropdownContentWrap: {
      gap: 10,
      paddingTop: 4,
    },

    // Promo Code
    appliedPromoHeaderGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    appliedPromoBadge: {
      backgroundColor: theme.colors.status.success + "15",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    appliedPromoRemoveBtn: {
      padding: 4,
      borderRadius: 6,
    },
    promoInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    promoTextInputUnderline: {
      flex: 1,
      height: 40,
      backgroundColor: "transparent",
      borderBottomWidth: 1.5,
      borderBottomColor: theme.colors.border.strong,
      paddingHorizontal: 4,
      paddingVertical: 6,
      fontFamily: fontRegular,
      color: theme.colors.text.primary,
      fontSize: 13,
    },
    applyPromoBtnSoft: {
      backgroundColor: theme.isDark ? "rgba(143, 211, 181, 0.15)" : "#EEF7F2",
      borderWidth: 1,
      borderColor: theme.isDark ? "#174A46" : "#D1E7DD",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 8,
      minHeight: 38,
      alignItems: "center",
      justifyContent: "center",
    },
    applyPromoBtnSoftText: {
      color: theme.isDark ? "#8FD3B5" : "#1B5E20",
      fontFamily: fontBold,
      fontSize: 12,
    },
    promoErrorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },

    // Payment Method Options in Dropdown (۲ روش)
    methodOptionBox: {
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
      overflow: "hidden",
    },
    methodOptionBoxSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primary + "0A",
    },
    methodOptionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    walletBalanceBadgePressable: {
      paddingVertical: 4,
      paddingHorizontal: 6,
      borderRadius: 8,
    },
    methodRadioRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    methodRadioCircle: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    methodRadioCircleActive: {
      borderColor: theme.colors.action.primary,
    },
    methodRadioInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.action.primary,
    },
    directGatewayRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 14,
      paddingVertical: 14,
      width: "100%",
    },
    gatewayTitleText: {
      textAlign: "right",
      fontSize: 13,
      fontFamily: fontBold,
    },

    // Wallet Deficit Expansion Box & Stepper
    walletDeficitExpandBox: {
      paddingHorizontal: 14,
      paddingBottom: 14,
      paddingTop: 8,
      gap: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    deficitHeaderNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.status.warning + "15",
      padding: 8,
      borderRadius: 8,
    },
    stepperContainerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      marginTop: 4,
    },
    stepperButtonPlus: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    stepperButtonMinus: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.isDark ? "#374151" : "#E2E8F0",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    stepperButtonPlaceholder: {
      width: 44,
      height: 44,
    },
    stepperInputCard: {
      flex: 1,
      minWidth: 140,
      maxWidth: 220,
      height: 48,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.isDark ? "#1F2937" : "#FFFFFF",
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 10,
    },
    stepperInputCardError: {
      borderColor: theme.colors.status.error,
      backgroundColor: theme.colors.status.error + "08",
    },
    stepperTextInput: {
      flex: 1,
      fontFamily: fontBold,
      color: theme.colors.text.primary,
      fontSize: 16,
      textAlign: "center",
      paddingVertical: 0,
    },
    stepperUnitText: {
      marginLeft: 4,
      fontSize: 12,
      fontFamily: fontRegular,
    },
    stepperWordsText: {
      textAlign: "center",
      color: theme.colors.text.secondary,
      fontSize: 12,
      fontFamily: fontRegular,
      marginTop: 2,
    },
    stepperErrorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 2,
    },
    stepperErrorText: {
      color: theme.colors.status.error,
      fontSize: 11,
      fontFamily: fontBold,
    },
    walletRemainingNoticeBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.status.success + "12",
      padding: 8,
      borderRadius: 8,
    },

    // ── Section 3: Body Cancellation & Refund Policy Card ──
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
      fontFamily: fontRegular,
    },

    // ── Cancel Reservation Text Button ──
    cancelReservationWrap: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 8,
    },
    cancelReservationBtn: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 10,
      paddingHorizontal: 20,
    },
    cancelReservationBtnText: {
      color: theme.colors.status.error,
      fontSize: 14,
      fontFamily: fontBold,
    },

    // ── Sticky Bottom Checkout Bar ──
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
      paddingTop: 12,
      paddingBottom: 14,
      gap: 14,
    },
    bottomBarPriceCol: {
      alignItems: "flex-end",
      gap: 1,
    },
    priceRowHighlight: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: 4,
    },
    highlightCtaPrice: {
      color: theme.isDark ? "#38BDF8" : "#0284C7",
      fontFamily: fontBold,
      fontSize: 18,
    },
    walletRemainingCtaText: {
      color: theme.colors.status.success,
      fontFamily: fontBold,
      fontSize: 10,
    },
    primaryCtaBtnStretched: {
      flex: 2.1,
      height: 48,
      borderRadius: 14,
      backgroundColor: "#16A34A",
      borderColor: "#16A34A",
    },
    primaryCtaText: {
      color: "#FFFFFF",
      fontFamily: fontBold,
      fontSize: 14,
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
      fontFamily: fontRegular,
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
      fontFamily: fontRegular,
      color: theme.colors.text.primary,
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
      fontFamily: fontRegular,
      color: theme.colors.text.primary,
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

    // ── Cancel Reservation Confirmation Modal ──
    cancelConfirmBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.65)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    cancelConfirmCard: {
      width: "100%",
      maxWidth: 340,
      backgroundColor: theme.colors.background.surface,
      borderRadius: 22,
      padding: 22,
      alignItems: "center",
      gap: 20,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.25,
      shadowRadius: 20,
      elevation: 12,
    },
    cancelConfirmTitle: {
      color: theme.colors.text.primary,
      textAlign: "center",
      fontFamily: fontBold,
      fontSize: 16,
      lineHeight: 24,
    },
    cancelConfirmActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      gap: 12,
    },
    cancelConfirmActionBtnRed: {
      flex: 1,
      height: 46,
      borderRadius: 14,
      backgroundColor: theme.colors.status.error,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelConfirmActionTextRed: {
      color: "#FFFFFF",
      fontFamily: fontBold,
      fontSize: 14,
    },
    cancelConfirmActionBtnNeutral: {
      flex: 1,
      height: 46,
      borderRadius: 14,
      backgroundColor: theme.isDark ? "#334155" : "#F1F5F9",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelConfirmActionTextNeutral: {
      color: theme.colors.text.primary,
      fontFamily: fontBold,
      fontSize: 14,
    },
  });
}
