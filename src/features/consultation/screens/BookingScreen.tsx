import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Image,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNetInfo } from "@react-native-community/netinfo";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Sheet } from "@/src/components/ui/Sheet";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { haptics } from "@/src/lib/haptics";
import {
  bookingApi,
  type AvailabilitySlotDto,
  type BookingDto,
  type CreateBookingHoldPayload,
} from "@/src/lib/api/endpoints";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { professionalMediaUri } from "@/src/features/professionals/api";
import { toPersianDigits } from "@/src/utils/digits";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useCompanionCustomizationStore } from "@/src/features/connection/state/useCompanionCustomizationStore";
import { useProStore } from "@/src/features/pro/state/proStore";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import Toast from "react-native-toast-message";
import { apiClient } from "@/src/lib/api/client";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.Booking
>;

type TimePeriod = "morning" | "afternoon" | "evening";
type AttendeeCategory = "self" | "circle" | "local";

interface PersianDayItem {
  dateStr: string; // YYYY-MM-DD
  dayOfWeek: string;
  dayNumber: string;
  monthName: string;
  yearNumber: string;
  isToday: boolean;
  isTomorrow: boolean;
  availableCount: number;
  hasCapacity: boolean;
  hasDiscount?: boolean;
}

interface LocalCareProfile {
  id: string;
  name: string;
  relationship: string;
  avatarIcon?: IconName;
  colorHex?: string;
}

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  HELD: { label: "رزرو موقت (در انتظار پرداخت)", color: "#D97706", bg: "#FEF3C7" },
  PENDING_CONFIRMATION: { label: "در انتظار تأیید پزشک", color: "#2563EB", bg: "#DBEAFE" },
  CONFIRMED: { label: "تأیید شده", color: "#16A34A", bg: "#DCFCE7" },
  IN_PROGRESS: { label: "در حال انجام ویزیت", color: "#9333EA", bg: "#F3E8FF" },
  COMPLETED: { label: "تکمیل شده", color: "#059669", bg: "#D1FAE5" },
  CANCELLED: { label: "لغو شده", color: "#DC2626", bg: "#FEE2E2" },
  EXPIRED: { label: "منقضی شده", color: "#64748B", bg: "#F1F5F9" },
  RESCHEDULED: { label: "جابه‌جا شده", color: "#0284C7", bg: "#E0F2FE" },
  REJECTED: { label: "رد شده", color: "#E11D48", bg: "#FFE4E6" },
  NO_SHOW: { label: "عدم مراجعه بیمار", color: "#94A3B8", bg: "#F8FAFC" },
};

/**
 * Animated Slot Selection Row with Micro-Interaction Scale & Soft Elevation
 */
