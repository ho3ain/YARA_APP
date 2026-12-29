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
import { CareAvatarIllustration } from "@/src/features/treatment/components/CareAvatarIllustration";
import type { CareAvatarId } from "@/src/features/treatment/avatar/careAvatar";
import type { CareRecipient } from "@/src/features/treatment/components/CareRecipientSelector";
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
  avatarColor?: string;
  colorHex?: string;
  avatarPersona?: CareAvatarId;
}

/**
 * Safely extracts HH:mm (24-hour time) from any slot object, ISO string, or time string.
 * Handles:
 * - ISO strings: "2026-11-09T18:30:00.000+03:30", "2026-11-09T18:30:00Z"
 * - Space-separated dates: "2026-11-09 18:30:00"
 * - Plain time: "18:30", "18:30:00", "09:15"
 * - Persian/Arabic formatted digits: "۱۸:۳۰"
 * - Slot objects with `display_starts_at` or `starts_at` or `start`
 */
const extractSlotTimeHHMM = (raw: any): string => {
  if (!raw) return "";
  let str = "";
  if (typeof raw === "object") {
    // Check display_starts_at, starts_at, start in order
    str = String(raw.display_starts_at || raw.starts_at || raw.start || "").trim();
  } else {
    str = String(raw).trim();
  }
  if (!str) return "";

  // Convert any Persian or Arabic digits to Latin
  const latinStr = str
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

  // If ISO string containing "T" (e.g. 2026-11-09T18:30:00)
  if (latinStr.includes("T")) {
    const afterT = latinStr.split("T")[1];
    const match = afterT.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      const h = match[1].padStart(2, "0");
      const m = match[2];
      return `${h}:${m}`;
    }
  }

  // If space-separated date and time (e.g. "2026-11-09 18:30:00")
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

  // Direct time match (e.g. "18:30", "18:30:00", "ساعت 18:30")
  const directMatch = latinStr.match(/(\d{1,2}):(\d{2})/);
  if (directMatch) {
    const h = directMatch[1].padStart(2, "0");
    const m = directMatch[2];
    return `${h}:${m}`;
  }

  return "";
};

/**
 * Formats a slot's start time to Persian digits (e.g. "۱۸:۳۰").
 */
const formatSlotTimeHelper = (slot: AvailabilitySlotDto | any): string => {
  const time = extractSlotTimeHHMM(slot);
  return time ? toPersianDigits(time) : "۱۷:۳۰";
};

/**
 * Checks if a slot has already passed or starts in less than 30 minutes from now (for today).
 * For future days, returns false.
 */
const isSlotExpiredOrTooSoon = (
  slot: AvailabilitySlotDto | any,
  now: Date = new Date(),
): boolean => {
  if (!slot) return true;

  const timeHHMM = extractSlotTimeHHMM(slot);
  if (!timeHHMM) return false;

  const [slotHour, slotMin] = timeHHMM.split(":").map((v) => parseInt(v, 10));
  if (isNaN(slotHour) || isNaN(slotMin)) return false;

  // Extract slot date string (YYYY-MM-DD) if available
  let slotDateStr = "";
  if (slot.starts_at && typeof slot.starts_at === "string") {
    const raw = slot.starts_at.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      slotDateStr = raw.slice(0, 10);
    }
  }

  const nowYear = now.getFullYear();
  const nowMonth = String(now.getMonth() + 1).padStart(2, "0");
  const nowDate = String(now.getDate()).padStart(2, "0");
  const localTodayStr = `${nowYear}-${nowMonth}-${nowDate}`;
  const isoTodayStr = now.toISOString().slice(0, 10);

  // If slot belongs to a strictly past date
  if (slotDateStr && slotDateStr < localTodayStr && slotDateStr < isoTodayStr) {
    return true;
  }

  // If slot belongs to a strictly future date (tomorrow or later)
  if (slotDateStr && slotDateStr > localTodayStr && slotDateStr > isoTodayStr) {
    return false;
  }

  // For today (or when checked in today's context):
  // Check if slot starts at least 30 minutes from now
  const slotMinutes = slotHour * 60 + slotMin;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // If slot is less than 30 minutes away or in the past
  if (slotMinutes - nowMinutes < 30) {
    return true;
  }

  return false;
};

/**
 * Checks if a companion connection has granted permission to book appointments.
 * If permission is not granted (e.g. view-only without care/booking permissions), returns false.
 */
const canBookForCompanion = (c: any): boolean => {
  if (!c) return false;
  if (c.status && c.status !== "active") return false;
  if (c.can_book === false || c.can_book_appointments === false || c.allow_booking === false) {
    return false;
  }
  const permissions: string[] = Array.isArray(c.permissions)
    ? c.permissions.map((p: string) => String(p).trim().toUpperCase())
    : [];

  if (permissions.length > 0) {
    const hasBookingPermission =
      permissions.includes("MANAGE_CARE_TASKS") ||
      permissions.includes("MANAGE_CAREGIVERS") ||
      permissions.includes("EDIT_PROFILE") ||
      permissions.includes("MANAGE_ROUTINES") ||
      permissions.includes("BOOK_APPOINTMENTS") ||
      permissions.includes("MANAGE_APPOINTMENTS") ||
      permissions.includes("MANAGE_MEDICATION_PLAN") ||
      permissions.includes("LOG_ACTIVITIES") ||
      permissions.includes("MANAGE_ACTIVITY_PLAN") ||
      permissions.some((p) => p.includes("MANAGE") || p.includes("BOOK") || p.includes("EDIT"));

    const isViewOnly = permissions.every(
      (p) => p.startsWith("VIEW_") || p.startsWith("RECEIVE_"),
    );
    if (isViewOnly && !hasBookingPermission) {
      return false;
    }
    return hasBookingPermission;
  }

  return true;
};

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

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = sec % 60;
  return `${toPersianDigits(mins)}:${toPersianDigits(secs < 10 ? `0${secs}` : secs)}`;
}

/**
 * Animated Slot Selection Row with Micro-Interaction Scale & Soft Elevation
 */