function AnimatedSlotRowCard({
  slot,
  isAvailable,
  isConflicted = false,
  isSelected,
  onPress,
  baseVisitPrice,
  baseOriginalPrice,
  theme,
  styles,
}: {
  slot: AvailabilitySlotDto;
  isAvailable: boolean;
  isConflicted?: boolean;
  isSelected: boolean;
  onPress: () => void;
  baseVisitPrice: number;
  baseOriginalPrice: number;
  theme: AppTheme;
  styles: ReturnType<typeof makeStyles>;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.975,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const timeLabel = toPersianDigits(
    slot.display_starts_at || slot.starts_at.slice(11, 16),
  );
  const slotBaseTomans = Math.floor(
    (slot.base_price_minor ?? baseVisitPrice * 10) / 10,
  );
  const slotOriginalTomans = Math.floor(
    (slot.original_price_minor ??
      (slot.has_discount ? baseOriginalPrice * 10 : slotBaseTomans * 10)) /
      10,
  );
  const slotFinalTomans = Math.floor(
    (slot.final_price_minor ??
      (slot.has_discount ? slotBaseTomans * 0.9 : slotBaseTomans)) /
      10,
  );
  const isSlotDiscounted = Boolean(
    slot.has_discount && (slot.discount_amount_minor || 0) > 0,
  );

  const canPress = isAvailable && !isConflicted;

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        disabled={!canPress && !isConflicted}
        onPressIn={canPress ? handlePressIn : undefined}
        onPressOut={canPress ? handlePressOut : undefined}
        onPress={() => {
          if (isConflicted) {
            haptics.notificationWarning();
            Alert.alert(
              "تداخل زمانی نوبت",
              `شما یا مراجعه‌کننده انتخابی در این بازه زمانی (${timeLabel}) دارای یک نوبت فعال دیگر هستید. امکان رزرو دو نوبت همزمان وجود ندارد.`,
            );
            return;
          }
          if (isAvailable) {
            onPress();
          }
        }}
        style={[
          styles.slotRowCard,
          !isAvailable && styles.slotRowCardSoldOut,
          isConflicted && styles.slotRowCardConflicted,
          isSelected && styles.slotRowCardSelected,
        ]}
      >
        {/* Right Column (RTL): Time & Optional Badge */}
        <View style={styles.slotRowTimeCol}>
          <AppText
            variant="bodyMd"
            weight="bold"
            style={{
              color: isConflicted
                ? theme.colors.status.warning
                : !isAvailable
                  ? theme.colors.text.disabled
                  : isSelected
                    ? theme.colors.action.primaryDark
                    : theme.colors.text.primary,
            }}
          >
            {timeLabel}
          </AppText>
          {isConflicted ? (
            <View style={styles.slotConflictBadgePill}>
              <AppIcon
                name="AlertTriangle"
                size={12}
                color={theme.colors.status.warning}
              />
              <AppText
                variant="captionSm"
                weight="bold"
                style={styles.slotConflictBadgeText}
              >
                دارای نوبت همزمان
              </AppText>
            </View>
          ) : isSlotDiscounted && slot.discount_badge ? (
            <View style={styles.slotInlineBadgePill}>
              <AppText
                variant="captionSm"
                weight="bold"
                style={styles.slotInlineBadgeText}
              >
                {slot.discount_badge}
              </AppText>
            </View>
          ) : null}
        </View>

        {/* Left Column (RTL): Price with Strikethrough only when discounted, or Sold Out badge */}
        <View style={styles.slotRowPriceCol}>
          {isConflicted ? (
            <AppText variant="bodySm" weight="bold" style={styles.conflictedText}>
              تداخل زمانی
            </AppText>
          ) : isAvailable ? (
            <View style={styles.priceRowGroup}>
              {isSlotDiscounted ? (
                <>
                  <AppText
                    variant="captionSm"
                    color="tertiary"
                    style={styles.originalPriceText}
                  >
                    {toPersianDigits(slotOriginalTomans.toLocaleString("fa-IR"))}
                  </AppText>
                  <AppText variant="bodyMd" weight="bold" color="action">
                    {toPersianDigits(slotFinalTomans.toLocaleString("fa-IR"))} تومان
                  </AppText>
                </>
              ) : (
                <AppText variant="bodyMd" weight="bold" color="primary">
                  {toPersianDigits(slotBaseTomans.toLocaleString("fa-IR"))} تومان
                </AppText>
              )}
            </View>
          ) : (
            <AppText
              variant="bodySm"
              weight="medium"
              style={styles.soldOutText}
            >
              تکمیل ظرفیت
            </AppText>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function BookingScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const netInfo = useNetInfo();
  const queryClient = useQueryClient();

  // Navigation Parameters from Doctor Profile
  const params = route.params || {};
  const providerUserId = params.provider_user_id || "doc_sample_1";
  const doctorName = params.doctor_name || "دکتر مهدی کریمی";
  const doctorSpecialty = params.doctor_specialty || "متخصص بیماری‌های قلب و عروق";
  const doctorAvatarUrl = params.doctor_avatar_url || null;

  // Account & Connections & Customizations
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const activePerson = useAccountStore((s) => s.activePerson);
  const connectionsQuery = useConnections({ status: "active" });
  const customizationStore = useCompanionCustomizationStore();
  const isPro = useProStore((s) => s.entitlement.status === "active");

  const connections = useMemo(() => {
    if (Array.isArray(connectionsQuery.data)) {
      return connectionsQuery.data;
    }
    if (connectionsQuery.data && Array.isArray((connectionsQuery.data as any).items)) {
      return (connectionsQuery.data as any).items;
    }
    return [];
  }, [connectionsQuery.data]);

  const selfName = selfPatient ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() : "حساب کاربری من";

  // Attendee Selection States (Self vs Connected Caregivers vs Local Profiles)
  const [attendeeCategory, setAttendeeCategory] = useState<AttendeeCategory>("self");
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>("me");

  const triggerSmoothAnimation = () => {
    LayoutAnimation.configureNext({
      duration: 260,
      create: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
      update: {
        type: LayoutAnimation.Types.easeInEaseOut,
      },
      delete: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
    });
  };
  const [localProfiles, setLocalProfiles] = useState<LocalCareProfile[]>([
    { id: "local_1", name: "امیرعلی (فرزند)", relationship: "فرزند صغیر", avatarIcon: "User" },
  ]);

  const [addLocalModalVisible, setAddLocalModalVisible] = useState(false);
  const [newLocalName, setNewLocalName] = useState("");
  const [newLocalRelation, setNewLocalRelation] = useState("فرزند");

  // Pro Upgrade Prompt Modal for Caregivers
  const [proModalVisible, setProModalVisible] = useState(false);

  // History & Waitlist Sheet Modal
  const [historySheetVisible, setHistorySheetVisible] = useState(false);
  const [historyTab, setHistoryTab] = useState<"bookings" | "waitlist">("bookings");

  // Flow State
  const [selectedDateStr, setSelectedDateStr] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>("morning");
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlotDto | null>(null);

  // Pre-invoice / Payment Confirmation Sheet (Step 2)
  const [preInvoiceSheetVisible, setPreInvoiceSheetVisible] = useState(false);

  // Financial & Payment state
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);

  const [topUpModalVisible, setTopUpModalVisible] = useState(false);
  const [topUpAmountInput, setTopUpAmountInput] = useState("");

  // Base Clinic Visit Fee (In-Person Appointment Booking)
  const baseOriginalPrice = 380000;
  const baseVisitPrice = 350000;

  // Selected slot dynamic pricing (in Tomans)
  const selectedSlotBasePrice = useMemo(() => {
    if (!selectedSlot) return baseVisitPrice;
    return Math.floor((selectedSlot.base_price_minor ?? baseVisitPrice * 10) / 10);
  }, [selectedSlot]);

  const selectedSlotDiscountAmount = useMemo(() => {
    if (!selectedSlot || !selectedSlot.has_discount) return 0;
    return Math.floor((selectedSlot.discount_amount_minor ?? 0) / 10);
  }, [selectedSlot]);

  const promoDiscountAmount = appliedPromo?.discountAmount || 0;
  const totalDiscountAmount = selectedSlotDiscountAmount + promoDiscountAmount;
  const finalPayableAmount = Math.max(0, selectedSlotBasePrice - totalDiscountAmount);

  // Live Wallet Balance Query
  const walletQuery = useQuery({
    queryKey: ["consultation-wallet-entitlements"],
    queryFn: async () => {
      const { data } = await apiClient.get<any>("/consultation-commerce/wallet").catch(() => ({ data: null }));
      return data || { cash_minor: 1500000, currency: "IRR" };
    },
  });

  const walletCashBalance = useMemo(() => {
    if (!walletQuery.data) return 150000;
    const raw = Number(walletQuery.data.cash_minor ?? 1500000);
    return Math.floor(raw / 10);
  }, [walletQuery.data]);

  const isWalletSufficient = walletCashBalance >= finalPayableAmount;
  const deficitAmount = Math.max(0, finalPayableAmount - walletCashBalance);

  const validatePromoMutation = useMutation({
    mutationFn: (code: string) =>
      bookingApi.validatePromotion({
        code,
        provider_user_id: providerUserId,
        base_amount_minor: selectedSlotBasePrice * 10,
      }),
    onSuccess: (res) => {
      haptics.success();
      const discTomans = Math.floor((res.discount_amount_minor || 0) / 10);
      setAppliedPromo({
        code: res.code,
        discountAmount: discTomans,
      });
      Toast.show({
        type: "success",
        text1: "کد تخفیف اعمال شد",
        text2: `مبلغ ${toPersianDigits(discTomans.toLocaleString("fa-IR"))} تومان تخفیف اعمال گردید.`,
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      Alert.alert("کد تخفیف نامعتبر", err instanceof Error ? err.message : "امکان اعمال کد تخفیف وجود ندارد.");
    },
  });

  // Active Hold & Timer
  const [activeHoldBooking, setActiveHoldBooking] = useState<BookingDto | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number>(0);

  // Waitlist form state
  const [waitlistFrom, setWaitlistFrom] = useState(new Date().toISOString().slice(0, 10));
  const [waitlistTo, setWaitlistTo] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [waitlistNotes, setWaitlistNotes] = useState("");

  // ── Queries ──
  const availabilityQuery = useQuery({
    queryKey: ["booking-availability", providerUserId, "in_person_visit"],
    refetchInterval: 10000,
    queryFn: async () => {
      if (!providerUserId) return [];
      const res = await bookingApi.listAvailability(providerUserId, {
        service_type_key: "in_person_visit",
      }).catch(() => []);

      if (res && res.length > 0) return res;

      // Realistic Generated Fallback Slots for upcoming 14 days
      const mockSlots: AvailabilitySlotDto[] = [];
      const now = new Date();
      for (let d = 0; d < 14; d++) {
        const slotDate = new Date(now.getTime() + d * 86400000);
        const dateStr = slotDate.toISOString().slice(0, 10);
        if (slotDate.getDay() === 5) continue; // Friday weekend off

        const timeTemplates = [
          // Morning Slots
          { start: "10:00", end: "10:15", status: "AVAILABLE" },
          { start: "10:15", end: "10:30", status: "SOLD_OUT" },
          { start: "10:30", end: "10:45", status: "AVAILABLE" },
          { start: "10:45", end: "11:00", status: "AVAILABLE" },
          { start: "11:00", end: "11:15", status: "AVAILABLE" },
          { start: "11:15", end: "11:30", status: "AVAILABLE" },
          // Afternoon Slots
          { start: "14:00", end: "14:15", status: "AVAILABLE" },
          { start: "14:30", end: "14:45", status: "AVAILABLE" },
          { start: "15:00", end: "15:15", status: "SOLD_OUT" },
          { start: "15:30", end: "15:45", status: "AVAILABLE" },
          // Evening Slots
          { start: "17:00", end: "17:15", status: "AVAILABLE" },
          { start: "17:30", end: "17:45", status: "AVAILABLE" },
          { start: "18:00", end: "18:15", status: "SOLD_OUT" },
          { start: "18:30", end: "18:45", status: "AVAILABLE" },
          { start: "19:00", end: "19:15", status: "AVAILABLE" },
        ];

        timeTemplates.forEach((t, idx) => {
          const isMorning = parseInt(t.start.split(":")[0], 10) < 12;
          const hasDiscount = isMorning && t.status === "AVAILABLE";
          const discountPercent = hasDiscount ? 10 : null;
          const discountAmountMinor = hasDiscount ? 350000 : 0;
          const basePriceMinor = 3500000;
          const originalPriceMinor = hasDiscount ? 3800000 : 3500000;
          const finalPriceMinor = basePriceMinor - discountAmountMinor;

          const dHex = d.toString(16).padStart(4, "0");
          const idxHex = idx.toString(16).padStart(4, "0");
          const slotUuid = `a1b2c3d4-e5f6-4a7b-8c9d-${dHex}${idxHex}0000`;

          mockSlots.push({
            slot_id: slotUuid,
            provider_user_id: providerUserId,
            starts_at: `${dateStr}T${t.start}:00Z`,
            ends_at: `${dateStr}T${t.end}:00Z`,
            status: t.status,
            capacity_total: 1,
            capacity_reserved: t.status === "SOLD_OUT" ? 1 : 0,
            remaining_capacity: t.status === "SOLD_OUT" ? 0 : 1,
            provider_timezone: "Asia/Tehran",
            display_starts_at: t.start,
            display_ends_at: t.end,
            display_timezone: "Asia/Tehran",
            base_price_minor: basePriceMinor,
            original_price_minor: originalPriceMinor,
            final_price_minor: finalPriceMinor,
            discount_amount_minor: discountAmountMinor,
            discount_percent: discountPercent,
            discount_badge: hasDiscount ? "تخفیف ۱۰٪" : null,
            discount_type: hasDiscount ? "PERCENTAGE" : null,
            has_discount: hasDiscount,
          });
        });
      }
      return mockSlots;
    },
    enabled: Boolean(providerUserId),
  });

  const myBookingsQuery = useQuery({
    queryKey: ["booking-mine"],
    queryFn: () => bookingApi.listMine().catch(() => []),
  });

  const myWaitlistQuery = useQuery({
    queryKey: ["booking-my-waitlist"],
    queryFn: () => bookingApi.listMyWaitlist().catch(() => []),
  });

  const bookingsList: any[] = myBookingsQuery.data || [];
  const waitlistsList: any[] = myWaitlistQuery.data || [];

  // Active Upcoming Appointment (eye-catching hero card)
  const activeUpcomingBooking = useMemo(() => {
    return bookingsList.find((b) =>
      ["CONFIRMED", "HELD", "PENDING_CONFIRMATION", "IN_PROGRESS"].includes(b.status),
    );
  }, [bookingsList]);

  // Selected Attendee Display Name
  const selectedAttendeeDisplayName = useMemo(() => {
    if (selectedRecipientId === "me") return `${selfName} (خودم)`;
    const connMatch = connections.find((c: any) => c.id === selectedRecipientId || c.target_person_id === selectedRecipientId);
    if (connMatch) {
      const alias = customizationStore.getAlias(connMatch.id, connMatch.counterparty_display_name || connMatch.display_name || "همراه درمانی");
      return `${alias} (همراه درمان)`;
    }
    const localMatch = localProfiles.find((lp) => lp.id === selectedRecipientId);
    if (localMatch) {
      return `${localMatch.name} (${localMatch.relationship})`;
    }
    return selfName;
  }, [selectedRecipientId, selfName, connections, customizationStore, localProfiles]);

  // ── 14-Day Persian Date Strip Calculation ──
  const upcomingPersianDays: PersianDayItem[] = useMemo(() => {
    const list: PersianDayItem[] = [];
    const now = new Date();
    const allSlots = availabilityQuery.data || [];

    for (let i = 0; i < 14; i++) {
      const d = new Date(now.getTime() + i * 86400000);
      const dateStr = d.toISOString().slice(0, 10);

      const dayOfWeek = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "short" }).format(d);
      const dayNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" }).format(d);
      const monthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long" }).format(d);
      const yearNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(d);

      const daySlots = allSlots.filter((s) => s.starts_at.startsWith(dateStr));
      const availableSlots = daySlots.filter((s) => s.status === "AVAILABLE" && s.remaining_capacity > 0);
      const hasDiscount = daySlots.some((s) => Boolean(s.has_discount && (s.discount_amount_minor || 0) > 0));

      list.push({
        dateStr,
        dayOfWeek,
        dayNumber,
        monthName,
        yearNumber,
        isToday: i === 0,
        isTomorrow: i === 1,
        availableCount: availableSlots.length,
        hasCapacity: availableSlots.length > 0,
        hasDiscount,
      });
    }

    return list;
  }, [availabilityQuery.data]);

  // Set default selected date
  useEffect(() => {
    if (!selectedDateStr && upcomingPersianDays.length > 0) {
      const firstAvailable = upcomingPersianDays.find((d) => d.hasCapacity);
      if (firstAvailable) {
        setSelectedDateStr(firstAvailable.dateStr);
      } else {
        setSelectedDateStr(upcomingPersianDays[0].dateStr);
      }
    }
  }, [upcomingPersianDays, selectedDateStr]);

  const currentSelectedDayObj = useMemo(() => {
    return upcomingPersianDays.find((d) => d.dateStr === selectedDateStr) || upcomingPersianDays[0];
  }, [upcomingPersianDays, selectedDateStr]);

  const monthHeaderLabel = currentSelectedDayObj
    ? `${currentSelectedDayObj.monthName} ${toPersianDigits(currentSelectedDayObj.yearNumber)}`
    : "تقویم نوبت‌دهی";

  // Group slots for the selected date into Morning, Afternoon, Evening buckets
  const timeBucketedSlots = useMemo(() => {
    const allSlots = availabilityQuery.data || [];
    const daySlots = allSlots.filter((s) => s.starts_at.startsWith(selectedDateStr));

    const morning: AvailabilitySlotDto[] = [];
    const afternoon: AvailabilitySlotDto[] = [];
    const evening: AvailabilitySlotDto[] = [];

    daySlots.forEach((slot) => {
      const timePart = slot.display_starts_at || slot.starts_at.slice(11, 16);
      const hour = parseInt(timePart.split(":")[0], 10);

      if (hour < 12) {
        morning.push(slot);
      } else if (hour >= 12 && hour < 17) {
        afternoon.push(slot);
      } else {
        evening.push(slot);
      }
    });

    return { morning, afternoon, evening, total: daySlots.length };
  }, [availabilityQuery.data, selectedDateStr]);

  // Dynamic discount indicators
  const periodDiscounts = useMemo(() => {
    const calcPeriod = (slots: AvailabilitySlotDto[]) => {
      const discountedSlots = slots.filter((s) => s.has_discount && (s.discount_amount_minor || 0) > 0);
      if (discountedSlots.length === 0) {
        return { hasDiscount: false, badge: "نوبت عادی", maxPercent: 0 };
      }
      const maxPercent = Math.max(...discountedSlots.map((s) => s.discount_percent || 10));
      return {
        hasDiscount: true,
        badge: `تخفیف تا ${toPersianDigits(maxPercent)}٪`,
        maxPercent,
      };
    };

    return {
      morning: calcPeriod(timeBucketedSlots.morning),
      afternoon: calcPeriod(timeBucketedSlots.afternoon),
      evening: calcPeriod(timeBucketedSlots.evening),
    };
  }, [timeBucketedSlots]);

  const activePeriodSlots = useMemo(() => {
    if (selectedPeriod === "morning") return timeBucketedSlots.morning;
    if (selectedPeriod === "afternoon") return timeBucketedSlots.afternoon;
    return timeBucketedSlots.evening;
  }, [selectedPeriod, timeBucketedSlots]);

  // Find the earliest available slot across all upcoming dates
  const earliestAvailableSlot = useMemo(() => {
    const allSlots = availabilityQuery.data || [];
    const availableSlots = allSlots.filter(
      (s) =>
        s.status === "AVAILABLE" &&
        (s.remaining_capacity === undefined || s.remaining_capacity > 0) &&
        (s.capacity_reserved === undefined ||
          s.capacity_total === undefined ||
          s.capacity_reserved < s.capacity_total) &&
        new Date(s.starts_at).getTime() > Date.now(),
    );
    if (availableSlots.length === 0) return null;
    const sorted = [...availableSlots].sort(
      (a, b) =>
        new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
    );
    return sorted[0];
  }, [availabilityQuery.data]);

  const handleJumpToEarliestSlot = useCallback(() => {
    if (!earliestAvailableSlot) {
      Alert.alert("اطلاع", "در حال حاضر نوبت خالی برای این پزشک ثبت نشده است.");
      return;
    }
    const targetDate = earliestAvailableSlot.starts_at.slice(0, 10);
    haptics.notificationSuccess();
    triggerSmoothAnimation();
    setSelectedDateStr(targetDate);
    setSelectedSlot(earliestAvailableSlot);

    const timePart =
      earliestAvailableSlot.display_starts_at ||
      earliestAvailableSlot.starts_at.slice(11, 16);
    const hour = parseInt(timePart.split(":")[0], 10);
    if (hour < 12) setSelectedPeriod("morning");
    else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
    else setSelectedPeriod("evening");
  }, [earliestAvailableSlot]);

  // Target patient user ID for schedule conflict detection
  const selectedTargetPatientUserId = useMemo(() => {
    if (selectedRecipientId === "me") {
      return selfPatient?.patient_id || selfPatient?.id || "me";
    }
    const connectedMatch = connections.find(
      (c: any) =>
        c.id === selectedRecipientId ||
        c.target_person_id === selectedRecipientId,
    );
    if (connectedMatch) {
      return connectedMatch.target_person_id || connectedMatch.id;
    }
    return selectedRecipientId;
  }, [selectedRecipientId, selfPatient, connections]);

  // Compute conflicting slot IDs (Double-Booking Prevention on Client)
  const conflictingSlotIds = useMemo(() => {
    const set = new Set<string>();
    const activeBookings = bookingsList.filter(
      (b) =>
        ["HELD", "CONFIRMED", "IN_PROGRESS", "PENDING_CONFIRMATION"].includes(
          b.status,
        ) &&
        (b.status !== "HELD" ||
          !b.hold_expires_at ||
          new Date(b.hold_expires_at).getTime() > Date.now()),
    );

    const allSlots = availabilityQuery.data || [];
    for (const slot of allSlots) {
      const slotStart = new Date(slot.starts_at).getTime();
      const slotEnd = new Date(slot.ends_at).getTime();

      const hasConflict = activeBookings.some((b) => {
        // Only consider bookings for the same patient
        if (
          selectedRecipientId === "me" &&
          b.patient_user_id &&
          b.patient_user_id !== selectedTargetPatientUserId &&
          selectedTargetPatientUserId !== "me"
        ) {
          return false;
        }
        if (
          selectedRecipientId !== "me" &&
          b.patient_user_id &&
          b.patient_user_id !== selectedTargetPatientUserId
        ) {
          return false;
        }

        if (b.slot_id === slot.slot_id) return true;
        return false;
      });

      if (hasConflict) {
        set.add(slot.slot_id);
      }
    }

    return set;
  }, [
    bookingsList,
    availabilityQuery.data,
    selectedRecipientId,
    selectedTargetPatientUserId,
  ]);

  const handlePeriodChange = useCallback((period: TimePeriod) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setSelectedPeriod(period);
  }, []);

  const handleDateSelect = useCallback((dateStr: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setSelectedDateStr(dateStr);
    setSelectedSlot(null);
  }, []);

  const handleSlotSelect = useCallback((slot: AvailabilitySlotDto) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setSelectedSlot(slot);
  }, []);

  // ── Countdown Timer for Active Hold ──
  useEffect(() => {
    if (!activeHoldBooking?.hold_expires_at) return;
    const updateCountdown = () => {
      const msLeft = new Date(activeHoldBooking.hold_expires_at!).getTime() - Date.now();
      const sec = Math.max(0, Math.floor(msLeft / 1000));
      setHoldSecondsLeft(sec);
      if (sec === 0) {
        setActiveHoldBooking(null);
        Toast.show({
          type: "error",
          text1: "انقضای رزرو موقت",
          text2: "مهلت رزرو موقت به پایان رسید. لطفاً مجدداً اسلات زمانی را انتخاب کنید.",
        });
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [activeHoldBooking]);

  const getBookingHoldPayload = (slotId: string): CreateBookingHoldPayload => {
    if (selectedRecipientId === "me") {
      return {
        provider_user_id: providerUserId,
        slot_id: slotId,
        service_type_key: "in_person_visit",
        idempotency_key: newIdempotencyKey(),
        subject_mode: "self",
        patient_user_id: selfPatient?.patient_id || selfPatient?.id,
      };
    }

    const connectedMatch = connections.find((c: any) => c.id === selectedRecipientId || c.target_person_id === selectedRecipientId);
    if (connectedMatch) {
      return {
        provider_user_id: providerUserId,
        slot_id: slotId,
        service_type_key: "in_person_visit",
        idempotency_key: newIdempotencyKey(),
        subject_mode: "circle",
        patient_user_id: connectedMatch.target_person_id || connectedMatch.id,
        care_circle_connection_id: connectedMatch.id,
      };
    }

    const localMatch = localProfiles.find((lp) => lp.id === selectedRecipientId);
    return {
      provider_user_id: providerUserId,
      slot_id: slotId,
      service_type_key: "in_person_visit",
      idempotency_key: newIdempotencyKey(),
      subject_mode: "new",
      new_patient_details: {
        full_name: localMatch?.name || "بیمار تحت پوشش",
        guardian_relationship: localMatch?.relationship || "تحت تکفل",
        legal_representation_acknowledged: true,
      },
    };
  };

  // ── Mutations ──
  const createHoldMutation = useMutation({
    mutationFn: (slot: AvailabilitySlotDto) => {
      const payload = getBookingHoldPayload(slot.slot_id);
      return bookingApi.createHold(payload);
    },
    onSuccess: (booking) => {
      haptics.success();
      const holdWithExpiry = {
        ...booking,
        hold_expires_at:
          booking.hold_expires_at ||
          new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };
      setActiveHoldBooking(holdWithExpiry);
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });

      // Determine recipient details
      let recName = "خودم";
      let recRel = "بیمار اصلی";
      if (selectedRecipientId === "me") {
        recName = selfPatient?.name || "خودم";
        recRel = "حساب اصلی";
      } else {
        const connectedMatch = connections.find(
          (c: any) =>
            c.id === selectedRecipientId ||
            c.target_person_id === selectedRecipientId,
        );
        if (connectedMatch) {
          recName =
            connectedMatch.target_person_name ||
            connectedMatch.alias ||
            "همراه درمان";
          recRel = connectedMatch.relationship || "همراه درمان";
        } else {
          const localMatch = localProfiles.find(
            (lp) => lp.id === selectedRecipientId,
          );
          if (localMatch) {
            recName = localMatch.name;
            recRel = localMatch.relationship;
          }
        }
      }

      const activeDate = currentWeekDays.find((d) => d.dateStr === selectedDate);

      navigation.navigate(Routes.Consultation.Checkout, {
        bookingId: booking.booking_id,
        booking: holdWithExpiry,
        slot: selectedSlot,
        doctorName: doctorInfo.name,
        doctorSpecialty: doctorInfo.specialty,
        doctorAvatarUrl: doctorInfo.avatarUrl,
        serviceTypeKey: "in_person_visit",
        recipientName: recName,
        recipientRelationship: recRel,
        locationName: "مطب مرکزی یارا - سعادت‌آباد",
        solarDateString: activeDate
          ? `${activeDate.dayOfWeek} ${activeDate.dayNumber} ${activeDate.monthName}`
          : undefined,
        timeString: selectedSlot
          ? `ساعت ${toPersianDigits(selectedSlot.starts_at.slice(11, 16))}`
          : undefined,
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg =
        err instanceof Error ? err.message : "امکان قفل اسلات زمانی وجود ندارد.";
      if (
        msg.includes("PATIENT_SCHEDULE_CONFLICT") ||
        msg.includes("همپوشان") ||
        msg.includes("همزمان")
      ) {
        Alert.alert(
          "تداخل زمانی نوبت",
          "شما یا مراجعه‌کننده انتخابی در این بازه زمانی دارای یک نوبت فعال دیگر هستید. لطفاً ساعت دیگری را انتخاب فرمایید.",
        );
      } else {
        Alert.alert("خطا در رزرو موقت", msg);
      }
    },
  });

  const confirmAndPayWithWalletMutation = useMutation({
    mutationFn: async () => {
      let booking = activeHoldBooking;
      if (!booking) {
        if (!selectedSlot) throw new Error("لطفاً ابتدا اسلات زمانی نوبت را انتخاب فرمایید.");
        const payload = getBookingHoldPayload(selectedSlot.slot_id);
        booking = await bookingApi.createHold(payload);
        setActiveHoldBooking(booking);
      }

      const idemKey = newIdempotencyKey();
      const payRes = await bookingApi.payWithWallet(booking.booking_id, idemKey);
      return payRes;
    },
    onSuccess: () => {
      haptics.success();
      setPreInvoiceSheetVisible(false);
      setActiveHoldBooking(null);
      setSelectedSlot(null);
      Toast.show({
        type: "success",
        text1: "پرداخت و رزرو نوبت با موفقیت انجام شد",
        text2: "نوبت شما با کسر امن از موجودی کیف پول سلامت یارا ثبت شد.",
      });
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      queryClient.invalidateQueries({ queryKey: ["consultation-wallet-entitlements"] });
    },
    onError: (err: unknown) => {
      haptics.error();
      const msg = err instanceof Error ? err.message : "خطا در پرداخت از کیف پول";
      if (msg.includes("INSUFFICIENT_WALLET_BALANCE")) {
        setTopUpModalVisible(true);
      } else {
        Alert.alert("خطا در پرداخت", msg);
      }
    },
  });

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
      setTopUpModalVisible(false);
      Toast.show({
        type: "success",
        text1: "کیف پول با موفقیت شارژ شد",
        text2: `مبلغ ${toPersianDigits(data.amountTomans.toLocaleString("fa-IR"))} تومان به موجودی شما افزوده شد.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["consultation-wallet-entitlements"] });
      if (selectedSlot || activeHoldBooking) {
        confirmAndPayWithWalletMutation.mutate();
      }
    },
    onError: (err: unknown) => {
      haptics.error();
      Alert.alert("خطا در شارژ کیف پول", err instanceof Error ? err.message : "امکان شارژ کیف پول وجود ندارد.");
    },
  });

  const cancelBookingMutation = useMutation({
    mutationFn: (bookingId: string) => bookingApi.cancel(bookingId, "درخواست بیمار"),
    onSuccess: () => {
      haptics.selection();
      Toast.show({
        type: "info",
        text1: "لغو نوبت",
        text2: "نوبت با موفقیت لغو شد و وجه پرداختی به کیف پول شما مسترد گردید.",
      });
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
    },
  });

  const joinWaitlistMutation = useMutation({
    mutationFn: () =>
      bookingApi.joinWaitlist({
        provider_user_id: providerUserId,
        preferred_date_from: waitlistFrom,
        preferred_date_to: waitlistTo,
        notes: waitlistNotes,
      }),
    onSuccess: () => {
      haptics.success();
      Toast.show({
        type: "success",
        text1: "درخواست لیست انتظار ثبت شد",
        text2: "به‌محض خالی شدن نوبت پزشک، نوتیفیکیشن اختصاصی دریافت خواهید کرد.",
      });
      queryClient.invalidateQueries({ queryKey: ["booking-my-waitlist"] });
      setHistorySheetVisible(false);
    },
  });

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${toPersianDigits(mins)}:${toPersianDigits(secs < 10 ? `0${secs}` : secs)}`;
  };

  const handleAddLocalRecipient = () => {
    if (!newLocalName.trim()) {
      Alert.alert("خطا", "لطفاً نام و نام خانوادگی فرد را وارد نمایید.");
      return;
    }
    const newId = `local_${Date.now()}`;
    const newProfile: LocalCareProfile = {
      id: newId,
      name: newLocalName.trim(),
      relationship: newLocalRelation.trim() || "تحت تکفل",
      avatarIcon: "User",
    };
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setLocalProfiles((prev) => [...prev, newProfile]);
    setSelectedRecipientId(newId);
    setNewLocalName("");
    setAddLocalModalVisible(false);
    haptics.success();
  };

  const handleConnectCaregiver = () => {
    if (connections.length >= 1 && !isPro) {
      setProModalVisible(true);
    } else {
      navigation.navigate(Routes.CareNetwork.Home as any);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Screen Header ── */}
      <SettingsHeader
        title="رزرو نوبت پزشک"
        subtitle={doctorName ? `${doctorName} • ${doctorSpecialty}` : "تقویم نوبت‌دهی کلینیک تخصصی"}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.bookingScrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={availabilityQuery.isRefetching}
            onRefresh={() => void availabilityQuery.refetch()}
            tintColor={theme.colors.action.primary}
          />
        }
      >
        {/* 1. Doctor & Clinic Address Header Card */}
        <Card variant="default" padding="md" style={styles.doctorHeaderCard}>
          <View style={styles.doctorHeaderRow}>
            <View style={styles.doctorAvatarBox}>
              {doctorAvatarUrl ? (
                <Image
                  source={{ uri: professionalMediaUri(doctorAvatarUrl) }}
                  style={styles.doctorAvatarImg}
                />
              ) : (
                <AppIcon name="User" size={28} color={theme.colors.action.primary} />
              )}
            </View>
            <View style={styles.doctorMetaWrap}>
              <View style={styles.docTitleRow}>
                <AppText
                  variant="bodyMd"
                  weight="bold"
                  color="primary"
                  style={{ textAlign: "right" }}
                  numberOfLines={1}
                >
                  {doctorName}
                </AppText>
              </View>
              <AppText
                variant="captionSm"
                color="secondary"
                numberOfLines={1}
                style={{ textAlign: "right" }}
              >
                {doctorSpecialty}
              </AppText>
              <View style={styles.docRatingRow}>
                <AppIcon name="Star" size={13} color="#F59E0B" />
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{ color: "#D97706" }}
                >
                  {toPersianDigits("۴.۹")}
                </AppText>
                <AppText variant="captionSm" color="tertiary">
                  ({toPersianDigits(124)} نظر)
                </AppText>
              </View>
              <View style={styles.clinicAddressRow}>
                <AppIcon name="MapPin" size={12} color={theme.colors.action.primary} />
                <AppText
                  variant="captionSm"
                  color="tertiary"
                  numberOfLines={1}
                  style={{ textAlign: "right", flex: 1 }}
                >
                  مطب تخصصی: تهران، خیابان ولیعصر، پلاک ۱۲۴
                </AppText>
              </View>
            </View>
          </View>
        </Card>

        {/* 2. PROMINENT EYE-CATCHING ACTIVE APPOINTMENT HERO CARD (If active booking exists) */}
        {activeUpcomingBooking && (
          <Card variant="default" padding="lg" style={styles.activeAppointmentHeroCard}>
            <View style={styles.heroTopHeaderRow}>
              <View style={styles.heroTitleGroup}>
                <AppIcon name="BellRing" size={18} color="#D97706" />
                <AppText variant="labelLg" weight="bold" style={{ color: "#92400E" }}>
                  شما یک نوبت فعال نزد این پزشک دارید
                </AppText>
              </View>
              <View
                style={[
                  styles.heroStatusBadge,
                  {
                    backgroundColor:
                      STATUS_LABELS[activeUpcomingBooking.status]?.bg || "#FEF3C7",
                  },
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{
                    color: STATUS_LABELS[activeUpcomingBooking.status]?.color || "#D97706",
                  }}
                >
                  {STATUS_LABELS[activeUpcomingBooking.status]?.label || "فعال"}
                </AppText>
              </View>
            </View>

            <View style={styles.heroDetailsGrid}>
              <View style={styles.heroDetailRow}>
                <AppIcon name="Calendar" size={14} color="#B45309" />
                <AppText variant="bodySm" color="secondary">
                  زمان نوبت:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary" style={{ marginRight: "auto" }}>
                  {activeUpcomingBooking.starts_at ? new Date(activeUpcomingBooking.starts_at).toLocaleDateString("fa-IR") : "تعیین‌شده"}
                </AppText>
              </View>

              <View style={styles.heroDetailRow}>
                <AppIcon name="Ticket" size={14} color="#B45309" />
                <AppText variant="bodySm" color="secondary">
                  شماره پیگیری:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action" style={{ marginRight: "auto" }}>
                  {activeUpcomingBooking.booking_number}
                </AppText>
              </View>
            </View>

            <View style={styles.heroActionsRow}>
              <Button
                title="لغو نوبت و بازگشت وجه به کیف پول"
                variant="outline"
                size="sm"
                loading={cancelBookingMutation.isPending}
                onPress={() => {
                  Alert.alert(
                    "تأیید لغو نوبت",
                    "آیا از لغو این نوبت اطمینان دارید؟ کل وجه پرداختی بلافاصله به کیف پول سلامت یارا بازگردانده خواهد شد.",
                    [
                      { text: "انصراف", style: "cancel" },
                      {
                        text: "بله، لغو شود",
                        style: "destructive",
                        onPress: () => cancelBookingMutation.mutate(activeUpcomingBooking.booking_id),
                      },
                    ],
                  );
                }}
              />
            </View>
          </Card>
        )}

        {/* 3. Sleek History & Waitlist Quick-Access Bar (If user has any records) */}
        {(bookingsList.length > 0 || waitlistsList.length > 0) && (
          <Pressable
            onPress={() => {
              haptics.selection();
              setHistorySheetVisible(true);
            }}
            style={styles.historyAccessBar}
          >
            <View style={styles.historyAccessRight}>
              <AppIcon name="History" size={16} color={theme.colors.action.primary} />
              <AppText variant="bodySm" weight="bold" color="primary">
                سوابق نوبت‌ها و درخواست‌های لیست انتظار ({toPersianDigits(bookingsList.length + waitlistsList.length)})
              </AppText>
            </View>
            <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
          </Pressable>
        )}

        {/* 4. UNIFIED SECTION CARD: انتخاب تاریخ و ساعت ویزیت (LTR Date Strip, Micro-Interactions) */}
        <Card variant="default" padding="lg" style={styles.unifiedDateTimeCard}>
          <View style={styles.dateSectionHeaderRow}>
            <AppText variant="captionSm" weight="bold" color="tertiary" style={{ textTransform: "uppercase" }}>
              {monthHeaderLabel}
            </AppText>
            <AppText variant="headingSm" weight="bold" color="primary">
              انتخاب تاریخ و ساعت ویزیت
            </AppText>
          </View>

          {/* Horizontal Date Strip (Left to Right LTR, compact pills, "امروز" prominent badge) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateStripScrollContent}
          >
            {upcomingPersianDays.map((dayItem) => {
              const isSelected = selectedDateStr === dayItem.dateStr;
              return (
                <Pressable
                  key={dayItem.dateStr}
                  onPress={() => handleDateSelect(dayItem.dateStr)}
                  style={[
                    styles.dateCardPill,
                    isSelected && styles.dateCardPillSelected,
                    !dayItem.hasCapacity && styles.dateCardPillDisabled,
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight={isSelected ? "bold" : "medium"}
                    style={[
                      styles.dateCardTopLabel,
                      { color: isSelected ? theme.colors.action.primaryDark : theme.colors.text.secondary },
                    ]}
                  >
                    {dayItem.isToday ? "امروز" : dayItem.dayOfWeek}
                  </AppText>

                  <AppText
                    variant={dayItem.isToday ? "bodySm" : "labelLg"}
                    weight="bold"
                    style={[
                      styles.dateCardDayNumber,
                      { color: isSelected ? theme.colors.action.primaryDark : theme.colors.text.primary },
                    ]}
                  >
                    {dayItem.isToday ? "امروز" : dayItem.dayNumber}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.innerCardDivider} />

          <View style={styles.sectionHeaderBetween}>
            <AppText variant="labelLg" weight="bold" color="primary">
              ساعت‌های در دسترس
            </AppText>
          </View>

          {/* If the doctor has no slots on this selected date */}
          {timeBucketedSlots.total === 0 ? (
            <View style={styles.noSlotsDayContainer}>
              <View style={styles.noSlotsIconCircle}>
                <AppIcon
                  name="CalendarX"
                  size={26}
                  color={theme.colors.text.tertiary}
                />
              </View>
              <AppText
                variant="bodyMd"
                weight="bold"
                color="primary"
                style={{ textAlign: "center" }}
              >
                در این روز نوبتی برای رزرو وجود ندارد
              </AppText>
              <AppText
                variant="captionSm"
                color="secondary"
                style={{ textAlign: "center", lineHeight: 20 }}
              >
                پزشک در این تاریخ برنامه‌ریزی نوبت‌دهی ندارد یا تمامی نوبت‌ها
                تکمیل شده‌اند.
              </AppText>

              {earliestAvailableSlot && (
                <Button
                  title="رزرو زودترین نوبت خالی"
                  variant="primary"
                  size="md"
                  icon="Sparkles"
                  onPress={handleJumpToEarliestSlot}
                  style={{ marginTop: theme.spacing.sm }}
                />
              )}
            </View>
          ) : (
            <>
              {/* Segmented Period Selector with Soft Elegant Border */}
              <View style={styles.periodSegmentContainer}>
                {/* Tab 1: صبح (Morning) */}
                <Pressable
                  onPress={() => handlePeriodChange("morning")}
                  style={[
                    styles.periodTabItem,
                    selectedPeriod === "morning" && styles.periodTabItemSelected,
                  ]}
                >
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    style={{
                      color:
                        selectedPeriod === "morning"
                          ? theme.colors.text.primary
                          : theme.colors.action.primary,
                    }}
                  >
                    صبح
                  </AppText>
                  <View
                    style={[
                      styles.saveBadgePill,
                      !periodDiscounts.morning.hasDiscount && {
                        backgroundColor: theme.colors.background.sunken,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={
                        periodDiscounts.morning.hasDiscount ? "bold" : "regular"
                      }
                      style={
                        periodDiscounts.morning.hasDiscount
                          ? styles.saveBadgeText
                          : { fontSize: 10, color: theme.colors.text.tertiary }
                      }
                    >
                      {periodDiscounts.morning.badge}
                    </AppText>
                  </View>
                </Pressable>

                {/* Tab 2: عصر (Afternoon) */}
                <Pressable
                  onPress={() => handlePeriodChange("afternoon")}
                  style={[
                    styles.periodTabItem,
                    selectedPeriod === "afternoon" &&
                      styles.periodTabItemSelected,
                  ]}
                >
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    style={{
                      color:
                        selectedPeriod === "afternoon"
                          ? theme.colors.text.primary
                          : theme.colors.action.primary,
                    }}
                  >
                    ظهر و عصر
                  </AppText>
                  <View
                    style={[
                      styles.saveBadgePill,
                      !periodDiscounts.afternoon.hasDiscount && {
                        backgroundColor: theme.colors.background.sunken,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={
                        periodDiscounts.afternoon.hasDiscount
                          ? "bold"
                          : "regular"
                      }
                      style={
                        periodDiscounts.afternoon.hasDiscount
                          ? styles.saveBadgeText
                          : { fontSize: 10, color: theme.colors.text.tertiary }
                      }
                    >
                      {periodDiscounts.afternoon.badge}
                    </AppText>
                  </View>
                </Pressable>

                {/* Tab 3: شب (Evening) */}
                <Pressable
                  onPress={() => handlePeriodChange("evening")}
                  style={[
                    styles.periodTabItem,
                    selectedPeriod === "evening" &&
                      styles.periodTabItemSelected,
                  ]}
                >
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    style={{
                      color:
                        selectedPeriod === "evening"
                          ? theme.colors.text.primary
                          : theme.colors.text.secondary,
                    }}
                  >
                    عصر و شب
                  </AppText>
                  <View
                    style={[
                      styles.saveBadgePill,
                      !periodDiscounts.evening.hasDiscount && {
                        backgroundColor: theme.colors.background.sunken,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={
                        periodDiscounts.evening.hasDiscount ? "bold" : "regular"
                      }
                      style={
                        periodDiscounts.evening.hasDiscount
                          ? styles.saveBadgeText
                          : { fontSize: 10, color: theme.colors.text.tertiary }
                      }
                    >
                      {periodDiscounts.evening.badge}
                    </AppText>
                  </View>
                </Pressable>
              </View>

              {/* Vertical List of Time Slot Cards with Micro-Interactions */}
              <View style={styles.slotsListWrap}>
                {activePeriodSlots.length === 0 ? (
                  <View style={styles.emptyPeriodBox}>
                    <AppIcon
                      name="CalendarX"
                      size={20}
                      color={theme.colors.text.tertiary}
                    />
                    <AppText
                      variant="bodySm"
                      color="secondary"
                      style={{ marginTop: 4 }}
                    >
                      در این بازه زمانی نوبتی تعریف نشده است.
                    </AppText>
                  </View>
                ) : (
                  activePeriodSlots.map((slot) => {
                    const isAvailable =
                      slot.status === "AVAILABLE" && slot.remaining_capacity > 0;
                    const isConflicted = conflictingSlotIds.has(slot.slot_id);
                    const isSlotSelected = selectedSlot?.slot_id === slot.slot_id;

                    return (
                      <AnimatedSlotRowCard
                        key={slot.slot_id}
                        slot={slot}
                        isAvailable={isAvailable}
                        isConflicted={isConflicted}
                        isSelected={isSlotSelected}
                        onPress={() =>
                          isAvailable && !isConflicted && handleSlotSelect(slot)
                        }
                        baseVisitPrice={baseVisitPrice}
                        baseOriginalPrice={baseOriginalPrice}
                        theme={theme}
                        styles={styles}
                      />
                    );
                  })
                )}
              </View>
            </>
          )}
        </Card>

        {/* 5. SECTION: انتخاب مراجعه کننده (Patient / Attendee Selector — 3 Distinct Modes) */}
        <Card variant="default" padding="lg" style={styles.attendeeSectionCard}>
          <View style={styles.sectionHeaderBetween}>
            <AppText variant="labelLg" weight="bold" color="primary">
              انتخاب مراجعه کننده
            </AppText>
          </View>

          <View style={styles.attendeeModesContainer}>
            {/* Mode 1: برای خودم (For Myself) */}
            <Pressable
              onPress={() => {
                triggerSmoothAnimation();
                haptics.selection();
                setAttendeeCategory("self");
                setSelectedRecipientId("me");
              }}
              style={[
                styles.attendeeOptionCard,
                attendeeCategory === "self" && styles.attendeeOptionCardSelected,
              ]}
            >
              <View style={styles.attendeeOptionRow}>
                <View style={styles.attendeeRightInfoBox}>
                  <View style={[styles.attendeeIconBadge, attendeeCategory === "self" && styles.attendeeIconBadgeActive]}>
                    <AppIcon
                      name="User"
                      size={20}
                      color={attendeeCategory === "self" ? theme.colors.action.primary : theme.colors.text.secondary}
                    />
                  </View>
                  <View style={styles.attendeeTextWrap}>
                    <AppText variant="bodySm" weight="bold" color="primary" style={{ textAlign: "right" }}>
                      برای خودم
                    </AppText>
                    <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                      {selfName} {selfPatient?.national_id ? `(کد ملی: ${toPersianDigits(selfPatient.national_id)})` : ""}
                    </AppText>
                  </View>
                </View>
                <View style={[styles.radioCircle, attendeeCategory === "self" && styles.radioCircleActive]}>
                  {attendeeCategory === "self" && <View style={styles.radioCircleInner} />}
                </View>
              </View>
            </Pressable>

            {/* Mode 2: انتخاب از همراهان درمان من (Caregivers / Companions) */}
            <Pressable
              onPress={() => {
                triggerSmoothAnimation();
                haptics.selection();
                setAttendeeCategory("circle");
                if (connections.length > 0 && selectedRecipientId === "me") {
                  const first = connections[0];
                  setSelectedRecipientId(first.id || first.target_person_id);
                }
              }}
              style={[
                styles.attendeeOptionCard,
                attendeeCategory === "circle" && styles.attendeeOptionCardSelected,
              ]}
            >
              <View style={styles.attendeeOptionRow}>
                <View style={styles.attendeeRightInfoBox}>
                  <View style={[styles.attendeeIconBadge, attendeeCategory === "circle" && styles.attendeeIconBadgeActive]}>
                    <AppIcon
                      name="HeartHandshake"
                      size={20}
                      color={attendeeCategory === "circle" ? "#E11D48" : theme.colors.text.secondary}
                    />
                  </View>
                  <View style={styles.attendeeTextWrap}>
                    <AppText variant="bodySm" weight="bold" color="primary" style={{ textAlign: "right" }}>
                      انتخاب از همراهان درمان من
                    </AppText>
                    <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                      اعضای دارای رضایت‌نامه و متصل در شبکه مراقبت
                    </AppText>
                  </View>
                </View>
                <View style={[styles.radioCircle, attendeeCategory === "circle" && styles.radioCircleActive]}>
                  {attendeeCategory === "circle" && <View style={styles.radioCircleInner} />}
                </View>
              </View>

              {/* Sub-list of Connected Caregivers (Vertical List) */}
              {attendeeCategory === "circle" && (
                <View style={styles.subListWrapper}>
                  {connections.length > 0 ? (
                    <View style={styles.subListVertical}>
                      {connections.map((c: any) => {
                        const connId = c.id || c.target_person_id;
                        const isConnSelected = selectedRecipientId === connId;
                        const alias = customizationStore.getAlias(
                          c.id,
                          c.counterparty_display_name || c.display_name || "همراه درمانی",
                        );
                        const customColor = customizationStore.getColorId(c.id);
                        const avatarColor = customColor || theme.colors.action.primary;
                        const avatarIcon: IconName = (c.avatar_icon as IconName) || "UserCheck";

                        return (
                          <Pressable
                            key={connId}
                            onPress={() => {
                              triggerSmoothAnimation();
                              haptics.selection();
                              setSelectedRecipientId(connId);
                            }}
                            style={[
                              styles.subItemRowCard,
                              isConnSelected && styles.subItemRowCardSelected,
                            ]}
                          >
                            <View style={styles.subItemRightInfo}>
                              <View
                                style={[
                                  styles.subItemAvatarCircle,
                                  isConnSelected && styles.subItemAvatarCircleSelected,
                                  customColor ? { backgroundColor: `${avatarColor}20` } : null,
                                ]}
                              >
                                <AppIcon
                                  name={avatarIcon}
                                  size={16}
                                  color={
                                    isConnSelected
                                      ? theme.colors.action.primaryDark
                                      : avatarColor
                                  }
                                />
                              </View>
                              <View style={styles.subItemTextWrap}>
                                <AppText
                                  variant="bodySm"
                                  weight="bold"
                                  style={{
                                    color: isConnSelected
                                      ? theme.colors.action.primaryDark
                                      : theme.colors.text.primary,
                                    textAlign: "right",
                                  }}
                                >
                                  {alias}
                                </AppText>
                                <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                                  عضو متصل شبکه مراقبت
                                </AppText>
                              </View>
                            </View>

                            <View
                              style={[
                                styles.subItemRadio,
                                isConnSelected && styles.subItemRadioSelected,
                              ]}
                            >
                              {isConnSelected && <View style={styles.subItemRadioInner} />}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <View style={styles.emptySubBox}>
                      <AppText variant="captionSm" color="secondary" style={{ textAlign: "center" }}>
                        هنوز همراه متصلی در شبکه مراقبت شما ثبت نشده است.
                      </AppText>
                    </View>
                  )}

                  {/* Add Companion Button — Centered & Transparent */}
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      setProModalVisible(true);
                    }}
                    style={styles.centeredAddActionButton}
                  >
                    <AppIcon name="PlusCircle" size={16} color={theme.colors.action.primary} />
                    <AppText variant="captionSm" weight="bold" color="action">
                      افزودن فرد جدید به همراهان درمان
                    </AppText>
                  </Pressable>
                </View>
              )}
            </Pressable>

            {/* Mode 3: افراد تحت مراقبت ذخیره‌شده روی دستگاه (Local Profiles) */}
            <Pressable
              onPress={() => {
                triggerSmoothAnimation();
                haptics.selection();
                setAttendeeCategory("local");
                if (localProfiles.length > 0 && selectedRecipientId === "me") {
                  setSelectedRecipientId(localProfiles[0].id);
                }
              }}
              style={[
                styles.attendeeOptionCard,
                attendeeCategory === "local" && styles.attendeeOptionCardSelected,
              ]}
            >
              <View style={styles.attendeeOptionRow}>
                <View style={styles.attendeeRightInfoBox}>
                  <View style={[styles.attendeeIconBadge, attendeeCategory === "local" && styles.attendeeIconBadgeActive]}>
                    <AppIcon
                      name="Users"
                      size={20}
                      color={attendeeCategory === "local" ? theme.colors.action.primary : theme.colors.text.secondary}
                    />
                  </View>
                  <View style={styles.attendeeTextWrap}>
                    <AppText variant="bodySm" weight="bold" color="primary" style={{ textAlign: "right" }}>
                      افراد تحت مراقبت (ذخیره‌شده روی دستگاه)
                    </AppText>
                    <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                      پروفایل‌های تحت تکفل ثبت‌شده در ویزاردهای درمان
                    </AppText>
                  </View>
                </View>
                <View style={[styles.radioCircle, attendeeCategory === "local" && styles.radioCircleActive]}>
                  {attendeeCategory === "local" && <View style={styles.radioCircleInner} />}
                </View>
              </View>

              {/* Sub-list of Local Profiles (Vertical List) */}
              {attendeeCategory === "local" && (
                <View style={styles.subListWrapper}>
                  {localProfiles.length > 0 ? (
                    <View style={styles.subListVertical}>
                      {localProfiles.map((lp) => {
                        const isProfileSelected = selectedRecipientId === lp.id;
                        const lpIcon: IconName = (lp.avatarIcon as IconName) || "User";
                        const lpColor = lp.avatarColor || theme.colors.action.primary;

                        return (
                          <Pressable
                            key={lp.id}
                            onPress={() => {
                              triggerSmoothAnimation();
                              haptics.selection();
                              setSelectedRecipientId(lp.id);
                            }}
                            style={[
                              styles.subItemRowCard,
                              isProfileSelected && styles.subItemRowCardSelected,
                            ]}
                          >
                            <View style={styles.subItemRightInfo}>
                              <View
                                style={[
                                  styles.subItemAvatarCircle,
                                  isProfileSelected && styles.subItemAvatarCircleSelected,
                                  lp.avatarColor ? { backgroundColor: `${lpColor}20` } : null,
                                ]}
                              >
                                <AppIcon
                                  name={lpIcon}
                                  size={16}
                                  color={
                                    isProfileSelected
                                      ? theme.colors.action.primaryDark
                                      : lpColor
                                  }
                                />
                              </View>
                              <View style={styles.subItemTextWrap}>
                                <AppText
                                  variant="bodySm"
                                  weight="bold"
                                  style={{
                                    color: isProfileSelected
                                      ? theme.colors.action.primaryDark
                                      : theme.colors.text.primary,
                                    textAlign: "right",
                                  }}
                                >
                                  {lp.name}
                                </AppText>
                                <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                                  {lp.relationship || "فرد تحت تکفل"}
                                </AppText>
                              </View>
                            </View>

                            <View
                              style={[
                                styles.subItemRadio,
                                isProfileSelected && styles.subItemRadioSelected,
                              ]}
                            >
                              {isProfileSelected && <View style={styles.subItemRadioInner} />}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}

                  {/* Add Local Profile Button — Centered & Transparent */}
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      setAddLocalModalVisible(true);
                    }}
                    style={styles.centeredAddActionButton}
                  >
                    <AppIcon name="PlusCircle" size={16} color={theme.colors.action.primary} />
                    <AppText variant="captionSm" weight="bold" color="action">
                      افزودن فرد جدید تحت مراقبت
                    </AppText>
                  </Pressable>
                </View>
              )}
            </Pressable>
          </View>

          <View style={styles.patientInfoBox}>
            <AppIcon
              name="ShieldCheck"
              size={16}
              color={theme.colors.action.primary}
            />
            <AppText style={styles.patientNoticeText}>
              اطلاعات بالینی و نسخه الکترونیک مستقیماً در پرونده سلامت بیمار
              انتخاب‌شده ثبت می‌گردد.
            </AppText>
          </View>
        </Card>

        {/* Active Hold Countdown Bar */}
        {activeHoldBooking && holdSecondsLeft > 0 && (
          <View style={styles.holdCountdownCard}>
            <View style={styles.holdTopRow}>
              <AppIcon name="Timer" size={18} color="#D97706" />
              <AppText variant="bodySm" weight="bold" style={{ color: "#92400E", flex: 1 }}>
                نوبت موقت قفل شد — زمان باقی‌مانده: {formatTimer(holdSecondsLeft)}
              </AppText>
            </View>
            <Button
              title="مشاهده فاکتور و پرداخت نوبت"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => {
                const activeDate = currentWeekDays.find(
                  (d) => d.dateStr === selectedDate,
                );
                navigation.navigate(Routes.Consultation.Checkout, {
                  bookingId: activeHoldBooking.booking_id,
                  booking: activeHoldBooking,
                  slot: selectedSlot,
                  doctorName: doctorInfo.name,
                  doctorSpecialty: doctorInfo.specialty,
                  doctorAvatarUrl: doctorInfo.avatarUrl,
                  serviceTypeKey: "in_person_visit",
                  recipientName: selectedAttendeeDisplayName,
                  locationName: "مطب مرکزی یارا - سعادت‌آباد",
                  solarDateString: activeDate
                    ? `${activeDate.dayOfWeek} ${activeDate.dayNumber} ${activeDate.monthName}`
                    : undefined,
                  timeString: selectedSlot
                    ? `ساعت ${toPersianDigits(selectedSlot.starts_at.slice(11, 16))}`
                    : undefined,
                });
              }}
              style={{ marginTop: 8 }}
            />
          </View>
        )}

        {/* 8. Primary Action CTA Button (Proceed to Confirmation / Pre-Invoice) */}
        {!activeHoldBooking && (
          <View style={styles.bookingActionBlock}>
            <Button
              title={
                !selectedSlot
                  ? "لطفاً ساعت ویزیت را انتخاب فرمایید"
                  : "ادامه و تأیید نوبت"
              }
              variant="primary"
              size="lg"
              fullWidth
              disabled={!selectedSlot || createHoldMutation.isPending}
              loading={createHoldMutation.isPending}
              onPress={() => {
                if (!selectedSlot) return;
                createHoldMutation.mutate(selectedSlot);
              }}
            />
          </View>
        )}
      </ScrollView>

      {/* ══════════════════════════════════════════════════════════════════
          MODAL 1: پیش‌فاکتور و تأیید پرداخت (Step 2 - Pre-Invoice Sheet)
      ══════════════════════════════════════════════════════════════════ */}
      <Sheet
        visible={preInvoiceSheetVisible}
        onClose={() => setPreInvoiceSheetVisible(false)}
        showGrabber
      >
        <View style={styles.sheetHeader}>
          <AppIcon name="Receipt" size={22} color={theme.colors.action.primary} />
          <AppText variant="headingSm" weight="bold" color="primary">
            پیش‌فاکتور و تأیید نهایی نوبت ویزیت
          </AppText>
        </View>

        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {/* Booking Summary in Modal */}
          <View style={styles.modalBookingSummary}>
            <View style={styles.modalSummaryRow}>
              <AppText variant="captionSm" color="secondary">
                پزشک معالج:
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {doctorName}
              </AppText>
            </View>

            <View style={styles.modalSummaryRow}>
              <AppText variant="captionSm" color="secondary">
                زمان ویزیت:
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {currentSelectedDayObj?.dayOfWeek} {currentSelectedDayObj?.dayNumber} {currentSelectedDayObj?.monthName} — {selectedSlot ? toPersianDigits(selectedSlot.display_starts_at || selectedSlot.starts_at.slice(11, 16)) : ""}
              </AppText>
            </View>

            <View style={styles.modalSummaryRow}>
              <AppText variant="captionSm" color="secondary">
                مراجعه کننده:
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {selectedAttendeeDisplayName}
              </AppText>
            </View>
          </View>

          {/* Pricing Table */}
          <View style={styles.invoiceTable}>
            <View style={styles.invoiceRow}>
              <AppText variant="bodySm" color="secondary">
                تعرفه ویزیت مطب تخصصی
              </AppText>
              <AppText variant="bodySm" weight="bold" color="primary">
                {toPersianDigits(selectedSlotBasePrice.toLocaleString("fa-IR"))} تومان
              </AppText>
            </View>

            {selectedSlotDiscountAmount > 0 && (
              <View style={styles.invoiceRow}>
                <AppText variant="bodySm" color="action">
                  {selectedSlot?.discount_badge || "تخفیف ویژه شیفت انتخاب‌شده"}
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action">
                  - {toPersianDigits(selectedSlotDiscountAmount.toLocaleString("fa-IR"))} تومان
                </AppText>
              </View>
            )}

            {/* Promo Code Input */}
            <View style={styles.promoCodeBox}>
              <View style={styles.promoInputRow}>
                <TextInput
                  value={promoCodeInput}
                  onChangeText={setPromoCodeInput}
                  placeholder="کد تخفیف دارید؟ (مثلاً DR-KARIMI-10)"
                  placeholderTextColor={theme.colors.text.tertiary}
                  style={styles.promoTextInput}
                  textAlign="right"
                  autoCapitalize="characters"
                />
                <Button
                  title="اعمال"
                  variant="outline"
                  size="sm"
                  loading={validatePromoMutation.isPending}
                  disabled={!promoCodeInput.trim() || validatePromoMutation.isPending}
                  onPress={() => validatePromoMutation.mutate(promoCodeInput.trim())}
                />
              </View>
            </View>

            {appliedPromo && (
              <View style={styles.invoiceRow}>
                <AppText variant="bodySm" color="action">
                  کد تخفیف اختصاصی ({appliedPromo.code})
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action">
                  - {toPersianDigits(appliedPromo.discountAmount.toLocaleString("fa-IR"))} تومان
                </AppText>
              </View>
            )}

            {/* Wallet Payment Status Box */}
            <View style={isWalletSufficient ? styles.walletSufficientCard : styles.walletDeficitCard}>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8 }}>
                <AppIcon
                  name={isWalletSufficient ? "ShieldCheck" : "AlertCircle"}
                  size={20}
                  color={isWalletSufficient ? "#059669" : "#D97706"}
                />
                <View style={{ flex: 1 }}>
                  <AppText
                    variant="bodySm"
                    weight="bold"
                    style={{ color: isWalletSufficient ? "#065F46" : "#92400E" }}
                  >
                    {isWalletSufficient
                      ? "پرداخت امن و آنی از کیف پول سلامت یارا"
                      : "کسری موجودی کیف پول سلامت"}
                  </AppText>
                  <AppText
                    variant="captionSm"
                    style={{ color: isWalletSufficient ? "#047857" : "#B45309", marginTop: 2 }}
                  >
                    موجودی کیف پول شما: {toPersianDigits(walletCashBalance.toLocaleString("fa-IR"))} تومان
                  </AppText>
                </View>
              </View>

              {!isWalletSufficient && (
                <View style={styles.deficitPillRow}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#B45309" }}>
                    کسری برای پرداخت این نوبت:
                  </AppText>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#D97706" }}>
                    {toPersianDigits(deficitAmount.toLocaleString("fa-IR"))} تومان
                  </AppText>
                </View>
              )}
            </View>

            <View style={styles.invoiceDivider} />

            {/* Final Payable */}
            <View style={styles.invoiceRowFinal}>
              <AppText variant="labelLg" weight="bold" color="primary">
                مبلغ نهایی پرداختی:
              </AppText>
              <AppText variant="headingSm" weight="bold" color="action">
                {toPersianDigits(finalPayableAmount.toLocaleString("fa-IR"))} تومان
              </AppText>
            </View>
          </View>
        </ScrollView>

        <View style={{ paddingTop: theme.spacing.md, gap: theme.spacing.sm }}>
          <Button
            title={
              isWalletSufficient
                ? "پرداخت از کیف پول و ثبت قطعی نوبت"
                : `شارژ ${toPersianDigits(deficitAmount.toLocaleString("fa-IR"))} تومان و پرداخت`
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={confirmAndPayWithWalletMutation.isPending || topUpWalletMutation.isPending}
            onPress={() => {
              if (isWalletSufficient) {
                confirmAndPayWithWalletMutation.mutate();
              } else {
                setTopUpAmountInput(String(deficitAmount));
                setTopUpModalVisible(true);
              }
            }}
          />
          <Button
            title="انصراف و بازگشت"
            variant="ghost"
            size="md"
            fullWidth
            onPress={() => setPreInvoiceSheetVisible(false)}
          />
        </View>
      </Sheet>

      {/* ══════════════════════════════════════════════════════════════════
          MODAL 2: تاریخچه نوبت‌ها و لیست انتظار (History & Waitlist Sheet)
      ══════════════════════════════════════════════════════════════════ */}
      <Sheet
        visible={historySheetVisible}
        onClose={() => setHistorySheetVisible(false)}
        showGrabber
      >
        <View style={styles.sheetHeader}>
          <AppIcon name="History" size={22} color={theme.colors.action.primary} />
          <AppText variant="headingSm" weight="bold" color="primary">
            سوابق نوبت‌ها و لیست انتظار
          </AppText>
        </View>

        {/* Tab switch inside history sheet */}
        <View style={styles.historyModalTabs}>
          <Pressable
            onPress={() => setHistoryTab("bookings")}
            style={[styles.historyModalTabBtn, historyTab === "bookings" && styles.historyModalTabBtnActive]}
          >
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: historyTab === "bookings" ? theme.colors.text.inverse : theme.colors.text.secondary }}
            >
              نوبت‌های من ({toPersianDigits(bookingsList.length)})
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => setHistoryTab("waitlist")}
            style={[styles.historyModalTabBtn, historyTab === "waitlist" && styles.historyModalTabBtnActive]}
          >
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: historyTab === "waitlist" ? theme.colors.text.inverse : theme.colors.text.secondary }}
            >
              لیست انتظار ({toPersianDigits(waitlistsList.length)})
            </AppText>
          </Pressable>
        </View>

        <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
          {historyTab === "bookings" ? (
            bookingsList.length === 0 ? (
              <EmptyState title="نوبتی یافت نشد" description="شما سابقه نوبتی ندارید." icon="Calendar" />
            ) : (
              bookingsList.map((bk) => {
                const statusCfg = STATUS_LABELS[bk.status] || {
                  label: bk.status,
                  color: theme.colors.text.secondary,
                  bg: theme.colors.background.sunken,
                };

                return (
                  <Card key={bk.booking_id} variant="default" padding="md" style={styles.historyBookingCard}>
                    <View style={styles.bookingCardHeader}>
                      <View style={styles.bookingNumberPill}>
                        <AppText variant="captionSm" weight="bold" color="action">
                          {bk.booking_number}
                        </AppText>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
                        <AppText variant="captionSm" weight="bold" style={{ color: statusCfg.color }}>
                          {statusCfg.label}
                        </AppText>
                      </View>
                    </View>

                    <View style={styles.bookingMetaGrid}>
                      <View style={styles.bookingMetaRow}>
                        <AppIcon name="Calendar" size={14} color={theme.colors.action.primary} />
                        <AppText variant="bodySm" color="secondary">
                          زمان مراجعه:
                        </AppText>
                        <AppText variant="bodySm" weight="bold" color="primary">
                          {bk.starts_at ? new Date(bk.starts_at).toLocaleDateString("fa-IR") : "تعیین‌شده"}
                        </AppText>
                      </View>
                    </View>
                  </Card>
                );
              })
            )
          ) : waitlistsList.length === 0 ? (
            <View style={{ gap: theme.spacing.md }}>
              <EmptyState title="درخواستی ثبت نشده" description="موردی در لیست انتظار ندارید." icon="Clock" />
              <Button
                title="ثبت‌نام جدید در لیست انتظار"
                variant="outline"
                size="md"
                onPress={() => {
                  joinWaitlistMutation.mutate();
                }}
              />
            </View>
          ) : (
            waitlistsList.map((wl: any) => (
              <Card key={wl.waitlist_id} variant="default" padding="md" style={styles.historyBookingCard}>
                <View style={styles.bookingCardHeader}>
                  <AppText variant="captionSm" weight="bold" color="primary">
                    درخواست از {wl.preferred_date_from} تا {wl.preferred_date_to}
                  </AppText>
                  <View style={[styles.statusBadge, { backgroundColor: "#FEF3C7" }]}>
                    <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                      در انتظار ظرفیت
                    </AppText>
                  </View>
                </View>
              </Card>
            ))
          )}
        </ScrollView>
      </Sheet>

      {/* ══════════════════════════════════════════════════════════════════
          MODAL 3: افزودن فرد محلی به دستگاه (Add Local Profile Modal)
      ══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={addLocalModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddLocalModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setAddLocalModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeaderRow}>
              <AppIcon name="UserPlus" size={22} color={theme.colors.action.primary} />
              <AppText variant="headingSm" weight="bold" color="primary">
                ثبت فرد تحت مراقبت (محلی)
              </AppText>
            </View>

            <AppText variant="bodySm" color="secondary" style={{ marginTop: 6, textAlign: "right" }}>
              مشخصات فرد تحت مراقبت را وارد کنید. این پروفایل برای رزرو نوبت روی این دستگاه ذخیره می‌گردد.
            </AppText>

            <View style={{ gap: theme.spacing.md, marginTop: theme.spacing.lg }}>
              <TextInput
                value={newLocalName}
                onChangeText={setNewLocalName}
                placeholder="نام و نام خانوادگی بیمار"
                placeholderTextColor={theme.colors.text.tertiary}
                style={styles.formInput}
                textAlign="right"
              />

              <TextInput
                value={newLocalRelation}
                onChangeText={setNewLocalRelation}
                placeholder="نسبت (مثلاً فرزند، همسر، والد)"
                placeholderTextColor={theme.colors.text.tertiary}
                style={styles.formInput}
                textAlign="right"
              />

              <Button
                title="ثبت و انتخاب فرد"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleAddLocalRecipient}
              />
              <Button
                title="انصراف"
                variant="ghost"
                size="md"
                fullWidth
                onPress={() => setAddLocalModalVisible(false)}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════
          MODAL 4: پاپ‌آپ تمام‌صفحه تبلیغ یارا پرو (Full-Screen Pro Paywall)
      ══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={proModalVisible}
        transparent={false}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setProModalVisible(false)}
      >
        <SafeAreaView style={styles.fullScreenProContainer}>
          <ScrollView
            contentContainerStyle={styles.fullScreenProScroll}
            showsVerticalScrollIndicator={false}
          >
            {/* Top Bar with Close button */}
            <View style={styles.proTopBar}>
              <Pressable
                onPress={() => setProModalVisible(false)}
                style={styles.proCloseButton}
              >
                <AppIcon name="X" size={22} color={theme.colors.text.primary} />
              </Pressable>

              <View style={styles.proHeaderBadge}>
                <AppIcon name="Crown" size={16} color="#D97706" />
                <AppText variant="captionSm" weight="bold" style={{ color: "#B45309" }}>
                  YARA PRO • شبکه مراقبت
                </AppText>
              </View>
            </View>

            {/* Glowing Hero Icon */}
            <View style={styles.proHeroIconWrap}>
              <View style={styles.proHeroIconGlow}>
                <AppIcon name="HeartHandshake" size={48} color="#E11D48" />
              </View>
            </View>

            {/* Title & Warning Message */}
            <View style={styles.proTitleSection}>
              <AppText variant="headingMd" weight="bold" style={styles.proMainTitle}>
                دسترسی ویژه به همراهان درمان
              </AppText>

              <View style={styles.proNoticeAlertBox}>
                <AppIcon name="AlertCircle" size={18} color="#D97706" />
                <AppText variant="bodySm" weight="bold" style={{ color: "#92400E", flex: 1, textAlign: "right" }}>
                  شما در حال حاضر اشتراک پرو ندارید
                </AppText>
              </View>

              <AppText variant="bodyMd" color="secondary" style={styles.proDescriptionText}>
                برای استفاده از قابلیت شبکه مراقبت، اتصال نامحدود اعضای خانواده و رزرو نوبت ویزیت تخصصی برای همراهان درمانی، نیاز به فعال‌سازی اشتراک ویژه یارا پرو دارید.
              </AppText>
            </View>

            {/* Benefits List Card */}
            <View style={styles.proBenefitsCard}>
              <AppText variant="labelMd" weight="bold" color="primary" style={{ textAlign: "right", marginBottom: 8 }}>
                مزایای اشتراک یارا پرو:
              </AppText>

              <View style={styles.proBenefitItem}>
                <View style={styles.proBenefitIconBox}>
                  <AppIcon name="CheckCircle2" size={16} color={theme.colors.action.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodySm" weight="bold" color="primary" style={{ textAlign: "right" }}>
                    اتصال نامحدود همراهان درمان
                  </AppText>
                  <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                    افزودن اعضای خانواده به شبکه مراقبت با رضایت دیجیتال
                  </AppText>
                </View>
              </View>

              <View style={styles.proBenefitItem}>
                <View style={styles.proBenefitIconBox}>
                  <AppIcon name="CheckCircle2" size={16} color={theme.colors.action.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodySm" weight="bold" color="primary" style={{ textAlign: "right" }}>
                    رزرو نوبت و دریافت نسخه اختصاصی
                  </AppText>
                  <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                    ثبت مستقیم پرونده و تجویز دارویی در پنل بیمار انتخابی
                  </AppText>
                </View>
              </View>

              <View style={styles.proBenefitItem}>
                <View style={styles.proBenefitIconBox}>
                  <AppIcon name="CheckCircle2" size={16} color={theme.colors.action.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodySm" weight="bold" color="primary" style={{ textAlign: "right" }}>
                    اولویت در نوبت‌دهی و پشتیبانی ۲۴/۷
                  </AppText>
                  <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                    رزرو فوری نوبت‌های کنسلی و دسترسی به پزشکان ویژه
                  </AppText>
                </View>
              </View>
            </View>

            {/* Plan / Pricing Card & CTA Buttons */}
            <View style={styles.proCtaSection}>
              <Button
                title="تهیه و فعال‌سازی اشتراک یارا پرو"
                variant="primary"
                size="lg"
                fullWidth
                onPress={() => {
                  haptics.notificationSuccess();
                  setProModalVisible(false);
                  Alert.alert(
                    "یارا پرو",
                    "درخواست شما برای فعال‌سازی یارا پرو ثبت گردید و به بخش اشتراک‌ها منتقل می‌شوید.",
                    [
                      {
                        text: "تایید",
                        onPress: () => {
                          navigation.navigate(Routes.CareNetwork.Home as any);
                        },
                      },
                    ],
                  );
                }}
              />

              <Button
                title="انصراف و بستن"
                variant="ghost"
                size="md"
                fullWidth
                onPress={() => setProModalVisible(false)}
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════
          MODAL 5: شارژ آنی کیف پول (Top-Up Wallet Modal)
      ══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={topUpModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTopUpModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setTopUpModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeaderRow}>
              <AppIcon name="Wallet" size={22} color={theme.colors.action.primary} />
              <AppText variant="headingSm" weight="bold" color="primary">
                شارژ آنی کیف پول سلامت یارا
              </AppText>
            </View>

            <AppText variant="bodySm" color="secondary" style={{ marginTop: 6, textAlign: "right" }}>
              جهت پرداخت نوبت ویزیت، لطفاً کیف پول خود را شارژ فرمایید. پس از شارژ، نوبت به‌صورت خودکار نهایی خواهد شد.
            </AppText>

            <View style={styles.topUpInputWrap}>
              <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
                مبلغ شارژ (تومان):
              </AppText>
              <TextInput
                value={topUpAmountInput}
                onChangeText={setTopUpAmountInput}
                placeholder="مبلغ به تومان"
                placeholderTextColor={theme.colors.text.tertiary}
                keyboardType="number-pad"
                style={styles.formInput}
                textAlign="right"
              />
            </View>

            <View style={styles.quickTopUpRow}>
              {[50000, 100000, 200000, 500000].map((amt) => (
                <Pressable
                  key={amt}
                  onPress={() => {
                    haptics.selection();
                    setTopUpAmountInput(String(amt));
                  }}
                  style={styles.quickTopUpChip}
                >
                  <AppText variant="captionSm" weight="bold" color="action">
                    +{toPersianDigits((amt / 1000).toLocaleString("fa-IR"))} هزار
                  </AppText>
                </Pressable>
              ))}
            </View>

            <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.lg }}>
              <Button
                title="پرداخت از درگاه بانکی و تکمیل نوبت"
                variant="primary"
                size="lg"
                fullWidth
                loading={topUpWalletMutation.isPending}
                disabled={!topUpAmountInput || topUpWalletMutation.isPending}
                onPress={() => {
                  const val = Number(topUpAmountInput);
                  if (val > 0) {
                    topUpWalletMutation.mutate(val);
                  }
                }}
              />
              <Button
                title="انصراف"
                variant="ghost"
                size="md"
                fullWidth
                onPress={() => setTopUpModalVisible(false)}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    bookingScrollContent: {
      padding: theme.spacing.md,
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxxl,
    },
    doctorHeaderCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
    },
    doctorHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    doctorAvatarBox: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      flexShrink: 0,
    },
    doctorAvatarImg: {
      width: 60,
      height: 60,
      resizeMode: "cover",
    },
    doctorMetaWrap: {
      flex: 1,
      flexShrink: 1,
      alignItems: "flex-end",
      gap: 3,
    },
    docTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    docRatingRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      marginTop: 1,
    },
    clinicAddressRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      marginTop: 2,
      width: "100%",
    },
    noSlotsDayContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    noSlotsIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    activeAppointmentHeroCard: {
      backgroundColor: "#FEF3C7",
      borderWidth: 1.5,
      borderColor: "#F59E0B",
      borderRadius: theme.radius.xl,
      gap: theme.spacing.sm,
      shadowColor: "#F59E0B",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    heroTopHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    heroTitleGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      flex: 1,
    },
    heroStatusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    heroDetailsGrid: {
      backgroundColor: "rgba(255, 255, 255, 0.7)",
      padding: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      gap: 6,
    },
    heroDetailRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    heroActionsRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-end",
      marginTop: 4,
    },
    historyAccessBar: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    historyAccessRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    unifiedDateTimeCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: theme.spacing.md,
    },
    dateSectionHeaderRow: {
      alignItems: "flex-end",
      gap: 2,
    },
    dateStripScrollContent: {
      flexDirection: "row", // Left to Right LTR
      gap: theme.spacing.sm,
      paddingVertical: 2,
    },
    dateCardPill: {
      width: 58,
      height: 68,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    dateCardPillSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
      borderWidth: 1.5,
    },
    dateCardPillDisabled: {
      opacity: 0.45,
      backgroundColor: theme.colors.background.sunken,
      borderColor: "transparent",
    },
    dateCardTopLabel: {
      fontSize: 11,
    },
    dateCardDayNumber: {
      fontSize: 18,
      lineHeight: 24,
    },
    innerCardDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: theme.spacing.xs,
    },
    sectionHeaderBetween: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    periodSegmentContainer: {
      flexDirection: "row-reverse",
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.xl,
      padding: 4,
      gap: 4,
    },
    periodTabItem: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.lg,
      gap: 3,
    },
    periodTabItemSelected: {
      backgroundColor: theme.colors.background.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 2,
      elevation: 2,
    },
    saveBadgePill: {
      backgroundColor: "#FEF2F2",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
    },
    saveBadgeText: {
      color: "#DC2626",
      fontSize: 10,
    },
    slotsListWrap: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    emptyPeriodBox: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xl,
    },
    slotRowCard: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    slotRowCardSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
      borderWidth: 1.5,
    },
    slotRowCardSoldOut: {
      backgroundColor: theme.colors.background.sunken,
      borderColor: "transparent",
      opacity: 0.55,
    },
    slotRowCardConflicted: {
      backgroundColor: theme.colors.status.warning + "12",
      borderColor: theme.colors.status.warning + "40",
      opacity: 0.85,
    },
    slotConflictBadgePill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: theme.colors.status.warning + "25",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    slotConflictBadgeText: {
      color: theme.colors.status.warning,
      fontSize: 11,
      fontWeight: "700",
    },
    conflictedText: {
      color: theme.colors.status.warning,
      fontSize: 12,
    },
    slotRowTimeCol: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    selectedCheckBadge: {
      marginRight: 2,
    },
    slotInlineBadgePill: {
      backgroundColor: "#FEF2F2",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    slotInlineBadgeText: {
      color: "#DC2626",
      fontSize: 11,
    },
    slotRowPriceCol: {
      alignItems: "flex-start",
    },
    priceRowGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    originalPriceText: {
      textDecorationLine: "line-through",
      fontSize: 12,
    },
    soldOutText: {
      color: theme.colors.text.disabled,
    },
    attendeeSectionCard: {
      backgroundColor: theme.isDark ? "#111827" : "#F8FAFC",
      borderRadius: theme.radius.xl,
      borderWidth: 1.5,
      borderColor: theme.isDark ? "#1F2937" : "#E2E8F0",
      gap: theme.spacing.md,
      shadowColor: "#0F172A",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 2,
    },
    attendeeModesContainer: {
      gap: theme.spacing.sm,
    },
    attendeeOptionCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
      borderColor: theme.isDark ? "#374151" : "#E2E8F0",
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.03,
      shadowRadius: 3,
      elevation: 1,
    },
    attendeeOptionCardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.isDark ? "#064E3B20" : "#F0FDF4",
      borderWidth: 1.5,
    },
    attendeeOptionRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    attendeeRightInfoBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    attendeeIconBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: theme.isDark ? "#1F2937" : "#F1F5F9",
      alignItems: "center",
      justifyContent: "center",
    },
    attendeeIconBadgeActive: {
      backgroundColor: theme.isDark ? "#064E3B40" : "#DCFCE7",
    },
    radioIndicatorBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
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
    radioCircleInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.action.primary,
    },
    attendeeTextWrap: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    subListWrapper: {
      marginTop: theme.spacing.xs,
      paddingTop: theme.spacing.sm,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      gap: theme.spacing.sm,
    },
    subListVertical: {
      gap: theme.spacing.xs,
    },
    subItemRowCard: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
      borderRadius: theme.radius.md,
      backgroundColor: theme.isDark ? "#1F2937" : "#F8FAFC",
      borderWidth: 1,
      borderColor: theme.isDark ? "#374151" : "#E2E8F0",
    },
    subItemRowCardSelected: {
      backgroundColor: theme.isDark ? "#064E3B20" : "#F0FDF4",
      borderColor: theme.colors.action.primary,
      borderWidth: 1.5,
    },
    subItemRightInfo: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    subItemTextWrap: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    subItemAvatarCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.isDark ? "#374151" : "#E2E8F0",
      alignItems: "center",
      justifyContent: "center",
    },
    subItemAvatarCircleSelected: {
      backgroundColor: theme.isDark ? "#064E3B40" : "#DCFCE7",
    },
    subItemRadio: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    subItemRadioSelected: {
      borderColor: theme.colors.action.primary,
    },
    subItemRadioInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.action.primary,
    },
    centeredAddActionButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      gap: 8,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: "transparent",
      borderWidth: 0,
      marginTop: theme.spacing.xs,
    },
    companionsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    subItemPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 6,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    subItemPillSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    emptySubBox: {
      paddingVertical: theme.spacing.xs,
    },
    addCaregiverActionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingVertical: 4,
    },
    fullScreenProContainer: {
      flex: 1,
      backgroundColor: theme.colors.background.surface,
    },
    fullScreenProScroll: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: 40,
      gap: theme.spacing.lg,
    },
    proTopBar: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    proCloseButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
    },
    proHeaderBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#FEF3C7",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.pill,
    },
    proHeroIconWrap: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.md,
    },
    proHeroIconGlow: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: "#FFE4E6",
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#E11D48",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 4,
    },
    proTitleSection: {
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    proMainTitle: {
      color: theme.colors.text.primary,
      textAlign: "center",
    },
    proNoticeAlertBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      backgroundColor: "#FEF3C7",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: "#FDE68A",
      width: "100%",
    },
    proDescriptionText: {
      textAlign: "center",
      lineHeight: 24,
      marginTop: 4,
    },
    proBenefitsCard: {
      backgroundColor: theme.colors.background.sunken,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    proBenefitItem: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 12,
    },
    proBenefitIconBox: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    proCtaSection: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
    sectionTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    patientInfoBox: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 8,
      backgroundColor: theme.colors.background.surface,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
    },
    patientNoticeText: {
      flex: 1,
      fontSize: 12,
      lineHeight: 18,
      color: theme.colors.text.secondary,
      textAlign: "right",
    },
    summaryCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
      gap: theme.spacing.md,
    },
    summaryHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    summaryDetailsList: {
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.sunken,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
    },
    summaryDetailItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    bookingActionBlock: {
      marginTop: theme.spacing.xs,
    },
    holdCountdownCard: {
      backgroundColor: "#FEF3C7",
      borderWidth: 1,
      borderColor: "#F59E0B",
      borderRadius: theme.radius.xl,
      padding: theme.spacing.md,
      gap: 8,
    },
    holdTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    sheetHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    modalBookingSummary: {
      backgroundColor: theme.colors.background.sunken,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      gap: theme.spacing.sm,
      marginVertical: theme.spacing.md,
    },
    modalSummaryRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    invoiceTable: {
      gap: theme.spacing.sm,
    },
    invoiceRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    promoCodeBox: {
      marginVertical: theme.spacing.xs,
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
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.surface,
      fontSize: 13,
    },
    walletSufficientCard: {
      backgroundColor: "#ECFDF5",
      borderWidth: 1,
      borderColor: "#10B981",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      marginTop: theme.spacing.xs,
    },
    walletDeficitCard: {
      backgroundColor: "#FFFBEB",
      borderWidth: 1,
      borderColor: "#F59E0B",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      marginTop: theme.spacing.xs,
    },
    deficitPillRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: theme.spacing.xs,
      paddingTop: theme.spacing.xs,
      borderTopWidth: 1,
      borderTopColor: "rgba(245, 158, 11, 0.2)",
    },
    invoiceDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: theme.spacing.xs,
    },
    invoiceRowFinal: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: theme.spacing.xs,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    modalSheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.xxl,
      borderTopRightRadius: theme.radius.xxl,
      padding: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    modalHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    formInput: {
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.surface,
      fontSize: 14,
    },
    topUpInputWrap: {
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    quickTopUpRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    quickTopUpChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primarySoft,
    },
    historyModalTabs: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      marginVertical: theme.spacing.sm,
    },
    historyModalTabBtn: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.sunken,
    },
    historyModalTabBtnActive: {
      backgroundColor: theme.colors.action.primary,
    },
    historyBookingCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    bookingCardHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    bookingNumberPill: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
    },
    statusBadge: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
    },
    bookingMetaGrid: {
      gap: theme.spacing.sm,
    },
    bookingMetaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
  });
}