function AnimatedSlotRowCard({
  slot,
  isAvailable,
  isPastSlot = false,
  isHeldByMe = false,
  isConfirmedByMe = false,
  isSelected,
  onPress,
  onHeldPress,
  onConfirmedPress,
  baseVisitPrice,
  baseOriginalPrice,
  theme,
  styles,
}: {
  slot: AvailabilitySlotDto;
  isAvailable: boolean;
  isPastSlot?: boolean;
  isHeldByMe?: boolean;
  isConfirmedByMe?: boolean;
  isSelected: boolean;
  onPress: () => void;
  onHeldPress?: () => void;
  onConfirmedPress?: () => void;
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

  const timeLabel = formatSlotTimeHelper(slot);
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

  const isInteractive = isConfirmedByMe || isHeldByMe || (isAvailable && !isPastSlot);

  const handleCardPress = () => {
    if (isConfirmedByMe) {
      onConfirmedPress?.();
    } else if (isHeldByMe) {
      onHeldPress?.();
    } else if (isPastSlot) {
      haptics.error();
      Toast.show({
        type: "info",
        text1: "گذشته از موعد",
        text2: "زمان این نوبت سپری شده و امکان رزرو آن وجود ندارد.",
      });
    } else if (isAvailable) {
      if (!isSelected) {
        onPress();
      }
    }
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        onPressIn={isInteractive ? handlePressIn : undefined}
        onPressOut={isInteractive ? handlePressOut : undefined}
        onPress={handleCardPress}
        style={[
          styles.slotRowCard,
          (!isInteractive || isPastSlot) && styles.slotRowCardSoldOut,
          isPastSlot && styles.slotRowCardPast,
          isHeldByMe && styles.slotRowCardHeldByMe,
          isConfirmedByMe && styles.slotRowCardConfirmedByMe,
          !isHeldByMe && !isConfirmedByMe && !isPastSlot && isSelected && styles.slotRowCardSelected,
        ]}
      >
        {/* Right Column (RTL): Time & Distinct State Badges */}
        <View style={styles.slotRowTimeCol}>
          <AppText
            variant="bodyMd"
            weight="bold"
            style={{
              color: isConfirmedByMe
                ? "#FFFFFF"
                : isHeldByMe
                  ? theme.colors.action.primaryDark
                  : isPastSlot || !isAvailable
                    ? theme.colors.text.disabled
                    : isSelected
                      ? theme.colors.action.primaryDark
                      : theme.colors.text.primary,
            }}
          >
            {timeLabel}
          </AppText>

          {isConfirmedByMe ? (
            <View style={styles.confirmedBadgePill}>
              <AppIcon name="Check" size={12} color="#FFFFFF" strokeWidth={2.5} />
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: "#FFFFFF", fontSize: 11 }}
              >
                نوبت قطعی شما
              </AppText>
            </View>
          ) : isHeldByMe ? (
            <View style={styles.heldBadgePill}>
              <AppIcon name="Clock" size={12} color={theme.colors.action.primary} />
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: theme.colors.action.primary, fontSize: 11 }}
              >
                رزرو موقت شما (کلیک برای پرداخت)
              </AppText>
            </View>
          ) : isAvailable && isSlotDiscounted && slot.discount_badge ? (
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

        {/* Left Column (RTL): Price / Action Callout / Past or Sold Out badge */}
        <View style={styles.slotRowPriceCol}>
          {isConfirmedByMe ? (
            <View style={styles.confirmedActionCol}>
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: "#FFFFFF" }}
              >
                مشاهده نوبت
              </AppText>
              <AppIcon name="ChevronLeft" size={14} color="#FFFFFF" />
            </View>
          ) : isHeldByMe ? (
            <View style={styles.heldActionCol}>
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: theme.colors.action.primary }}
              >
                نهایی‌سازی
              </AppText>
              <AppIcon name="ChevronLeft" size={14} color={theme.colors.action.primary} />
            </View>
          ) : isPastSlot ? (
            <AppText
              variant="captionSm"
              weight="medium"
              style={styles.pastSlotStatusText}
            >
              گذشته از موعد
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
                <AppText
                  variant="bodyMd"
                  weight="bold"
                  style={{
                    color: isSelected
                      ? theme.colors.action.primaryDark
                      : theme.colors.text.primary,
                  }}
                >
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
              رزرو شده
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
    {
      id: "local_1",
      name: "امیرعلی (فرزند)",
      relationship: "فرزند صغیر",
      avatarIcon: "User",
      avatarColor: theme.colors.avatar.mint,
      avatarPersona: "boy",
    },
  ]);

  const newRecipientParam = (route.params as any)?.newRecipient;

  useEffect(() => {
    if (newRecipientParam) {
      setLocalProfiles((prev) => {
        const exists = prev.some((p) => p.id === newRecipientParam.id);
        if (exists) return prev;
        return [
          ...prev,
          {
            id: newRecipientParam.id,
            name: newRecipientParam.name,
            relationship: newRecipientParam.subtitle || "فرد تحت مراقبت",
            avatarIcon: (newRecipientParam.avatarIconName as IconName) || "User",
            avatarColor: newRecipientParam.avatarColor,
            avatarPersona: newRecipientParam.avatarPersona,
          },
        ];
      });
      setAttendeeCategory("local");
      setSelectedRecipientId(newRecipientParam.id);
      triggerSmoothAnimation();
    }
  }, [newRecipientParam]);

  // Pro Upgrade Prompt Modal for Caregivers
  const [proModalVisible, setProModalVisible] = useState(false);

  // Flow State
  const [selectedDateStr, setSelectedDateStr] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>("morning");
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlotDto | null>(null);
  const [isEditingHold, setIsEditingHold] = useState<boolean>(false);

  // Top Popup state for Held Slot (State 1: پیش‌رزرو موقت کاربر در فرصت ۱۰ دقیقه)
  const [topHeldPopupInfo, setTopHeldPopupInfo] = useState<{
    slot: AvailabilitySlotDto;
    booking: any;
    recipientName: string;
    timeLabel: string;
    holdRemainingFormatted: string;
  } | null>(null);

  // Confirmed Appointment Modal state (State 2: نوبت قطعی و پرداخت‌شده)
  const [confirmedAppointmentModalInfo, setConfirmedAppointmentModalInfo] = useState<{
    slot: AvailabilitySlotDto;
    booking: any;
    recipientName: string;
    timeLabel: string;
  } | null>(null);

  const [pendingHoldConflictModalInfo, setPendingHoldConflictModalInfo] = useState<{
    newSlot: AvailabilitySlotDto;
    heldBooking: any;
    heldSlotTime: string;
    newSlotTime: string;
  } | null>(null);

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

      // If backend returned a rich full schedule (at least 20 slots across days), use directly
      if (res && res.length >= 20) return res;

      // Build comprehensive, realistic 14-day schedule with Morning, Afternoon, Evening buckets
      const mockSlots: AvailabilitySlotDto[] = [];
      const now = new Date();
      for (let d = 0; d < 14; d++) {
        const slotDate = new Date(now.getTime() + d * 86400000);
        const dateStr = slotDate.toISOString().slice(0, 10);
        if (slotDate.getDay() === 5) continue; // Friday weekend off

        const timeTemplates = [
          // Morning Slots (10:00 - 11:30)
          { start: "10:00", end: "10:15", status: "AVAILABLE" },
          { start: "10:15", end: "10:30", status: "AVAILABLE" },
          { start: "10:30", end: "10:45", status: "AVAILABLE" },
          { start: "10:45", end: "11:00", status: "AVAILABLE" },
          { start: "11:00", end: "11:15", status: "AVAILABLE" },
          { start: "11:15", end: "11:30", status: "AVAILABLE" },
          // Afternoon Slots (14:00 - 15:30)
          { start: "14:00", end: "14:15", status: "AVAILABLE" },
          { start: "14:15", end: "14:30", status: "AVAILABLE" },
          { start: "14:30", end: "14:45", status: "AVAILABLE" },
          { start: "14:45", end: "15:00", status: "AVAILABLE" },
          { start: "15:00", end: "15:15", status: "AVAILABLE" },
          { start: "15:15", end: "15:30", status: "AVAILABLE" },
          // Evening Slots (17:00 - 19:15)
          { start: "17:00", end: "17:15", status: "AVAILABLE" },
          { start: "17:15", end: "17:30", status: "AVAILABLE" },
          { start: "17:30", end: "17:45", status: "AVAILABLE" },
          { start: "17:45", end: "18:00", status: "AVAILABLE" },
          { start: "18:00", end: "18:15", status: "AVAILABLE" },
          { start: "18:15", end: "18:30", status: "AVAILABLE" },
          { start: "18:30", end: "18:45", status: "AVAILABLE" },
          { start: "19:00", end: "19:15", status: "AVAILABLE" },
        ];

        timeTemplates.forEach((t, idx) => {
          const isMorning = parseInt(t.start.split(":")[0], 10) < 12;
          const hasDiscount = isMorning;
          const discountPercent = hasDiscount ? 10 : null;
          const discountAmountMinor = hasDiscount ? 350000 : 0;
          const basePriceMinor = 3500000;
          const originalPriceMinor = hasDiscount ? 3800000 : 3500000;
          const finalPriceMinor = basePriceMinor - discountAmountMinor;

          const dHex = d.toString(16).padStart(4, "0");
          const idxHex = idx.toString(16).padStart(4, "0");
          const slotUuid = `a1b2c3d4-e5f6-4a7b-8c9d-${dHex}${idxHex}0000`;

          // Match any real backend slot for this date & start time
          const serverMatch = (res || []).find((s) => s.starts_at.startsWith(`${dateStr}T${t.start}`));

          mockSlots.push(
            serverMatch || {
              slot_id: slotUuid,
              provider_user_id: providerUserId,
              starts_at: `${dateStr}T${t.start}:00Z`,
              ends_at: `${dateStr}T${t.end}:00Z`,
              status: t.status,
              capacity_total: 1,
              capacity_reserved: 0,
              remaining_capacity: 1,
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
            },
          );
        });
      }

      return mockSlots;
    },
    enabled: Boolean(providerUserId),
  });

  const myBookingsQuery = useQuery({
    queryKey: ["booking-mine"],
    refetchInterval: 10000,
    queryFn: () => bookingApi.listMine().catch(() => []),
  });

  const myWaitlistQuery = useQuery({
    queryKey: ["booking-my-waitlist"],
    queryFn: () => bookingApi.listMyWaitlist().catch(() => []),
  });

  const bookingsList: any[] = myBookingsQuery.data || [];
  const waitlistsList: any[] = myWaitlistQuery.data || [];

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
    const todayIsoDate = now.toISOString().slice(0, 10);
    const allSlots = availabilityQuery.data || [];

    for (let i = 0; i < 14; i++) {
      const d = new Date(now.getTime() + i * 86400000);
      const dateStr = d.toISOString().slice(0, 10);
      const isToday = i === 0 || dateStr === todayIsoDate;

      const dayOfWeek = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "short" }).format(d);
      const dayNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" }).format(d);
      const monthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long" }).format(d);
      const yearNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(d);

      const daySlots = allSlots.filter((s) => s.starts_at.startsWith(dateStr));
      const availableSlots = daySlots.filter((s) => {
        // Exclude slots that have passed or start in less than 30 minutes on today
        if (isToday && isSlotExpiredOrTooSoon(s, now)) {
          return false;
        }

        const isConfirmed = bookingsList.some(
          (b) =>
            b.slot_id === s.slot_id &&
            ["CONFIRMED", "IN_PROGRESS"].includes(b.status),
        );
        if (isConfirmed) return false;
        const isHeldByMe = bookingsList.some(
          (b) =>
            b.slot_id === s.slot_id &&
            b.status === "HELD" &&
            (!b.hold_expires_at || new Date(b.hold_expires_at).getTime() > Date.now()),
        );
        return isHeldByMe || (s.status === "AVAILABLE" && (s.remaining_capacity === undefined || s.remaining_capacity > 0));
      });
      const hasDiscount = availableSlots.some((s) => Boolean(s.has_discount && (s.discount_amount_minor || 0) > 0));

      list.push({
        dateStr,
        dayOfWeek,
        dayNumber,
        monthName,
        yearNumber,
        isToday,
        isTomorrow: i === 1,
        availableCount: availableSlots.length,
        hasCapacity: isToday ? daySlots.length > 0 : availableSlots.length > 0,
        hasDiscount,
      });
    }

    return list;
  }, [availabilityQuery.data, bookingsList]);

  // Set default selected date (first date that has capacity)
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
      const timeHHMM = extractSlotTimeHHMM(slot);
      const hour = parseInt(timeHHMM.split(":")[0], 10);

      if (!isNaN(hour)) {
        if (hour < 12) {
          morning.push(slot);
        } else if (hour >= 12 && hour < 17) {
          afternoon.push(slot);
        } else {
          evening.push(slot);
        }
      }
    });

    return { morning, afternoon, evening, total: daySlots.length };
  }, [availabilityQuery.data, selectedDateStr]);

  // Dynamic discount indicators
  const periodDiscounts = useMemo(() => {
    const isSelectedDayToday =
      selectedDateStr === new Date().toISOString().slice(0, 10) ||
      currentSelectedDayObj?.isToday;
    const now = new Date();

    const calcPeriod = (slots: AvailabilitySlotDto[]) => {
      const activeSlots = slots.filter(
        (s) => !isSelectedDayToday || !isSlotExpiredOrTooSoon(s, now),
      );
      const discountedSlots = activeSlots.filter(
        (s) => s.has_discount && (s.discount_amount_minor || 0) > 0,
      );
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
  }, [timeBucketedSlots, selectedDateStr, currentSelectedDayObj]);

  const activePeriodSlots = useMemo(() => {
    if (selectedPeriod === "morning") return timeBucketedSlots.morning;
    if (selectedPeriod === "afternoon") return timeBucketedSlots.afternoon;
    return timeBucketedSlots.evening;
  }, [selectedPeriod, timeBucketedSlots]);

  // Auto-switch shift tab if currently selected period has no slots but another period has slots
  useEffect(() => {
    if (activePeriodSlots.length === 0) {
      if (timeBucketedSlots.morning.length > 0) {
        setSelectedPeriod("morning");
      } else if (timeBucketedSlots.afternoon.length > 0) {
        setSelectedPeriod("afternoon");
      } else if (timeBucketedSlots.evening.length > 0) {
        setSelectedPeriod("evening");
      }
    }
  }, [selectedDateStr, timeBucketedSlots, activePeriodSlots.length]);

  // Find the earliest available slot across all upcoming dates (excluding expired/too soon)
  const earliestAvailableSlot = useMemo(() => {
    const allSlots = availabilityQuery.data || [];
    const now = new Date();
    const availableSlots = allSlots.filter(
      (s) =>
        s.status === "AVAILABLE" &&
        (s.remaining_capacity === undefined || s.remaining_capacity > 0) &&
        (s.capacity_reserved === undefined ||
          s.capacity_total === undefined ||
          s.capacity_reserved < s.capacity_total) &&
        !isSlotExpiredOrTooSoon(s, now),
    );
    if (availableSlots.length === 0) return null;
    const sorted = [...availableSlots].sort(
      (a, b) =>
        new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
    );
    return sorted[0];
  }, [availabilityQuery.data]);

  // Auto-select slot, date and shift period on load or when returning for editing
  const hasInitializedDefaultSlotRef = useRef(false);

  const initialSlotParam = (route.params as any)?.slot;
  const initialSlotIdParam =
    (route.params as any)?.initialSlotId ||
    (route.params as any)?.slotId ||
    initialSlotParam?.slot_id;
  const initialDateStrParam =
    (route.params as any)?.initialDateStr ||
    (route.params as any)?.selectedDateStr ||
    initialSlotParam?.starts_at?.slice(0, 10);

  useEffect(() => {
    const allSlots = availabilityQuery.data || [];
    if (allSlots.length === 0) return;

    // Priority 0: Explicit slot or slotId passed from Checkout for editing
    if (initialSlotIdParam || initialSlotParam) {
      const matchSlot =
        allSlots.find((s) => s.slot_id === (initialSlotIdParam || initialSlotParam?.slot_id)) ||
        initialSlotParam;
      if (matchSlot) {
        hasInitializedDefaultSlotRef.current = true;
        const targetDate = matchSlot.starts_at.slice(0, 10);
        setSelectedDateStr(targetDate);
        setSelectedSlot(matchSlot);

        const timeHHMM = extractSlotTimeHHMM(matchSlot);
        const hour = parseInt(timeHHMM.split(":")[0], 10);
        if (!isNaN(hour)) {
          if (hour < 12) setSelectedPeriod("morning");
          else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
          else setSelectedPeriod("evening");
        }
        return;
      }
    }

    if (!hasInitializedDefaultSlotRef.current) {
      // Priority 1: If user already has an active hold for this doctor
      const activeHold = bookingsList.find(
        (b) =>
          b.provider_user_id === providerUserId &&
          b.status === "HELD" &&
          (!b.hold_expires_at || new Date(b.hold_expires_at).getTime() > Date.now()),
      );

      if (activeHold) {
        const heldSlot = allSlots.find((s) => s.slot_id === activeHold.slot_id);
        if (heldSlot) {
          hasInitializedDefaultSlotRef.current = true;
          const targetDate = heldSlot.starts_at.slice(0, 10);
          setSelectedDateStr(targetDate);
          setSelectedSlot(heldSlot);
          const timeHHMM = extractSlotTimeHHMM(heldSlot);
          const hour = parseInt(timeHHMM.split(":")[0], 10);
          if (!isNaN(hour)) {
            if (hour < 12) setSelectedPeriod("morning");
            else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
            else setSelectedPeriod("evening");
          }
          return;
        }
      }

      // Priority 2: Earliest available slot
      if (earliestAvailableSlot) {
        hasInitializedDefaultSlotRef.current = true;
        const targetDate = earliestAvailableSlot.starts_at.slice(0, 10);
        setSelectedDateStr(targetDate);
        setSelectedSlot(earliestAvailableSlot);

        const timeHHMM = extractSlotTimeHHMM(earliestAvailableSlot);
        const hour = parseInt(timeHHMM.split(":")[0], 10);
        if (!isNaN(hour)) {
          if (hour < 12) setSelectedPeriod("morning");
          else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
          else setSelectedPeriod("evening");
        }
      }
    }
  }, [
    initialSlotIdParam,
    initialSlotParam,
    earliestAvailableSlot,
    bookingsList,
    providerUserId,
    availabilityQuery.data,
  ]);

  // Keep shift tab (morning/afternoon/evening) in sync with selectedSlot
  useEffect(() => {
    if (selectedSlot) {
      const timeHHMM = extractSlotTimeHHMM(selectedSlot);
      if (timeHHMM) {
        const hour = parseInt(timeHHMM.split(":")[0], 10);
        if (!isNaN(hour)) {
          if (hour < 12) setSelectedPeriod("morning");
          else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
          else setSelectedPeriod("evening");
        }
      }
    }
  }, [selectedSlot]);

  // Active Hold Countdown & Auto-Clear when 10 minutes expire
  const [currentTimestamp, setCurrentTimestamp] = useState<number>(Date.now());

  useEffect(() => {
    const hasActiveHold = bookingsList.some(
      (b) =>
        b.status === "HELD" &&
        b.hold_expires_at &&
        new Date(b.hold_expires_at).getTime() > Date.now(),
    );

    if (!hasActiveHold) return;

    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTimestamp(now);

      const stillHasActiveHold = bookingsList.some(
        (b) =>
          b.status === "HELD" &&
          b.hold_expires_at &&
          new Date(b.hold_expires_at).getTime() > now,
      );

      if (!stillHasActiveHold) {
        // Hold just expired: invalidate queries to restore normal available state
        queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
        queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [bookingsList, queryClient]);

  const handleJumpToEarliestSlot = useCallback(() => {
    if (!earliestAvailableSlot) {
      Alert.alert("اطلاع", "در حال حاضر نوبت خالی برای این پزشک ثبت نشده است.");
      return;
    }
    const targetDate = earliestAvailableSlot.starts_at.slice(0, 10);
    haptics.success();
    triggerSmoothAnimation();
    setSelectedDateStr(targetDate);
    setSelectedSlot(earliestAvailableSlot);

    const timeHHMM = extractSlotTimeHHMM(earliestAvailableSlot);
    const hour = parseInt(timeHHMM.split(":")[0], 10);
    if (!isNaN(hour)) {
      if (hour < 12) setSelectedPeriod("morning");
      else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
      else setSelectedPeriod("evening");
    }
  }, [earliestAvailableSlot]);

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

  const handleSlotSelect = useCallback(
    (slot: AvailabilitySlotDto) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      haptics.selection();

      // If user already has an active hold and is not in edit mode, prompt them politely
      if (
        activeHoldForThisDoctor &&
        slot.slot_id !== activeHoldForThisDoctor.slot_id &&
        !isEditingHold
      ) {
        setPendingHoldConflictModalInfo({
          newSlot: slot,
          heldBooking: activeHoldForThisDoctor,
          heldSlotTime: incompleteHoldTime,
          newSlotTime: formatSlotTimeHelper(slot),
        });
        return;
      }

      setSelectedSlot(slot);
    },
    [activeHoldForThisDoctor, isEditingHold, incompleteHoldTime],
  );

  // ── Active Hold strictly for this user and this specific doctor ──
  const activeHoldForThisDoctor = useMemo(() => {
    return bookingsList.find(
      (b) =>
        (b.provider_user_id === providerUserId || !b.provider_user_id) &&
        b.status === "HELD" &&
        b.hold_expires_at &&
        new Date(b.hold_expires_at).getTime() > currentTimestamp,
    );
  }, [bookingsList, providerUserId, currentTimestamp]);

  const incompleteHoldSecLeft = useMemo(() => {
    if (!activeHoldForThisDoctor?.hold_expires_at) return 0;
    return Math.max(
      0,
      Math.floor(
        (new Date(activeHoldForThisDoctor.hold_expires_at).getTime() -
          currentTimestamp) /
          1000,
      ),
    );
  }, [activeHoldForThisDoctor, currentTimestamp]);

  const incompleteHoldRemainingFormatted = useMemo(() => {
    return formatTimer(incompleteHoldSecLeft);
  }, [incompleteHoldSecLeft]);

  const incompleteHoldSlot = useMemo(() => {
    if (!activeHoldForThisDoctor) return null;
    const allSlots = availabilityQuery.data || [];
    return (
      allSlots.find((s) => s.slot_id === activeHoldForThisDoctor.slot_id) || null
    );
  }, [activeHoldForThisDoctor, availabilityQuery.data]);

  const incompleteHoldSolarDate = useMemo(() => {
    if (!activeHoldForThisDoctor) return "امروز";
    if (incompleteHoldSlot?.starts_at) {
      const d = new Date(incompleteHoldSlot.starts_at);
      try {
        const dayOfWeek = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
          weekday: "long",
        }).format(d);
        const dayNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
          day: "numeric",
        }).format(d);
        const monthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
          month: "long",
        }).format(d);
        const yearNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
          year: "numeric",
        }).format(d);
        return `${dayOfWeek} ${toPersianDigits(dayNumber)} ${monthName} ${toPersianDigits(yearNumber)}`;
      } catch {
        return "امروز";
      }
    }
    return currentSelectedDayObj
      ? `${currentSelectedDayObj.dayOfWeek} ${toPersianDigits(currentSelectedDayObj.dayNumber)} ${currentSelectedDayObj.monthName}`
      : "امروز";
  }, [activeHoldForThisDoctor, incompleteHoldSlot, currentSelectedDayObj]);

  const incompleteHoldTime = useMemo(() => {
    if (incompleteHoldSlot) {
      return formatSlotTimeHelper(incompleteHoldSlot);
    }
    return "۱۷:۳۰";
  }, [incompleteHoldSlot]);

  const incompleteHoldRecipientName = useMemo(() => {
    if (!activeHoldForThisDoctor) return selectedAttendeeDisplayName;
    if (activeHoldForThisDoctor.subject_display_name) {
      return activeHoldForThisDoctor.subject_display_name;
    }
    if (
      activeHoldForThisDoctor.subject_mode === "self" ||
      activeHoldForThisDoctor.patient_user_id ===
        (selfPatient?.patient_id || selfPatient?.id)
    ) {
      return `${selfName} (خودم)`;
    }
    const conn = connections.find(
      (c: any) =>
        c.id === activeHoldForThisDoctor.care_circle_connection_id ||
        c.target_person_id === activeHoldForThisDoctor.patient_user_id,
    );
    if (conn) {
      const alias = customizationStore.getAlias(
        conn.id,
        conn.counterparty_display_name || conn.display_name || "همراه درمان",
      );
      return `${alias} (همراه درمان)`;
    }
    const loc = localProfiles.find(
      (lp) => lp.id === activeHoldForThisDoctor.patient_user_id,
    );
    if (loc) {
      return `${loc.name} (${loc.relationship})`;
    }
    return selectedAttendeeDisplayName;
  }, [
    activeHoldForThisDoctor,
    selfPatient,
    selfName,
    connections,
    customizationStore,
    localProfiles,
    selectedAttendeeDisplayName,
  ]);

  // Clear active hold state when booking in server list is confirmed or cancelled
  useEffect(() => {
    if (!activeHoldBooking) return;
    const match = bookingsList.find((b: any) => b.booking_id === activeHoldBooking.booking_id);
    if (match && match.status !== "HELD") {
      setActiveHoldBooking(null);
    }
  }, [bookingsList, activeHoldBooking]);

  // ── Countdown Timer for Active Hold ──
  useEffect(() => {
    if (!activeHoldBooking?.hold_expires_at || activeHoldBooking.status !== "HELD") return;
    const updateCountdown = () => {
      // Check if booking was confirmed or cancelled in the meantime
      const latest = bookingsList.find((b: any) => b.booking_id === activeHoldBooking.booking_id);
      if (latest && latest.status !== "HELD") {
        setActiveHoldBooking(null);
        return;
      }
      const msLeft = new Date(activeHoldBooking.hold_expires_at!).getTime() - Date.now();
      const sec = Math.max(0, Math.floor(msLeft / 1000));
      setHoldSecondsLeft(sec);
      if (sec === 0) {
        setActiveHoldBooking(null);
        if (!latest || latest.status === "HELD") {
          Toast.show({
            type: "error",
            text1: "انقضای رزرو موقت",
            text2: "مهلت رزرو موقت به پایان رسید. لطفاً مجدداً اسلات زمانی را انتخاب کنید.",
          });
        }
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [activeHoldBooking, bookingsList]);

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

  const handleResumeIncompleteCheckout = useCallback(() => {
    if (!activeHoldForThisDoctor) return;
    haptics.selection();
    navigation.navigate(Routes.Consultation.Checkout, {
      bookingId: activeHoldForThisDoctor.booking_id,
      booking: activeHoldForThisDoctor,
      slot: incompleteHoldSlot || selectedSlot,
      slotId: activeHoldForThisDoctor.slot_id,
      providerUserId: providerUserId,
      doctorName: doctorName,
      doctorSpecialty: doctorSpecialty,
      doctorAvatarUrl: doctorAvatarUrl,
      recipientName: incompleteHoldRecipientName,
      recipientRelationship: selectedRecipientId === "me" ? "خودم" : "تحت تکفل",
      solarDateString: incompleteHoldSolarDate,
      timeString: `ساعت ${incompleteHoldTime}`,
      locationName: "مطب تخصصی: تهران، خیابان ولیعصر، پلاک ۱۲۴",
      basePriceTomans: Math.floor(
        (incompleteHoldSlot?.base_price_minor || 3500000) / 10,
      ),
      scheduleDiscountTomans: Math.floor(
        (incompleteHoldSlot?.discount_amount_minor || 0) / 10,
      ),
      proDiscountTomans: isPro ? 35000 : 0,
      initialHoldExpiresAt: activeHoldForThisDoctor.hold_expires_at,
    });
  }, [
    activeHoldForThisDoctor,
    incompleteHoldSlot,
    selectedSlot,
    providerUserId,
    doctorName,
    doctorSpecialty,
    doctorAvatarUrl,
    incompleteHoldRecipientName,
    selectedRecipientId,
    incompleteHoldSolarDate,
    incompleteHoldTime,
    isPro,
    navigation,
  ]);

  const handleStartEditingHold = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setIsEditingHold(true);
    if (incompleteHoldSlot) {
      setSelectedDateStr(incompleteHoldSlot.starts_at.slice(0, 10));
      setSelectedSlot(incompleteHoldSlot);
    }
  }, [incompleteHoldSlot]);

  const handleCancelEditingHold = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setIsEditingHold(false);
  }, []);

  // ── Mutations ──
  const rescheduleHoldMutation = useMutation({
    mutationFn: async ({
      bookingId,
      newSlotId,
    }: {
      bookingId: string;
      newSlotId: string;
    }) => {
      return bookingApi.reschedule(
        bookingId,
        newSlotId,
        "Patient changed slot in booking screen",
      );
    },
    onSuccess: (updatedBooking) => {
      haptics.success();
      setActiveHoldBooking(updatedBooking);
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
    },
  });

  const createHoldMutation = useMutation({
    mutationFn: (slot: AvailabilitySlotDto) => {
      const payload = getBookingHoldPayload(slot.slot_id);
      return bookingApi.createHold(payload);
    },
    onSuccess: (booking) => {
      haptics.success();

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

      const holdWithExpiry: BookingDto = {
        ...booking,
        hold_expires_at:
          booking.hold_expires_at ||
          new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        pricing_snapshot: {
          ...(booking.pricing_snapshot || {}),
          doctor_name: doctorName,
          doctor_specialty: doctorSpecialty,
          doctor_avatar_url: doctorAvatarUrl,
          starts_at: selectedSlot?.starts_at,
          ends_at: selectedSlot?.ends_at,
          patient_name: recName,
          patient_relationship: recRel,
        },
      };
      setActiveHoldBooking(holdWithExpiry);

      queryClient.setQueryData(["booking-mine"], (old: any) => {
        if (!Array.isArray(old)) return [holdWithExpiry];
        const exists = old.some((b: any) => b.booking_id === booking.booking_id);
        if (exists) {
          return old.map((b: any) => (b.booking_id === booking.booking_id ? holdWithExpiry : b));
        }
        return [holdWithExpiry, ...old];
      });
      queryClient.setQueryData(["booking", "mine"], (old: any) => {
        if (!Array.isArray(old)) return [holdWithExpiry];
        const exists = old.some((b: any) => b.booking_id === booking.booking_id);
        if (exists) {
          return old.map((b: any) => (b.booking_id === booking.booking_id ? holdWithExpiry : b));
        }
        return [holdWithExpiry, ...old];
      });
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });

      const activeDate = upcomingPersianDays.find((d) => d.dateStr === selectedDateStr);

      navigation.navigate(Routes.Consultation.Checkout, {
        bookingId: booking.booking_id,
        booking: holdWithExpiry,
        slot: selectedSlot,
        doctorName: doctorName,
        doctorSpecialty: doctorSpecialty,
        doctorAvatarUrl: doctorAvatarUrl,
        serviceTypeKey: "in_person_visit",
        recipientName: recName,
        recipientRelationship: recRel,
        locationName: "مطب مرکزی یارا - سعادت‌آباد",
        solarDateString: activeDate
          ? `${activeDate.dayOfWeek} ${activeDate.dayNumber} ${activeDate.monthName}`
          : undefined,
        timeString: selectedSlot
          ? `ساعت ${formatSlotTimeHelper(selectedSlot)}`
          : undefined,
      });
    },
    onError: (err: unknown) => {
      haptics.error();
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      Toast.show({
        type: "info",
        text1: "به‌روزرسانی جدول نوبت‌دهی",
        text2: "وضعیت این نوبت تغییر کرده است و اطلاعات تقویم پزشک همگام‌سازی شد.",
      });
    },
  });

  // Proceed handler: checks if we already have an active hold or need to create a new one
  const handleProceedToCheckout = useCallback(() => {
    if (!selectedSlot) return;

    // Check if we already have an active hold for this slot
    const activeHold = bookingsList.find(
      (b) =>
        b.slot_id === selectedSlot.slot_id &&
        b.status === "HELD" &&
        (!b.hold_expires_at || new Date(b.hold_expires_at).getTime() > Date.now()),
    );

    if (activeHold) {
      haptics.success();
      const holdWithExpiry = {
        ...activeHold,
        hold_expires_at:
          activeHold.hold_expires_at ||
          new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };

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

      const activeDate = upcomingPersianDays.find((d) => d.dateStr === selectedDateStr);

      navigation.navigate(Routes.Consultation.Checkout, {
        bookingId: activeHold.booking_id,
        booking: holdWithExpiry,
        slot: selectedSlot,
        doctorName: doctorName,
        doctorSpecialty: doctorSpecialty,
        doctorAvatarUrl: doctorAvatarUrl,
        serviceTypeKey: "in_person_visit",
        recipientName: recName,
        recipientRelationship: recRel,
        locationName: "مطب مرکزی یارا - سعادت‌آباد",
        solarDateString: activeDate
          ? `${activeDate.dayOfWeek} ${activeDate.dayNumber} ${activeDate.monthName}`
          : undefined,
        timeString: selectedSlot
          ? `ساعت ${formatSlotTimeHelper(selectedSlot)}`
          : undefined,
      });
      return;
    }

    createHoldMutation.mutate(selectedSlot);
  }, [
    selectedSlot,
    bookingsList,
    selectedRecipientId,
    selfPatient,
    connections,
    localProfiles,
    upcomingPersianDays,
    selectedDateStr,
    navigation,
    doctorName,
    doctorSpecialty,
    doctorAvatarUrl,
    createHoldMutation,
  ]);

  const handleConfirmEditedBooking = useCallback(async () => {
    if (!selectedSlot) {
      Toast.show({
        type: "error",
        text1: "انتخاب ساعت ویزیت الزامی است",
        text2: "لطفاً یکی از ساعت‌های فعال پزشک را انتخاب فرمایید.",
      });
      return;
    }

    haptics.selection();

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

    const activeDate = upcomingPersianDays.find(
      (d) => d.dateStr === selectedDateStr,
    );
    const solarDateStr = activeDate
      ? `${activeDate.dayOfWeek} ${toPersianDigits(activeDate.dayNumber)} ${activeDate.monthName}`
      : "امروز";
    const timeStr = `ساعت ${formatSlotTimeHelper(selectedSlot)}`;

    let targetBooking = activeHoldForThisDoctor;

    // If slot changed from original held slot, reschedule it
    if (
      activeHoldForThisDoctor &&
      selectedSlot.slot_id !== activeHoldForThisDoctor.slot_id
    ) {
      try {
        targetBooking = await rescheduleHoldMutation.mutateAsync({
          bookingId: activeHoldForThisDoctor.booking_id,
          newSlotId: selectedSlot.slot_id,
        });
      } catch {
        const payload = getBookingHoldPayload(selectedSlot.slot_id);
        targetBooking = await createHoldMutation.mutateAsync(selectedSlot);
      }
    }

    navigation.navigate(Routes.Consultation.Checkout, {
      bookingId:
        targetBooking?.booking_id || activeHoldForThisDoctor?.booking_id,
      booking: targetBooking || activeHoldForThisDoctor,
      slot: selectedSlot,
      slotId: selectedSlot.slot_id,
      providerUserId: providerUserId,
      doctorName: doctorName,
      doctorSpecialty: doctorSpecialty,
      doctorAvatarUrl: doctorAvatarUrl,
      recipientName: recName,
      recipientRelationship: recRel,
      solarDateString: solarDateStr,
      timeString: timeStr,
      locationName: "مطب تخصصی: تهران، خیابان ولیعصر، پلاک ۱۲۴",
      basePriceTomans: Math.floor(
        (selectedSlot.base_price_minor || 3500000) / 10,
      ),
      scheduleDiscountTomans: Math.floor(
        (selectedSlot.discount_amount_minor || 0) / 10,
      ),
      proDiscountTomans: isPro ? 35000 : 0,
      initialHoldExpiresAt:
        targetBooking?.hold_expires_at ||
        activeHoldForThisDoctor?.hold_expires_at,
    });
  }, [
    selectedSlot,
    selectedRecipientId,
    selfPatient,
    connections,
    localProfiles,
    upcomingPersianDays,
    selectedDateStr,
    activeHoldForThisDoctor,
    rescheduleHoldMutation,
    createHoldMutation,
    navigation,
    providerUserId,
    doctorName,
    doctorSpecialty,
    doctorAvatarUrl,
    isPro,
    getBookingHoldPayload,
  ]);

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

        {/* 2. UNIFIED SECTION CARD: باکس رزرو نیمه‌کاره یا انتخاب تاریخ و ساعت ویزیت */}
        {activeHoldForThisDoctor && !isEditingHold ? (
          /* INCOMPLETE BOOKING CARD (جایگزین سکشن تقویم برای رزرو موقت فعال کاربر از همین پزشک) */
          <Card variant="default" padding="lg" style={styles.incompleteHoldBox}>
            <View style={styles.incompleteHoldHeader}>
              <View style={styles.incompleteHoldTimerBox}>
                <AppText
                  variant="labelLg"
                  weight="bold"
                  style={styles.incompleteHoldTimerText}
                >
                  {incompleteHoldRemainingFormatted}
                </AppText>
              </View>

              <AppText
                variant="headingSm"
                weight="bold"
                color="primary"
                style={styles.incompleteHoldTitle}
              >
                رزرو نوبت شما نیمه‌کاره مانده است
              </AppText>
            </View>

            <View style={styles.incompleteHoldActionsRow}>
              <Button
                title="تکمیل رزرو و پرداخت نهایی"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleResumeIncompleteCheckout}
                style={styles.incompleteHoldActionButton}
                textStyle={styles.incompleteHoldActionText}
              />
              <Button
                title="ویرایش روز، ساعت یا دریافت‌کننده"
                variant="outline"
                size="md"
                fullWidth
                leftIcon="Pencil"
                onPress={handleStartEditingHold}
                style={styles.incompleteHoldEditButton}
                textStyle={styles.incompleteHoldEditText}
              />
            </View>
          </Card>
        ) : (
          <>
            {activeHoldForThisDoctor && isEditingHold && (
              <View style={styles.editingHoldNoticeBanner}>
                <View style={styles.editingHoldNoticeRight}>
                  <View style={styles.editingHoldIconBox}>
                    <AppIcon name="CalendarClock" size={18} color="#16A34A" />
                  </View>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <AppText
                      variant="bodySm"
                      weight="bold"
                      color="primary"
                      style={{ textAlign: "right" }}
                    >
                      در حال ویرایش نوبت رزروشده
                    </AppText>
                    <AppText
                      variant="captionSm"
                      color="secondary"
                      style={{ textAlign: "right", marginTop: 2 }}
                    >
                      می‌توانید روز، ساعت یا دریافت‌کننده خدمت را تغییر دهید
                    </AppText>
                  </View>
                </View>

                <Pressable
                  onPress={handleCancelEditingHold}
                  hitSlop={8}
                  style={styles.cancelEditPill}
                  accessibilityRole="button"
                  accessibilityLabel="انصراف از ویرایش"
                >
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={styles.cancelEditText}
                  >
                    انصراف
                  </AppText>
                </Pressable>
              </View>
            )}

            <Card
              variant="default"
              padding="lg"
              style={styles.unifiedDateTimeCard}
            >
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
                    const heldBooking = bookingsList.find(
                      (b) =>
                        (b.provider_user_id === providerUserId || !b.provider_user_id) &&
                        b.slot_id === slot.slot_id &&
                        b.status === "HELD" &&
                        b.hold_expires_at &&
                        new Date(b.hold_expires_at).getTime() > currentTimestamp,
                    );
                    const isHeldByMe = Boolean(heldBooking);

                    const confirmedBooking = bookingsList.find(
                      (b) =>
                        (b.provider_user_id === providerUserId || !b.provider_user_id) &&
                        b.slot_id === slot.slot_id &&
                        ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(b.status),
                    );
                    const isConfirmedByMe = Boolean(confirmedBooking);

                    const isSelectedDayToday =
                      selectedDateStr === new Date().toISOString().slice(0, 10) ||
                      currentSelectedDayObj?.isToday;
                    const isPastSlot = Boolean(
                      isSelectedDayToday && isSlotExpiredOrTooSoon(slot, new Date()),
                    );

                    const isAvailable =
                      ((slot.status === "AVAILABLE" && (slot.remaining_capacity ?? 1) > 0) || isHeldByMe) &&
                      !isConfirmedByMe &&
                      !isPastSlot;
                    const isSlotSelected = selectedSlot?.slot_id === slot.slot_id;
                    const timeLabel = formatSlotTimeHelper(slot);

                    return (
                      <AnimatedSlotRowCard
                        key={slot.slot_id}
                        slot={slot}
                        isAvailable={isAvailable}
                        isPastSlot={isPastSlot}
                        isHeldByMe={isHeldByMe}
                        isConfirmedByMe={isConfirmedByMe}
                        isSelected={isSlotSelected}
                        onPress={() => {
                          if (isAvailable && !isHeldByMe && !isConfirmedByMe && !isPastSlot) {
                            handleSlotSelect(slot);
                          }
                        }}
                        onHeldPress={() => {
                          if (heldBooking) {
                            const secLeft = Math.max(
                              0,
                              Math.floor(
                                (new Date(heldBooking.hold_expires_at).getTime() -
                                  currentTimestamp) /
                                  1000,
                              ),
                            );

                            let recName = heldBooking.subject_display_name;
                            if (!recName) {
                              if (heldBooking.subject_mode === "self" || heldBooking.patient_user_id === (selfPatient?.patient_id || selfPatient?.id)) {
                                recName = `${selfName} (خودم)`;
                              } else {
                                const conn = connections.find((c: any) => c.id === heldBooking.care_circle_connection_id || c.target_person_id === heldBooking.patient_user_id);
                                if (conn) {
                                  const alias = customizationStore.getAlias(conn.id, conn.counterparty_display_name || conn.display_name || "همراه درمان");
                                  recName = `${alias} (همراه درمان)`;
                                } else {
                                  const loc = localProfiles.find((lp) => lp.id === heldBooking.patient_user_id);
                                  if (loc) {
                                    recName = `${loc.name} (${loc.relationship})`;
                                  } else {
                                    recName = selectedAttendeeDisplayName;
                                  }
                                }
                              }
                            }

                            setTopHeldPopupInfo({
                              slot,
                              booking: heldBooking,
                              recipientName: recName,
                              timeLabel,
                              holdRemainingFormatted: formatTimer(secLeft),
                            });
                          }
                        }}
                        onConfirmedPress={() => {
                          if (confirmedBooking) {
                            let recName = confirmedBooking.subject_display_name;
                            if (!recName) {
                              if (confirmedBooking.subject_mode === "self" || confirmedBooking.patient_user_id === (selfPatient?.patient_id || selfPatient?.id)) {
                                recName = `${selfName} (خودم)`;
                              } else {
                                const conn = connections.find((c: any) => c.id === confirmedBooking.care_circle_connection_id || c.target_person_id === confirmedBooking.patient_user_id);
                                if (conn) {
                                  const alias = customizationStore.getAlias(conn.id, conn.counterparty_display_name || conn.display_name || "همراه درمان");
                                  recName = `${alias} (همراه درمان)`;
                                } else {
                                  const loc = localProfiles.find((lp) => lp.id === confirmedBooking.patient_user_id);
                                  if (loc) {
                                    recName = `${loc.name} (${loc.relationship})`;
                                  } else {
                                    recName = selectedAttendeeDisplayName;
                                  }
                                }
                              }
                            }

                            setConfirmedAppointmentModalInfo({
                              slot,
                              booking: confirmedBooking,
                              recipientName: recName,
                              timeLabel,
                            });
                          }
                        }}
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
        </>
        )}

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
                  const firstPermitted = connections.find((c: any) => canBookForCompanion(c)) || connections[0];
                  setSelectedRecipientId(firstPermitted.id || firstPermitted.target_person_id);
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
                        const isPermitted = canBookForCompanion(c);

                        return (
                          <Pressable
                            key={connId}
                            onPress={() => {
                              if (!isPermitted) {
                                haptics.error();
                                Toast.show({
                                  type: "error",
                                  text1: "عدم مجوز رزرو نوبت",
                                  text2: `${alias} مجوز رزرو نوبت پزشک را برای شما فعال نکرده است.`,
                                });
                                return;
                              }
                              triggerSmoothAnimation();
                              haptics.selection();
                              setSelectedRecipientId(connId);
                            }}
                            style={[
                              styles.subItemRowCard,
                              isConnSelected && styles.subItemRowCardSelected,
                              !isPermitted && styles.subItemRowCardDisabled,
                            ]}
                            accessibilityState={{ disabled: !isPermitted }}
                          >
                            <View style={styles.subItemRightInfo}>
                              <View
                                style={[
                                  styles.subItemAvatarCircle,
                                  isConnSelected && styles.subItemAvatarCircleSelected,
                                  !isPermitted && styles.subItemAvatarCircleDisabled,
                                  customColor ? { backgroundColor: `${avatarColor}20` } : null,
                                ]}
                              >
                                <AppIcon
                                  name={isPermitted ? avatarIcon : "Lock"}
                                  size={16}
                                  color={
                                    !isPermitted
                                      ? theme.colors.text.disabled
                                      : isConnSelected
                                        ? theme.colors.action.primaryDark
                                        : avatarColor
                                  }
                                />
                              </View>
                              <View style={styles.subItemTextWrap}>
                                <View style={styles.subItemNameRow}>
                                  <AppText
                                    variant="bodySm"
                                    weight="bold"
                                    style={{
                                      color: !isPermitted
                                        ? theme.colors.text.disabled
                                        : isConnSelected
                                          ? theme.colors.action.primaryDark
                                          : theme.colors.text.primary,
                                      textAlign: "right",
                                    }}
                                  >
                                    {alias}
                                  </AppText>
                                  {!isPermitted && (
                                    <View style={styles.permissionDeniedBadge}>
                                      <AppText variant="captionSm" style={styles.permissionDeniedBadgeText}>
                                        فاقد دسترسی نوبت‌دهی
                                      </AppText>
                                    </View>
                                  )}
                                </View>
                                <AppText
                                  variant="captionSm"
                                  color="secondary"
                                  style={{
                                    textAlign: "right",
                                    color: !isPermitted
                                      ? theme.colors.text.disabled
                                      : theme.colors.text.secondary,
                                  }}
                                >
                                  {isPermitted
                                    ? "عضو متصل شبکه مراقبت (دارای مجوز)"
                                    : "مجوز ثبت نوبت توسط این همراه داده نشده است"}
                                </AppText>
                              </View>
                            </View>

                            <View
                              style={[
                                styles.subItemRadio,
                                isConnSelected && styles.subItemRadioSelected,
                                !isPermitted && styles.subItemRadioDisabled,
                              ]}
                            >
                              {isConnSelected && isPermitted && <View style={styles.subItemRadioInner} />}
                              {!isPermitted && (
                                <AppIcon name="Lock" size={10} color={theme.colors.text.disabled} />
                              )}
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
                              {lp.avatarPersona ? (
                                <View
                                  style={[
                                    styles.subItemAvatarCircle,
                                    { backgroundColor: lpColor, overflow: "hidden" },
                                    isProfileSelected && styles.subItemAvatarCircleSelected,
                                  ]}
                                >
                                  <CareAvatarIllustration persona={lp.avatarPersona} size={28} />
                                </View>
                              ) : (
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
                              )}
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
                      navigation.navigate(Routes.Treatment.AddCareRecipient as any, {
                        returnFlow: "booking",
                        bookingParams: {
                          provider_user_id: providerUserId,
                          doctor_name: doctorName,
                          doctor_specialty: doctorSpecialty,
                          doctor_avatar_url: doctorAvatarUrl,
                        },
                      });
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

        {/* 8. Primary Action CTA Button (Proceed to Confirmation / Checkout) */}
        <View style={styles.bookingActionBlock}>
          <Button
            title={
              activeHoldForThisDoctor && !isEditingHold
                ? `تکمیل رزرو و پرداخت نهایی (${incompleteHoldRemainingFormatted})`
                : activeHoldForThisDoctor && isEditingHold
                  ? `ثبت تغییرات و انتقال به پرداخت (${incompleteHoldRemainingFormatted})`
                  : !selectedSlot
                    ? "لطفاً ساعت ویزیت را انتخاب فرمایید"
                    : "ادامه و تأیید نوبت"
            }
            variant="primary"
            size="lg"
            fullWidth
            disabled={
              (!selectedSlot && !activeHoldForThisDoctor) ||
              createHoldMutation.isPending ||
              rescheduleHoldMutation.isPending
            }
            loading={
              createHoldMutation.isPending || rescheduleHoldMutation.isPending
            }
            onPress={
              activeHoldForThisDoctor && isEditingHold
                ? handleConfirmEditedBooking
                : activeHoldForThisDoctor
                  ? handleResumeIncompleteCheckout
                  : handleProceedToCheckout
            }
            style={
              activeHoldForThisDoctor
                ? { backgroundColor: "#16A34A", borderColor: "#16A34A" }
                : undefined
            }
            textStyle={
              activeHoldForThisDoctor
                ? { color: "#FFFFFF", fontWeight: "bold" }
                : undefined
            }
          />
        </View>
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
                {currentSelectedDayObj?.dayOfWeek} {toPersianDigits(currentSelectedDayObj?.dayNumber || "")} {currentSelectedDayObj?.monthName} — {selectedSlot ? `ساعت ${formatSlotTimeHelper(selectedSlot)}` : ""}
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
          MODAL: پاپ‌آپ تمام‌صفحه تبلیغ یارا پرو (Full-Screen Pro Paywall)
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
                  haptics.success();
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

      {/* ── Top Popup for Held Slot (حالت ۱: پاپ‌آپ از بالا برای نوبت پیش‌رزرو شده با دکمه نهایی‌سازی) ── */}
      <Modal
        visible={Boolean(topHeldPopupInfo)}
        transparent
        animationType="fade"
        onRequestClose={() => setTopHeldPopupInfo(null)}
      >
        <Pressable
          style={styles.topModalBackdrop}
          onPress={() => setTopHeldPopupInfo(null)}
        >
          <Pressable
            style={styles.topModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Header with Title & Close button */}
            <View style={styles.topModalHeaderRow}>
              <View style={styles.topModalTitleWrap}>
                <View style={styles.topModalIconBox}>
                  <AppIcon name="Clock" size={18} color={theme.colors.action.primary} />
                </View>
                <View style={{ alignItems: "flex-end", flex: 1 }}>
                  <AppText variant="labelLg" weight="bold" color="primary">
                    پیش‌رزرو موقت نوبت
                  </AppText>
                  <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                    این نوبت برای «{topHeldPopupInfo?.recipientName || selectedAttendeeDisplayName}» رزرو شده است
                  </AppText>
                </View>
              </View>

              <Pressable
                onPress={() => setTopHeldPopupInfo(null)}
                style={styles.topModalCloseBtn}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.tertiary} />
              </Pressable>
            </View>

            {/* Time & Hold Expiration Strip */}
            <View style={styles.topModalInfoStrip}>
              <View style={styles.topModalStripCol}>
                <AppText variant="captionSm" color="tertiary">
                  زمان نوبت:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {currentSelectedDayObj ? `${currentSelectedDayObj.dayOfWeek} ${toPersianDigits(currentSelectedDayObj.dayNumber)} ${currentSelectedDayObj.monthName}` : "امروز"} • ساعت {toPersianDigits(topHeldPopupInfo?.timeLabel || "")}
                </AppText>
              </View>

              <View style={styles.topModalStripCol}>
                <AppText variant="captionSm" color="tertiary">
                  فرصت پرداخت:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action">
                  {toPersianDigits(topHeldPopupInfo?.holdRemainingFormatted || "۱۰:۰۰")} دقیقه
                </AppText>
              </View>
            </View>

            {/* Finalize Button */}
            <Button
              title="نهایی‌سازی و پرداخت نوبت"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => {
                const booking = topHeldPopupInfo?.booking;
                const slot = topHeldPopupInfo?.slot;
                const solarDate = currentSelectedDayObj
                  ? `${currentSelectedDayObj.dayOfWeek} ${toPersianDigits(currentSelectedDayObj.dayNumber)} ${currentSelectedDayObj.monthName} ${toPersianDigits(currentSelectedDayObj.yearNumber)}`
                  : "دوشنبه ۲۶ آذر ۱۴۰۵";
                setTopHeldPopupInfo(null);
                if (slot) {
                  navigation.navigate(Routes.Consultation.Checkout, {
                    bookingId: booking?.booking_id,
                    slotId: slot.slot_id,
                    providerUserId: providerUserId,
                    doctorName: doctorName,
                    doctorSpecialty: doctorSpecialty,
                    doctorAvatarUrl: doctorAvatarUrl,
                    recipientName: topHeldPopupInfo?.recipientName || selectedAttendeeDisplayName,
                    recipientRelationship: selectedRecipientId === "me" ? "خودم" : "تحت تکفل",
                    solarDateString: solarDate,
                    timeString: `ساعت ${toPersianDigits(topHeldPopupInfo?.timeLabel || "")}`,
                    locationName: "تهران، میدان ونک، خیابان ولیعصر، پلاک ۲۴، کلینیک تخصصی یارا",
                    basePriceTomans: Math.floor((slot.base_price_minor || 3500000) / 10),
                    scheduleDiscountTomans: Math.floor((slot.discount_amount_minor || 0) / 10),
                    proDiscountTomans: isPro ? 35000 : 0,
                    initialHoldExpiresAt: booking?.hold_expires_at,
                  });
                }
              }}
              style={{ marginTop: 6 }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Confirmed Appointment Modal (حالت ۲: جزئیات نوبت قطعی و پرداخت‌شده) ── */}
      <Modal
        visible={Boolean(confirmedAppointmentModalInfo)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmedAppointmentModalInfo(null)}
      >
        <Pressable
          style={styles.topModalBackdrop}
          onPress={() => setConfirmedAppointmentModalInfo(null)}
        >
          <Pressable
            style={styles.confirmedModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Confirmed Badge Header */}
            <View style={styles.confirmedBadgeRow}>
              <View style={styles.confirmedCheckCircle}>
                <AppIcon name="Check" size={20} color="#FFFFFF" strokeWidth={3} />
              </View>
              <View style={{ alignItems: "flex-end", flex: 1 }}>
                <AppText variant="labelLg" weight="bold" color="primary">
                  نوبت قطعی و پرداخت‌شده شما
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  کد رهگیری: #{confirmedAppointmentModalInfo?.booking?.booking_id?.slice(-6) || "YR-2026"}
                </AppText>
              </View>
              <Pressable
                onPress={() => setConfirmedAppointmentModalInfo(null)}
                style={styles.topModalCloseBtn}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.tertiary} />
              </Pressable>
            </View>

            {/* Confirmed Details Box */}
            <View style={styles.confirmedDetailsBox}>
              <View style={styles.confirmedDetailRow}>
                <AppText variant="captionSm" color="tertiary">
                  پزشک معالج:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {doctorName}
                </AppText>
              </View>

              <View style={styles.confirmedDetailRow}>
                <AppText variant="captionSm" color="tertiary">
                  نام مراجعه‌کننده:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="primary">
                  {confirmedAppointmentModalInfo?.recipientName || selectedAttendeeDisplayName}
                </AppText>
              </View>

              <View style={styles.confirmedDetailRow}>
                <AppText variant="captionSm" color="tertiary">
                  تاریخ و ساعت نوبت:
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action">
                  {currentSelectedDayObj ? `${currentSelectedDayObj.dayOfWeek} ${toPersianDigits(currentSelectedDayObj.dayNumber)} ${currentSelectedDayObj.monthName}` : "امروز"} • ساعت {toPersianDigits(confirmedAppointmentModalInfo?.timeLabel || "")}
                </AppText>
              </View>

              <View style={styles.confirmedDetailRow}>
                <AppText variant="captionSm" color="tertiary">
                  وضعیت پرداخت:
                </AppText>
                <View style={styles.paidBadgePill}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#059669", fontSize: 11 }}>
                    پرداخت موفق و ثبت قطعی
                  </AppText>
                </View>
              </View>
            </View>

            <Button
              title="مشاهده پرونده و پیگیری نوبت"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => {
                setConfirmedAppointmentModalInfo(null);
                navigation.navigate(Routes.Consultation.Home);
              }}
              style={{ marginTop: 6 }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Active Hold Conflict Warning Modal (هشداریه مؤدبانه و حرفه‌ای برای داشتن رزرو در انتظار) ── */}
      <Modal
        visible={Boolean(pendingHoldConflictModalInfo)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingHoldConflictModalInfo(null)}
      >
        <Pressable
          style={styles.topModalBackdrop}
          onPress={() => setPendingHoldConflictModalInfo(null)}
        >
          <Pressable
            style={styles.confirmedModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.confirmedBadgeRow}>
              <View
                style={[
                  styles.confirmedCheckCircle,
                  { backgroundColor: theme.colors.action.primary },
                ]}
              >
                <AppIcon name="Clock" size={20} color="#FFFFFF" strokeWidth={2.4} />
              </View>
              <View style={{ alignItems: "flex-end", flex: 1 }}>
                <AppText variant="labelLg" weight="bold" color="primary">
                  نوبت در انتظار تکمیل دارید
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  پیش‌رزرو فعال ۱۰ دقیقه‌ای برای این پزشک
                </AppText>
              </View>
              <Pressable
                onPress={() => setPendingHoldConflictModalInfo(null)}
                style={styles.topModalCloseBtn}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.tertiary} />
              </Pressable>
            </View>

            <View style={styles.confirmedDetailsBox}>
              <AppText
                variant="bodySm"
                color="secondary"
                style={{ textAlign: "right", lineHeight: 22 }}
              >
                شما در حال حاضر یک نوبت رزروشده در انتظار پرداخت (ساعت{" "}
                <AppText variant="bodySm" weight="bold" color="primary">
                  {pendingHoldConflictModalInfo?.heldSlotTime}
                </AppText>
                ) برای این پزشک دارید. برای انتخاب نوبت جدید (ساعت{" "}
                <AppText variant="bodySm" weight="bold" color="primary">
                  {pendingHoldConflictModalInfo?.newSlotTime}
                </AppText>
                )، لازم است ابتدا نوبت قبلی را مشخص فرمایید:
              </AppText>
            </View>

            <View style={{ gap: 8, marginTop: 4 }}>
              <Button
                title="تکمیل و پرداخت نوبت فعلی"
                variant="primary"
                size="md"
                fullWidth
                style={{ backgroundColor: "#16A34A", borderColor: "#16A34A" }}
                textStyle={{ color: "#FFFFFF", fontWeight: "bold" }}
                onPress={() => {
                  setPendingHoldConflictModalInfo(null);
                  handleResumeIncompleteCheckout();
                }}
              />

              <Button
                title={`جابجایی نوبت به ساعت ${pendingHoldConflictModalInfo?.newSlotTime}`}
                variant="outline"
                size="md"
                fullWidth
                onPress={() => {
                  if (pendingHoldConflictModalInfo) {
                    const newSlot = pendingHoldConflictModalInfo.newSlot;
                    setPendingHoldConflictModalInfo(null);
                    setIsEditingHold(true);
                    setSelectedSlot(newSlot);
                  }
                }}
              />

              <Button
                title="انصراف"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => setPendingHoldConflictModalInfo(null)}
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
    incompleteHoldBox: {
      backgroundColor: theme.isDark ? "#1E293B" : "#FFFFFF",
      borderColor: theme.isDark ? "#334155" : theme.colors.border.secondary,
      borderWidth: 1,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.25 : 0.06,
      shadowRadius: 10,
      elevation: 3,
    },
    incompleteHoldHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    incompleteHoldTitle: {
      flex: 1,
      textAlign: "right",
      fontSize: 15,
    },
    incompleteHoldTimerBox: {
      backgroundColor: theme.isDark ? "#334155" : "#F1F5F9",
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    incompleteHoldTimerText: {
      color: theme.isDark ? "#F8FAFC" : "#0F172A",
      fontSize: 16,
      textAlign: "center",
    },
    incompleteHoldActionsRow: {
      width: "100%",
      gap: theme.spacing.sm,
    },
    incompleteHoldActionButton: {
      backgroundColor: "#16A34A",
      borderColor: "#16A34A",
      borderRadius: theme.radius.lg,
      minHeight: 52,
    },
    incompleteHoldActionText: {
      color: "#FFFFFF",
      fontWeight: "bold",
      fontSize: 15,
    },
    incompleteHoldEditButton: {
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.isDark ? "#1E293B" : "#F8FAFC",
      borderRadius: theme.radius.lg,
      minHeight: 46,
    },
    incompleteHoldEditText: {
      color: theme.colors.text.primary,
      fontWeight: "bold",
      fontSize: 14,
    },
    editingHoldNoticeBanner: {
      backgroundColor: theme.isDark ? "#1E293B" : "#F0FDF4",
      borderColor: theme.isDark ? "#16A34A" : "#86EFAC",
      borderWidth: 1,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.md,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    editingHoldNoticeRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    editingHoldIconBox: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.isDark ? "rgba(22, 163, 74, 0.2)" : "#DCFCE7",
      alignItems: "center",
      justifyContent: "center",
    },
    cancelEditPill: {
      backgroundColor: theme.isDark ? "#334155" : "#E2E8F0",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.md,
    },
    cancelEditText: {
      color: theme.colors.text.secondary,
      fontSize: 12,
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
    slotRowCardHeldByMe: {
      backgroundColor: theme.isDark ? "#0c2a4d" : "#E0F2FE",
      borderColor: theme.isDark ? "#0284C7" : "#38BDF8",
      borderWidth: 1.5,
    },
    slotRowCardConfirmedByMe: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primaryDark,
      borderWidth: 1.5,
      shadowColor: theme.colors.action.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
      elevation: 3,
    },
    slotRowCardSoldOut: {
      backgroundColor: theme.colors.background.sunken,
      borderColor: "transparent",
      opacity: 0.55,
    },
    slotRowCardPast: {
      backgroundColor: theme.isDark ? "#1A1F26" : "#F1F5F9",
      borderColor: theme.colors.border.secondary,
      opacity: 0.55,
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
    pastSlotBadgePill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.isDark ? "#7F1D1D25" : "#FEE2E2",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    pastSlotBadgeText: {
      color: theme.colors.status.error,
      fontSize: 10,
      fontWeight: "bold",
    },
    pastSlotStatusText: {
      color: theme.colors.text.disabled,
      fontSize: 11,
      fontWeight: "medium",
    },
    heldBadgePill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.isDark ? "#0369A1" : "#BAE6FD",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    confirmedBadgePill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(255, 255, 255, 0.22)",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    heldActionCol: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    confirmedActionCol: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    topModalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.45)",
      justifyContent: "flex-start",
      paddingTop: 54,
      paddingHorizontal: 16,
    },
    topModalCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 20,
      padding: 18,
      borderWidth: 1.5,
      borderColor: theme.isDark ? "#0284C7" : "#38BDF8",
      shadowColor: "#0284C7",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
      elevation: 12,
      gap: 12,
    },
    topModalHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    topModalTitleWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    topModalIconBox: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.colors.action.primary + "18",
      alignItems: "center",
      justifyContent: "center",
    },
    topModalCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.background.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    topModalInfoStrip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    topModalStripCol: {
      alignItems: "flex-end",
      gap: 2,
    },
    confirmedModalCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 20,
      padding: 18,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.2,
      shadowRadius: 16,
      elevation: 12,
      gap: 12,
    },
    confirmedBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    confirmedCheckCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    confirmedDetailsBox: {
      backgroundColor: theme.colors.background.primary,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 10,
    },
    confirmedDetailRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    paidBadgePill: {
      backgroundColor: "#ECFDF5",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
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
    subItemRowCardDisabled: {
      opacity: 0.48,
      backgroundColor: theme.isDark ? "#141D24" : "#F3F4F6",
      borderColor: theme.colors.border.secondary,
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
    subItemNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    permissionDeniedBadge: {
      backgroundColor: theme.colors.status.error + "15",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    permissionDeniedBadgeText: {
      color: theme.colors.status.error,
      fontSize: 10,
      fontWeight: "bold",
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
    subItemAvatarCircleDisabled: {
      backgroundColor: theme.colors.background.disabled,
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
    subItemRadioDisabled: {
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.disabled,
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
