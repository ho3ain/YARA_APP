import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  LayoutAnimation,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { Card } from "@/src/components/ui/Card";
import { Sheet } from "@/src/components/ui/Sheet";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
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
import { buildNewPatientDetails } from "../utils/bookingHoldPayload";
import {
  canBookForCompanion,
  connectionForBooking,
  connectionPatientUserId,
  isLocalBookingRecipient,
  isSelfBookingSubject,
  localRecipientRefForBooking,
} from "../utils/bookingAccess";
import { toPersianDigits } from "@/src/utils/digits";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useCompanionCustomizationStore } from "@/src/features/connection/state/useCompanionCustomizationStore";
import { CareAvatarIllustration } from "@/src/features/treatment/components/CareAvatarIllustration";
import type { CareAvatarId } from "@/src/features/treatment/avatar/careAvatar";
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
  return time ? toPersianDigits(time) : "—";
};

const formatTomans = (value: number | null): string =>
  value === null || !Number.isFinite(value)
    ? "—"
    : toPersianDigits(value.toLocaleString("fa-IR"));

const formatTomansWithCurrency = (value: number | null): string =>
  value === null || !Number.isFinite(value) ? "قیمت در دسترس نیست" : `${formatTomans(value)} تومان`;

const formatSolarDateHelper = (value?: string): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "full" }).format(date);
  } catch {
    return "—";
  }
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
  theme: AppTheme;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [scaleAnim] = useState(() => new Animated.Value(1));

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
  const slotBaseTomans = slot.base_price_minor ?? slot.original_price_minor;
  const slotBasePrice = slotBaseTomans === undefined || slotBaseTomans === null || !Number.isFinite(Number(slotBaseTomans))
    ? null
    : Math.floor(Number(slotBaseTomans) / 10);
  const slotOriginalPrice = slot.original_price_minor === undefined || slot.original_price_minor === null
    ? null
    : Math.floor(Number(slot.original_price_minor) / 10);
  const slotFinalPrice = slot.final_price_minor !== undefined && slot.final_price_minor !== null && Number.isFinite(Number(slot.final_price_minor))
    ? Math.floor(Number(slot.final_price_minor) / 10)
    : slotBasePrice === null
      ? null
      : slot.discount_amount_minor !== undefined && slot.discount_amount_minor !== null && Number.isFinite(Number(slot.discount_amount_minor))
        ? Math.max(0, slotBasePrice - Math.floor(Number(slot.discount_amount_minor) / 10))
        : slot.has_discount === true
          ? null
          : slotBasePrice;
  const isSlotDiscounted = Boolean(
    slot.has_discount && (slot.discount_amount_minor || 0) > 0,
  );
  const slotLocationLabel = slot.location_title || slot.location_address || null;
  const showUnknownLocation =
    !slotLocationLabel && String(slot.modality || "").toLowerCase() === "in_person";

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
          {slotLocationLabel ? (
            <AppText variant="captionSm" color="secondary" numberOfLines={1}>
              {slotLocationLabel}
            </AppText>
          ) : showUnknownLocation ? (
            <AppText variant="captionSm" color="secondary" numberOfLines={1}>
              محل مراجعه نامشخص
            </AppText>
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
                    {formatTomans(slotOriginalPrice)}
                  </AppText>
                  <AppText variant="bodyMd" weight="bold" color="action">
                    {formatTomansWithCurrency(slotFinalPrice)}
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
                  {formatTomansWithCurrency(slotBasePrice)}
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
  const queryClient = useQueryClient();

  // Navigation Parameters from Doctor Profile
  const params = route.params || {};
  const routeBookingFromParams = params.booking || params.initialBooking || null;
  const providerUserId =
    params.provider_user_id ||
    params.booking?.provider_user_id ||
    params.initialBooking?.provider_user_id ||
    "";
  const doctorName = params.doctor_name || "—";
  const doctorSpecialty = params.doctor_specialty || "—";
  const doctorAvatarUrl = params.doctor_avatar_url || null;

  // The service key is part of the booking identity, not a display preference.
  // Preserve it when editing/rebooking; for a new booking, resolve it from the
  // provider's approved catalog instead of assuming an in-person visit.
  const requestedServiceTypeKey = (
    params.service_type_key ||
    params.booking?.service_type_key ||
    params.initialBooking?.service_type_key ||
    ""
  ).trim();
  const [serviceTypeKey, setServiceTypeKey] = useState(requestedServiceTypeKey);
  const providerServicesQuery = useQuery({
    queryKey: ["booking-services", providerUserId],
    queryFn: () => bookingApi.getProviderServices(providerUserId),
    enabled: Boolean(providerUserId),
  });
  const providerServices = useMemo(
    () =>
      (Array.isArray(providerServicesQuery.data)
        ? providerServicesQuery.data
        : []
      ).filter(
        (service) =>
          typeof service.service_type_key === "string" &&
          service.service_type_key.trim().length > 0,
      ),
    [providerServicesQuery.data],
  );
  const serviceKeyAuthorized = providerServices.some(
    (service) => service.service_type_key === serviceTypeKey,
  );
  const selectedProviderService = providerServices.find(
    (service) => service.service_type_key === serviceTypeKey,
  );

  useEffect(() => {
    if (requestedServiceTypeKey) {
      setServiceTypeKey(requestedServiceTypeKey);
      return;
    }
    setServiceTypeKey((current) => {
      if (providerServices.some((service) => service.service_type_key === current)) {
        return current;
      }
      return providerServices.length === 1
        ? providerServices[0].service_type_key
        : "";
    });
  }, [requestedServiceTypeKey, providerServices]);

  // Account & Connections & Customizations
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const accountUserId = useAccountStore((s) => s.accountInfo?.userId);
  const connectionsQuery = useConnections({ status: "active" });
  const customizationStore = useCompanionCustomizationStore();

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
  const [legalRepresentationAcknowledged, setLegalRepresentationAcknowledged] = useState(false);
  const selectRecipient = (recipientId: string) => {
    setSelectedRecipientId(recipientId);
    setLegalRepresentationAcknowledged(false);
  };

  const selectedConnection = useMemo(
    () =>
      attendeeCategory === "circle"
        ? connections.find((c: any) => c.id === selectedRecipientId)
        : undefined,
    [attendeeCategory, connections, selectedRecipientId],
  );
  const bookingMatchesSelectedRecipient = useCallback(
    (booking: BookingDto) => {
      if (attendeeCategory === "self") {
        return isSelfBookingSubject(booking, accountUserId);
      }
      if (attendeeCategory === "local") {
        return isLocalBookingRecipient(booking, selectedRecipientId);
      }
      if (attendeeCategory !== "circle" || !selectedConnection) return false;
      if (booking.care_circle_connection_id) {
        return booking.care_circle_connection_id === selectedConnection.id;
      }
      // Legacy circle rows have no connection id; use only the canonical
      // auth user id projected by the connections API.
      const subjectUserId = connectionPatientUserId(selectedConnection);
      return Boolean(
        subjectUserId && booking.patient_user_id === subjectUserId,
      );
    },
    [
      accountUserId,
      attendeeCategory,
      selectedConnection,
      selectedRecipientId,
    ],
  );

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
  const [localProfiles, setLocalProfiles] = useState<LocalCareProfile[]>([]);

  const newRecipientParam = route.params?.newRecipient;

  useEffect(() => {
    const timeout = setTimeout(() => {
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
      setLegalRepresentationAcknowledged(false);
      triggerSmoothAnimation();
    }
    }, 0);
    return () => clearTimeout(timeout);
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

  // Selected slot pricing uses explicit server fields only. Unknown values stay
  // null and cannot be converted into a zero discount or a payable amount.
  const selectedSlotBasePrice = useMemo(() => {
    if (!selectedSlot) return null;
    // A final price is not a base price. Keeping it out of this fallback avoids
    // subtracting the same schedule discount twice in the pre-invoice estimate.
    const raw = selectedSlot.base_price_minor ?? selectedSlot.original_price_minor;
    if (raw === undefined || raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.floor(parsed / 10) : null;
  }, [selectedSlot]);

  const selectedSlotDiscountAmount = useMemo(() => {
    if (!selectedSlot) return null;
    if (selectedSlot.discount_amount_minor !== undefined && selectedSlot.discount_amount_minor !== null) {
      const parsed = Number(selectedSlot.discount_amount_minor);
      return Number.isFinite(parsed) ? Math.floor(parsed / 10) : null;
    }
    return selectedSlot.has_discount === false ? 0 : null;
  }, [selectedSlot]);

  const selectedSlotFinalPrice = useMemo(() => {
    if (!selectedSlot) return null;
    // The availability response already contains the server's schedule-adjusted
    // final price. Prefer it over recomputing a different price locally.
    if (selectedSlot.final_price_minor !== undefined && selectedSlot.final_price_minor !== null) {
      const parsed = Number(selectedSlot.final_price_minor);
      return Number.isFinite(parsed) ? Math.floor(parsed / 10) : null;
    }
    if (selectedSlotBasePrice === null || selectedSlotDiscountAmount === null) return null;
    return Math.max(0, selectedSlotBasePrice - selectedSlotDiscountAmount);
  }, [selectedSlot, selectedSlotBasePrice, selectedSlotDiscountAmount]);

  const promoDiscountAmount = appliedPromo?.discountAmount ?? 0;
  // Before a hold exists there is no authoritative booking snapshot. This is
  // explicitly an estimate; checkout uses the snapshot returned by the server.
  const finalPayableAmount = selectedSlotFinalPrice === null
    ? null
    : Math.max(0, selectedSlotFinalPrice - promoDiscountAmount);

  // Live Wallet Balance Query. An unavailable balance is unknown, never a
  // fabricated positive balance or a fabricated deficit.
  const walletQuery = useQuery({
    queryKey: ["consultation-wallet-entitlements"],
    queryFn: async () => {
      const { data } = await apiClient.get<any>("/consultation-commerce/wallet");
      return data;
    },
  });

  const walletCashBalance = useMemo(() => {
    const raw = walletQuery.data?.cash_minor;
    return raw === undefined || raw === null ? null : Math.floor(Number(raw) / 10);
  }, [walletQuery.data]);

  const isWalletSufficient =
    walletCashBalance !== null &&
    finalPayableAmount !== null &&
    walletCashBalance >= finalPayableAmount;
  const deficitAmount =
    walletCashBalance === null || finalPayableAmount === null
      ? null
      : Math.max(0, finalPayableAmount - walletCashBalance);

  const validatePromoMutation = useMutation({
    mutationFn: (code: string) => {
      if (selectedSlotBasePrice === null) {
        return Promise.reject(new Error("BASE_PRICE_UNAVAILABLE"));
      }
      return bookingApi.validatePromotion({
        code,
        provider_user_id: providerUserId,
        base_amount_minor: selectedSlotBasePrice * 10,
      });
    },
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
  const holdExpiryRefreshRef = useRef<string | null>(null);

  // ── Queries ──
  const availabilityQuery = useQuery({
    queryKey: ["booking-availability", providerUserId, serviceTypeKey],
    refetchInterval: 10000,
    queryFn: () => {
      if (!providerUserId || !serviceTypeKey || !serviceKeyAuthorized) {
        return Promise.resolve([]);
      }
      return bookingApi.listAvailability(providerUserId, {
        service_type_key: serviceTypeKey,
      });
    },
    enabled: Boolean(
      providerUserId && serviceTypeKey && serviceKeyAuthorized,
    ),
  });

  const myBookingsQuery = useQuery({
    queryKey: ["booking-mine"],
    refetchInterval: 10000,
    queryFn: () => bookingApi.listMine(),
  });

  const bookingsList = useMemo<BookingDto[]>(
    () => myBookingsQuery.data || [],
    [myBookingsQuery.data],
  );
  const routeBooking =
    routeBookingFromParams ||
    (params.bookingId
      ? bookingsList.find((booking) => booking.booking_id === params.bookingId) || null
      : null);
  const refetchMyBookings = myBookingsQuery.refetch;

  // Selected Attendee Display Name
  const selectedAttendeeDisplayName = useMemo(() => {
    if (attendeeCategory === "self") return `${selfName} (خودم)`;
    if (attendeeCategory === "circle" && selectedConnection) {
      const alias = customizationStore.getAlias(
        selectedConnection.id,
        selectedConnection.counterparty_display_name ||
          selectedConnection.display_name ||
          "همراه درمانی",
      );
      return `${alias} (همراه درمان)`;
    }
    if (attendeeCategory === "local") {
      const localMatch = localProfiles.find(
        (lp) => lp.id === selectedRecipientId,
      );
      if (localMatch) return `${localMatch.name} (${localMatch.relationship})`;
    }
    return "—";
  }, [
    attendeeCategory,
    selectedConnection,
    selectedRecipientId,
    selfName,
    customizationStore,
    localProfiles,
  ]);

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
            bookingMatchesSelectedRecipient(b) &&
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
  }, [availabilityQuery.data, bookingsList, bookingMatchesSelectedRecipient]);

  // Set default selected date (first date that has capacity)
  useEffect(() => {
    const timeout = setTimeout(() => {
    if (!selectedDateStr && upcomingPersianDays.length > 0) {
      const firstAvailable = upcomingPersianDays.find((d) => d.hasCapacity);
      if (firstAvailable) {
        setSelectedDateStr(firstAvailable.dateStr);
      } else {
        setSelectedDateStr(upcomingPersianDays[0].dateStr);
      }
    }
    }, 0);
    return () => clearTimeout(timeout);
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
    const timeout = setTimeout(() => {
    if (activePeriodSlots.length === 0) {
      if (timeBucketedSlots.morning.length > 0) {
        setSelectedPeriod("morning");
      } else if (timeBucketedSlots.afternoon.length > 0) {
        setSelectedPeriod("afternoon");
      } else if (timeBucketedSlots.evening.length > 0) {
        setSelectedPeriod("evening");
      }
    }
    }, 0);
    return () => clearTimeout(timeout);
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

  const initialSlotParam = route.params?.slot;
  const initialSlotIdParam =
    route.params?.initialSlotId ||
    route.params?.slotId ||
    initialSlotParam?.slot_id;
  useEffect(() => {
    const timeout = setTimeout(() => {
    const allSlots = availabilityQuery.data || [];
    if (allSlots.length === 0 && !routeBooking?.slot_id) return;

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

    // Priority 1: A route-supplied booking is the edit target. Its current
    // slot must win over the earliest available slot, even when that slot is
    // no longer offered as available because it is already occupied.
    if (routeBooking?.slot_id && !hasInitializedDefaultSlotRef.current) {
      const embeddedSlot: any = (routeBooking as any).slot || null;
      // Only current server slot fields can reconstruct an edit target. A
      // pricing snapshot is historical evidence, not a replacement for a
      // missing linked slot row.
      const currentStartsAt =
        routeBooking.slot_starts_at || routeBooking.starts_at || null;
      const currentEndsAt =
        routeBooking.slot_ends_at || routeBooking.ends_at || null;
      const routeSlot: AvailabilitySlotDto | null =
        allSlots.find((slot) => slot.slot_id === routeBooking.slot_id) ||
        (currentStartsAt && currentEndsAt
          ? {
              slot_id: routeBooking.slot_id,
              provider_user_id: routeBooking.provider_user_id || providerUserId,
              starts_at: String(currentStartsAt),
              ends_at: String(currentEndsAt),
              status: "AVAILABLE",
              capacity_total: 1,
              capacity_reserved: 1,
              remaining_capacity: 0,
              provider_timezone: routeBooking.provider_timezone || "Asia/Tehran",
              display_starts_at: String(currentStartsAt),
              display_ends_at: String(currentEndsAt),
              display_timezone: routeBooking.provider_timezone || "Asia/Tehran",
              modality: routeBooking.slot_modality || embeddedSlot?.modality || null,
              service_type_key:
                routeBooking.slot_service_type_key ||
                embeddedSlot?.service_type_key ||
                null,
              location_id:
                routeBooking.slot_location_id ||
                routeBooking.location_id ||
                embeddedSlot?.location_id ||
                null,
              location_title:
                routeBooking.clinic_name || embeddedSlot?.location_title || null,
              location_address:
                routeBooking.location_address || embeddedSlot?.location_address || null,
            }
          : null);
      hasInitializedDefaultSlotRef.current = true;
      if (routeSlot) {
        setSelectedDateStr(routeSlot.starts_at.slice(0, 10));
        setSelectedSlot(routeSlot);
        const timeHHMM = extractSlotTimeHHMM(routeSlot);
        const hour = parseInt(timeHHMM.split(":")[0], 10);
        if (!isNaN(hour)) {
          if (hour < 12) setSelectedPeriod("morning");
          else if (hour >= 12 && hour < 17) setSelectedPeriod("afternoon");
          else setSelectedPeriod("evening");
        }
      } else {
        // Do not silently select another available slot when the edit target's
        // identity is broken; the user must reload/repair the booking first.
        setSelectedSlot(null);
      }
      return;
    }

    if (!hasInitializedDefaultSlotRef.current) {
      // Priority 2: If user already has an active hold for this doctor
      const activeHold = bookingsList.find(
        (b) =>
          b.provider_user_id === providerUserId &&
          b.service_type_key === serviceTypeKey &&
          bookingMatchesSelectedRecipient(b) &&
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

      // Priority 3: Earliest available slot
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
    }, 0);
    return () => clearTimeout(timeout);
  }, [
    initialSlotIdParam,
    initialSlotParam,
    earliestAvailableSlot,
    bookingsList,
    routeBooking,
    providerUserId,
    bookingMatchesSelectedRecipient,
    availabilityQuery.data,
  ]);

  // Keep shift tab (morning/afternoon/evening) in sync with selectedSlot
  useEffect(() => {
    const timeout = setTimeout(() => {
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
    }, 0);
    return () => clearTimeout(timeout);
  }, [selectedSlot]);

  // Refresh server state once when the local countdown reaches zero. The
  // server remains authoritative if its clock or payment state differs.
  const [currentTimestamp, setCurrentTimestamp] = useState<number>(() => Date.now());

  useEffect(() => {
    const hasActiveHold = bookingsList.some(
      (b) =>
        b.status === "HELD" &&
        b.hold_expires_at &&
        new Date(b.hold_expires_at).getTime() > Date.now(),
    );

    if (!hasActiveHold) return;
    let expiryInvalidated = false;
    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTimestamp(now);
      const stillHasActiveHold = bookingsList.some(
        (b) =>
          b.status === "HELD" &&
          b.hold_expires_at &&
          new Date(b.hold_expires_at).getTime() > now,
      );
      if (!stillHasActiveHold && !expiryInvalidated) {
        expiryInvalidated = true;
        void queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
        void queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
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

  const handleDateSelect = (dateStr: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setSelectedDateStr(dateStr);
    setSelectedSlot(null);
  };

  const handleSlotSelect = (slot: AvailabilitySlotDto) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      haptics.selection();

      // If user already has an active hold and is not in edit mode, prompt them politely
      if (
        activeHoldForThisDoctor &&
        slot.slot_id !== activeHoldForThisDoctor.slot_id &&
        !isEditingBooking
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
  };

  // ── Active Hold strictly for this user and this specific doctor ──
  const activeHoldForThisDoctor = bookingsList.find(
    (b) =>
      (b.provider_user_id === providerUserId || !b.provider_user_id) &&
      b.service_type_key === serviceTypeKey &&
      bookingMatchesSelectedRecipient(b) &&
      b.status === "HELD" &&
      b.hold_expires_at &&
      new Date(b.hold_expires_at).getTime() > currentTimestamp,
  );

  const routeEditableBooking =
    routeBooking &&
    ["HELD", "CONFIRMED"].includes(routeBooking.status) &&
    (routeBooking.provider_user_id === providerUserId || !routeBooking.provider_user_id) &&
    routeBooking.service_type_key === serviceTypeKey
      ? routeBooking
      : null;
  // A route-supplied confirmed booking is an edit target too. It must never
  // fall through to the new-hold flow just because it is not a HELD row.
  const isEditingBooking = Boolean(
    routeEditableBooking || (activeHoldForThisDoctor && isEditingHold),
  );
  const editingBooking = routeEditableBooking || activeHoldForThisDoctor || null;
  const isConfirmedBookingEdit = editingBooking?.status === "CONFIRMED";
  const routeRecipientName = routeEditableBooking
    ? routeEditableBooking.subject_display_name ||
      routeEditableBooking.patient_name ||
      (isSelfBookingSubject(routeEditableBooking, accountUserId)
        ? `${selfName} (خودم)`
        : "دریافت‌کننده نوبت")
    : null;

  const incompleteHoldSecLeft = !activeHoldForThisDoctor?.hold_expires_at
    ? 0
    : Math.max(
        0,
        Math.floor(
          (new Date(activeHoldForThisDoctor.hold_expires_at).getTime() - currentTimestamp) / 1000,
        ),
      );
  const incompleteHoldRemainingFormatted = formatTimer(incompleteHoldSecLeft);
  const incompleteHoldSlot = !activeHoldForThisDoctor
    ? null
    : (availabilityQuery.data || []).find((s) => s.slot_id === activeHoldForThisDoctor.slot_id) || null;

  const incompleteHoldSolarDate = (() => {
    if (!activeHoldForThisDoctor) return "—";
    if (incompleteHoldSlot?.starts_at) {
      const d = new Date(incompleteHoldSlot.starts_at);
      try {
        const dayOfWeek = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long" }).format(d);
        const dayNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" }).format(d);
        const monthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long" }).format(d);
        const yearNumber = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(d);
        return `${dayOfWeek} ${toPersianDigits(dayNumber)} ${monthName} ${toPersianDigits(yearNumber)}`;
      } catch {
        return formatSolarDateHelper(incompleteHoldSlot.starts_at);
      }
    }
    return currentSelectedDayObj
      ? `${currentSelectedDayObj.dayOfWeek} ${toPersianDigits(currentSelectedDayObj.dayNumber)} ${currentSelectedDayObj.monthName}`
      : "—";
  })();

  const incompleteHoldTime = incompleteHoldSlot
    ? formatSlotTimeHelper(incompleteHoldSlot)
    : "—";

  const incompleteHoldRecipientName = (() => {
    if (!activeHoldForThisDoctor) return selectedAttendeeDisplayName;
    if (activeHoldForThisDoctor.subject_display_name) {
      return activeHoldForThisDoctor.subject_display_name;
    }
    if (isSelfBookingSubject(activeHoldForThisDoctor, accountUserId)) {
      return `${selfName} (خودم)`;
    }
    const conn = connectionForBooking(connections, activeHoldForThisDoctor);
    if (conn) {
      const alias = customizationStore.getAlias(
        conn.id,
        conn.counterparty_display_name || conn.display_name || "همراه درمان",
      );
      return `${alias} (همراه درمان)`;
    }
    const localRef = localRecipientRefForBooking(activeHoldForThisDoctor);
    const loc = localProfiles.find((lp) => lp.id === localRef);
    if (loc) return `${loc.name} (${loc.relationship})`;
    return selectedAttendeeDisplayName;
  })();

  // Clear active hold state when booking in server list is confirmed or cancelled
  useEffect(() => {
    if (!activeHoldBooking) return;
    const match = bookingsList.find((b: any) => b.booking_id === activeHoldBooking.booking_id);
    if (match && match.status !== "HELD") {
      const reset = setTimeout(() => setActiveHoldBooking(null), 0);
      return () => clearTimeout(reset);
    }
  }, [bookingsList, activeHoldBooking]);

  // ── Countdown Timer for Active Hold ──
  useEffect(() => {
    if (!activeHoldBooking?.hold_expires_at || activeHoldBooking.status !== "HELD") return;
    const updateCountdown = () => {
      const latest = bookingsList.find(
        (b: any) => b.booking_id === activeHoldBooking.booking_id,
      );
      if (latest && latest.status !== "HELD") {
        setActiveHoldBooking(null);
        return;
      }
      const msLeft = new Date(activeHoldBooking.hold_expires_at!).getTime() - Date.now();
      const sec = Math.max(0, Math.floor(msLeft / 1000));
      if (sec === 0) {
        const refreshKey = `${activeHoldBooking.booking_id}:${activeHoldBooking.hold_expires_at}`;
        if (holdExpiryRefreshRef.current !== refreshKey) {
          holdExpiryRefreshRef.current = refreshKey;
          void refetchMyBookings();
          void queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
        }
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [activeHoldBooking, bookingsList, refetchMyBookings, queryClient]);

  const selectedLocalRecipient =
    attendeeCategory === "local"
      ? localProfiles.find((profile) => profile.id === selectedRecipientId)
      : undefined;
  const legalRepresentationRequired = Boolean(
    selectedLocalRecipient && !legalRepresentationAcknowledged,
  );

  const getBookingHoldPayload = (slot: AvailabilitySlotDto): CreateBookingHoldPayload => {
    if (!providerUserId || !slot.slot_id) throw new Error("BOOKING_TARGET_REQUIRED");
    if (!serviceTypeKey || !serviceKeyAuthorized) {
      throw new Error("SERVICE_TYPE_REQUIRED");
    }
    if (slot.service_type_key && slot.service_type_key !== serviceTypeKey) {
      throw new Error("SLOT_SERVICE_TYPE_MISMATCH");
    }
    const base = {
      provider_user_id: providerUserId,
      slot_id: slot.slot_id,
      service_type_key: serviceTypeKey,
      idempotency_key: newIdempotencyKey(),
    };

    if (attendeeCategory === "self") {
      // The server binds self to the authenticated actor. Do not send a
      // profile id (or any client-selected subject) in this branch.
      return { ...base, subject_mode: "self" };
    }

    if (attendeeCategory === "circle") {
      const connectedMatch = selectedConnection;
      if (!connectedMatch) throw new Error("CARE_CIRCLE_RECIPIENT_REQUIRED");
      if (!canBookForCompanion(connectedMatch)) {
        throw new Error("CARE_CIRCLE_BOOKING_PERMISSION_REQUIRED");
      }
      const patientUserId = connectionPatientUserId(connectedMatch);
      if (!patientUserId || !connectedMatch.id) {
        throw new Error("CARE_CIRCLE_RECIPIENT_REQUIRED");
      }
      return {
        ...base,
        subject_mode: "circle",
        patient_user_id: patientUserId,
        care_circle_connection_id: connectedMatch.id,
      };
    }

    if (attendeeCategory === "local") {
      const localMatch = selectedLocalRecipient;
      if (!localMatch) throw new Error("RECIPIENT_NOT_FOUND");
      if (!legalRepresentationAcknowledged) {
        throw new Error("LEGAL_REPRESENTATION_AFFIRMATION_REQUIRED");
      }
      return {
        ...base,
        subject_mode: "new",
        new_patient_details: buildNewPatientDetails(
          localMatch,
          legalRepresentationAcknowledged,
        ),
      };
    }

    throw new Error("RECIPIENT_NOT_FOUND");
  };

  const handleResumeIncompleteCheckout = () => {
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
      serviceTypeKey: activeHoldForThisDoctor.service_type_key || serviceTypeKey,
      recipientName: incompleteHoldRecipientName,
      recipientRelationship: (activeHoldForThisDoctor?.pricing_snapshot?.patient_relationship as string) || (attendeeCategory === "self" ? "بیمار اصلی" : ""),
      solarDateString: incompleteHoldSolarDate,
      timeString: `ساعت ${incompleteHoldTime}`,
      locationName: selectedSlot?.location_address || activeHoldForThisDoctor?.location_address || "—",
      initialHoldExpiresAt: activeHoldForThisDoctor.hold_expires_at,
    });
  };

  const handleStartEditingHold = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setIsEditingHold(true);
    if (incompleteHoldSlot) {
      setSelectedDateStr(incompleteHoldSlot.starts_at.slice(0, 10));
      setSelectedSlot(incompleteHoldSlot);
    }
  };

  const handleCancelEditingHold = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptics.selection();
    setIsEditingHold(false);
  };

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
      const payload = getBookingHoldPayload(slot);
      return bookingApi.createHold(payload);
    },
    onSuccess: (booking) => {
      haptics.success();

      // Determine recipient details
      let recName = "—";
      let recRel = "";
      if (attendeeCategory === "self") {
        recName = selfPatient ? selfName : "—";
        recRel = selfPatient ? "بیمار اصلی" : "";
      } else {
        const connectedMatch = selectedConnection;
        if (connectedMatch) {
          recName =
            connectedMatch.counterparty_display_name ||
            connectedMatch.target_person_name ||
            connectedMatch.alias ||
            "—";
          recRel = connectedMatch.relationship || "همراه درمان";
        } else {
          const localMatch = selectedLocalRecipient;
          if (localMatch) {
            recName = localMatch.name;
            recRel = localMatch.relationship;
          }
        }
      }

      // Keep the server DTO unchanged. Display-only recipient and slot metadata
      // belong in navigation params, not in the persisted pricing snapshot.
      const holdWithExpiry: BookingDto = { ...booking };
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
        serviceTypeKey: booking.service_type_key || serviceTypeKey,
        recipientName: recName,
        recipientRelationship: recRel,
        locationName: selectedSlot?.location_address || booking.location_address || "—",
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
  const handleProceedToCheckout = () => {
    if (!selectedSlot) return;
    if (routeEditableBooking) {
      Toast.show({
        type: "info",
        text1: "نوبت موجود در حال ویرایش است",
        text2: "لطفاً تغییرات را با دکمه ثبت تغییرات ثبت کنید.",
      });
      return;
    }
    if (!serviceTypeKey || !serviceKeyAuthorized) {
      Toast.show({
        type: "error",
        text1: "خدمت مجاز انتخاب نشده",
        text2: "لطفاً یک خدمت تأییدشده برای این پزشک انتخاب کنید.",
      });
      return;
    }
    if (legalRepresentationRequired) {
      haptics.error();
      Toast.show({
        type: "error",
        text1: "تأییدیه نمایندگی لازم است",
        text2: "پیش از ثبت نوبت برای این فرد، تأیید نمایندگی قانونی یا ولایت قهری را فعال کنید.",
      });
      return;
    }
    if (selectedSlot.service_type_key && selectedSlot.service_type_key !== serviceTypeKey) {
      haptics.error();
      Toast.show({
        type: "error",
        text1: "اسلات با خدمت انتخاب‌شده همخوان نیست",
        text2: "اسلات را دوباره از فهرست خدمت مجاز انتخاب کنید.",
      });
      return;
    }

    // Check if we already have an active hold for this slot
    const activeHold = bookingsList.find(
      (b) =>
        b.provider_user_id === providerUserId &&
        b.service_type_key === serviceTypeKey &&
        b.slot_id === selectedSlot.slot_id &&
        bookingMatchesSelectedRecipient(b) &&
        b.status === "HELD" &&
        (!b.hold_expires_at || new Date(b.hold_expires_at).getTime() > Date.now()),
    );

    if (activeHold) {
      haptics.success();
      const holdWithExpiry = {
        ...activeHold,
        hold_expires_at: activeHold.hold_expires_at,
      };

      // Determine recipient details
      let recName = "—";
      let recRel = "";
      if (attendeeCategory === "self") {
        recName = selfPatient ? selfName : "—";
        recRel = selfPatient ? "بیمار اصلی" : "";
      } else {
        const connectedMatch = selectedConnection;
        if (connectedMatch) {
          recName =
            connectedMatch.counterparty_display_name ||
            connectedMatch.target_person_name ||
            connectedMatch.alias ||
            "—";
          recRel = connectedMatch.relationship || "همراه درمان";
        } else {
          const localMatch = selectedLocalRecipient;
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
        serviceTypeKey: activeHold.service_type_key || serviceTypeKey,
        recipientName: recName,
        recipientRelationship: recRel,
        locationName: selectedSlot?.location_address || activeHold.location_address || "—",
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
  };

  const handleConfirmEditedBooking = async () => {
    if (!serviceTypeKey || !serviceKeyAuthorized) {
      Toast.show({
        type: "error",
        text1: "خدمت نوبت مجاز نیست",
        text2: "تغییر زمان بدون خدمت تأییدشده انجام نمی‌شود.",
      });
      return;
    }
    if (!selectedSlot) {
      Toast.show({
        type: "error",
        text1: "انتخاب ساعت ویزیت الزامی است",
        text2: "لطفاً یکی از ساعت‌های فعال پزشک را انتخاب فرمایید.",
      });
      return;
    }
    if (!editingBooking) {
      Toast.show({
        type: "error",
        text1: "اطلاعات نوبت در دسترس نیست",
        text2: "لطفاً دوباره از صفحه نوبت‌های خود وارد شوید.",
      });
      return;
    }
    if (selectedSlot.service_type_key && selectedSlot.service_type_key !== serviceTypeKey) {
      Toast.show({
        type: "error",
        text1: "اسلات با خدمت نوبت همخوان نیست",
        text2: "برای جابه‌جایی، یک اسلات از همان خدمت انتخاب کنید.",
      });
      return;
    }

    // A route-supplied booking keeps its server-owned recipient. The
    // reschedule endpoint changes time only; it must not silently change the
    // patient or guardian identity.
    if (legalRepresentationRequired && !routeEditableBooking) {
      haptics.error();
      Toast.show({
        type: "error",
        text1: "تأییدیه نمایندگی لازم است",
        text2: "پیش از ثبت نوبت برای این فرد، تأیید نمایندگی قانونی یا ولایت قهری را فعال کنید.",
      });
      return;
    }
    haptics.selection();

    let recName = routeRecipientName || "—";
    let recRel = "";
    if (!routeEditableBooking) {
      if (attendeeCategory === "self") {
        recName = selfPatient ? selfName : "—";
        recRel = selfPatient ? "بیمار اصلی" : "";
      } else {
        const connectedMatch = selectedConnection;
        if (connectedMatch) {
          recName =
            connectedMatch.counterparty_display_name ||
            connectedMatch.target_person_name ||
            connectedMatch.alias ||
            "—";
          recRel = connectedMatch.relationship || "همراه درمان";
        } else {
          const localMatch = selectedLocalRecipient;
          if (localMatch) {
            recName = localMatch.name;
            recRel = localMatch.relationship;
          }
        }
      }
    }

    const activeDate = upcomingPersianDays.find(
      (d) => d.dateStr === selectedDateStr,
    );
    const solarDateStr = activeDate
      ? `${activeDate.dayOfWeek} ${toPersianDigits(activeDate.dayNumber)} ${activeDate.monthName}`
      : formatSolarDateHelper(selectedSlot.starts_at);
    const timeStr = `ساعت ${formatSlotTimeHelper(selectedSlot)}`;

    let targetBooking = editingBooking;
    if (selectedSlot.slot_id !== editingBooking.slot_id) {
      try {
        targetBooking = await rescheduleHoldMutation.mutateAsync({
          bookingId: editingBooking.booking_id,
          newSlotId: selectedSlot.slot_id,
        });
      } catch {
        Toast.show({
          type: "error",
          text1: "تغییر زمان ثبت نشد",
          text2: "نوبت قبلی حفظ شد؛ اسلات و خدمت را دوباره بررسی کنید.",
        });
        return;
      }
    }

    // A confirmed appointment becomes RESCHEDULED on the server and needs
    // appointment tracking/confirmation, not a second payment checkout.
    if (isConfirmedBookingEdit || targetBooking.status === "RESCHEDULED") {
      await queryClient.invalidateQueries({
        queryKey: ["booking-detail", targetBooking.booking_id],
      });
      await queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      Toast.show({
        type: "success",
        text1: "زمان نوبت به‌روزرسانی شد",
        text2: "وضعیت جدید نوبت از سرور پیگیری می‌شود.",
      });
      navigation.navigate(Routes.Consultation.AppointmentDetail, {
        bookingId: targetBooking.booking_id,
      });
      return;
    }

    navigation.navigate(Routes.Consultation.Checkout, {
      bookingId: targetBooking.booking_id,
      booking: targetBooking,
      slot: selectedSlot,
      slotId: selectedSlot.slot_id,
      providerUserId: providerUserId,
      doctorName: doctorName,
      doctorSpecialty: doctorSpecialty,
      doctorAvatarUrl: doctorAvatarUrl,
      serviceTypeKey: targetBooking.service_type_key || serviceTypeKey,
      recipientName: recName,
      recipientRelationship: recRel,
      solarDateString: solarDateStr,
      timeString: timeStr,
      locationName:
        selectedSlot.location_address ||
        targetBooking.location_address ||
        "—",
      initialHoldExpiresAt: targetBooking.hold_expires_at,
    });
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Screen Header ── */}
      <SettingsHeader
        title="رزرو نوبت پزشک"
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

            </View>
          </View>
        </Card>

        {providerUserId ? (
          <Card variant="default" padding="md" style={styles.doctorHeaderCard}>
            <AppText variant="labelLg" weight="bold" color="primary" style={{ textAlign: "right" }}>
              نوع خدمت
            </AppText>
            {providerServicesQuery.isLoading ? (
              <AppText variant="bodySm" color="secondary" style={{ textAlign: "right", marginTop: 8 }}>
                در حال دریافت خدمات مجاز…
              </AppText>
            ) : providerServicesQuery.isError ? (
              <AppText variant="bodySm" color="error" style={{ textAlign: "right", marginTop: 8 }}>
                دریافت خدمات مجاز ممکن نشد؛ بدون خدمت تأییدشده نمی‌توان نوبت ثبت کرد.
              </AppText>
            ) : providerServices.length === 0 ? (
              <AppText variant="bodySm" color="error" style={{ textAlign: "right", marginTop: 8 }}>
                خدمتی برای این پزشک در دسترس نیست.
              </AppText>
            ) : requestedServiceTypeKey && !serviceKeyAuthorized ? (
              <AppText variant="bodySm" color="error" style={{ textAlign: "right", marginTop: 8 }}>
                خدمت نوبت مجاز نیست؛ لطفاً از مسیر نوبت‌های خود دوباره وارد شوید.
              </AppText>
            ) : !requestedServiceTypeKey && providerServices.length > 1 ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                {providerServices.map((service) => {
                  const selected = service.service_type_key === serviceTypeKey;
                  return (
                    <Pressable
                      key={service.service_type_key}
                      accessibilityRole="button"
                      accessibilityLabel={`انتخاب ${service.title}`}
                      onPress={() => {
                        setServiceTypeKey(service.service_type_key);
                        setSelectedSlot(null);
                        hasInitializedDefaultSlotRef.current = false;
                      }}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.action.primary : theme.colors.border.secondary,
                        backgroundColor: selected ? theme.colors.background.tinted : theme.colors.background.surface,
                      }}
                    >
                      <AppText variant="bodySm" weight={selected ? "bold" : "medium"} color="primary" style={{ textAlign: "right" }}>
                        {service.title}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <AppText variant="bodySm" color="secondary" style={{ textAlign: "right", marginTop: 8 }}>
                {selectedProviderService?.title || "خدمت انتخاب نشده"}
              </AppText>
            )}
          </Card>
        ) : null}

        {/* 2. UNIFIED SECTION CARD: باکس رزرو نیمه‌کاره یا انتخاب تاریخ و ساعت ویزیت */}
        {activeHoldForThisDoctor && !isEditingHold && !routeEditableBooking ? (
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
            {isEditingBooking && (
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
                      {isConfirmedBookingEdit
                        ? "می‌توانید روز و ساعت نوبت را تغییر دهید؛ دریافت‌کننده نوبت از سرور حفظ می‌شود"
                        : "می‌توانید روز و ساعت رزرو موقت را تغییر دهید"}
                    </AppText>
                  </View>
                </View>

                {!routeEditableBooking ? (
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
                ) : null}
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
                  leftIcon="Sparkles"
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
                        b.service_type_key === serviceTypeKey &&
                        bookingMatchesSelectedRecipient(b) &&
                        b.slot_id === slot.slot_id &&
                        b.status === "HELD" &&
                        b.hold_expires_at &&
                        new Date(b.hold_expires_at).getTime() > currentTimestamp,
                    );
                    const isHeldByMe = Boolean(heldBooking);

                    const confirmedBooking = bookingsList.find(
                      (b) =>
                        (b.provider_user_id === providerUserId || !b.provider_user_id) &&
                        b.service_type_key === serviceTypeKey &&
                        bookingMatchesSelectedRecipient(b) &&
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
                          if (heldBooking?.hold_expires_at) {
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
                              if (isSelfBookingSubject(heldBooking, accountUserId)) {
                                recName = `${selfName} (خودم)`;
                              } else {
                                const conn = connectionForBooking(connections, heldBooking);
                                if (conn) {
                                  const alias = customizationStore.getAlias(conn.id, conn.counterparty_display_name || conn.display_name || "همراه درمان");
                                  recName = `${alias} (همراه درمان)`;
                                } else {
                                  const loc = localProfiles.find(
                                    (lp) =>
                                      lp.id ===
                                      localRecipientRefForBooking(heldBooking),
                                  );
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
                              if (isSelfBookingSubject(confirmedBooking, accountUserId)) {
                                recName = `${selfName} (خودم)`;
                              } else {
                                const conn = connectionForBooking(connections, confirmedBooking);
                                if (conn) {
                                  const alias = customizationStore.getAlias(conn.id, conn.counterparty_display_name || conn.display_name || "همراه درمان");
                                  recName = `${alias} (همراه درمان)`;
                                } else {
                                  const loc = localProfiles.find(
                                    (lp) =>
                                      lp.id ===
                                      localRecipientRefForBooking(confirmedBooking),
                                  );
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

        {routeEditableBooking ? (
          <Card variant="default" padding="lg" style={styles.attendeeSectionCard}>
            <View style={styles.sectionHeaderBetween}>
              <AppText variant="labelLg" weight="bold" color="primary">
                دریافت‌کننده نوبت
              </AppText>
            </View>
            <View style={styles.patientInfoBox}>
              <AppIcon name="UserCheck" size={18} color={theme.colors.action.primary} />
              <AppText variant="bodySm" weight="bold" color="primary" style={{ flex: 1, textAlign: "right" }}>
                {routeRecipientName || "دریافت‌کننده نوبت"}
              </AppText>
            </View>
            <AppText variant="captionSm" color="secondary" style={{ textAlign: "right", marginTop: 8 }}>
              برای حفظ هویت بیمار و مجوزهای نمایندگی، دریافت‌کننده در این ویرایش قابل تغییر نیست.
            </AppText>
          </Card>
        ) : (
          <>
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
                selectRecipient("me");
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
                const currentConnection = connections.find(
                  (c: any) => c.id === selectedRecipientId,
                );
                const nextConnection =
                  currentConnection ||
                  connections.find((c: any) => canBookForCompanion(c)) ||
                  connections[0];
                selectRecipient(nextConnection?.id ?? "");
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
                        const connId = c.id;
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
                              selectRecipient(connId);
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
                const currentLocal = localProfiles.find(
                  (lp) => lp.id === selectedRecipientId,
                );
                selectRecipient((currentLocal ?? localProfiles[0])?.id ?? "");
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
                              selectRecipient(lp.id);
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
                      navigation.navigate(Routes.Treatment.AddCareRecipient, {
                        returnFlow: "booking",
                        bookingParams: {
                          provider_user_id: providerUserId,
                          doctor_name: doctorName,
                          doctor_specialty: doctorSpecialty,
                          doctor_avatar_url: doctorAvatarUrl,
                          service_type_key: serviceTypeKey,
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
            {attendeeCategory === "local" && selectedLocalRecipient ? (
              <View style={styles.subListWrapper}>
                <Checkbox
                  checked={legalRepresentationAcknowledged}
                  onToggle={() => setLegalRepresentationAcknowledged((value) => !value)}
                  label="تأیید می‌کنم که برای ثبت نوبت این فرد تحت مراقبت، نمایندگی قانونی یا ولایت قهری دارم."
                  accessibilityLabel="تأیید نمایندگی قانونی برای فرد تحت مراقبت"
                />
              </View>
            ) : null}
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
          </>
        )}

        {/* 8. Primary Action CTA Button (Proceed to Confirmation / Checkout) */}
        <View style={styles.bookingActionBlock}>
          <Button
            title={
              isEditingBooking
                ? isConfirmedBookingEdit
                  ? "ثبت تغییرات و پیگیری نوبت"
                  : "ثبت تغییرات و انتقال به پرداخت"
                : activeHoldForThisDoctor
                  ? `تکمیل رزرو و پرداخت نهایی (${incompleteHoldRemainingFormatted})`
                  : !selectedSlot
                    ? "لطفاً ساعت ویزیت را انتخاب فرمایید"
                    : "ادامه و تأیید نوبت"
            }
            variant="primary"
            size="lg"
            fullWidth
            disabled={
              !serviceTypeKey ||
              !serviceKeyAuthorized ||
              (!selectedSlot && (isEditingBooking || !activeHoldForThisDoctor)) ||
              createHoldMutation.isPending ||
              rescheduleHoldMutation.isPending
            }
            loading={
              createHoldMutation.isPending || rescheduleHoldMutation.isPending
            }
            onPress={
              isEditingBooking
                ? handleConfirmEditedBooking
                : activeHoldForThisDoctor
                  ? handleResumeIncompleteCheckout
                  : handleProceedToCheckout
            }
            style={
              isEditingBooking || activeHoldForThisDoctor
                ? { backgroundColor: "#16A34A", borderColor: "#16A34A" }
                : undefined
            }
            textStyle={
              isEditingBooking || activeHoldForThisDoctor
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
                {formatTomansWithCurrency(selectedSlotBasePrice)}
              </AppText>
            </View>

            {selectedSlotDiscountAmount !== null && selectedSlotDiscountAmount > 0 && (
              <View style={styles.invoiceRow}>
                <AppText variant="bodySm" color="action">
                  {selectedSlot?.discount_badge || "تخفیف ویژه شیفت انتخاب‌شده"}
                </AppText>
                <AppText variant="bodySm" weight="bold" color="action">
                  - {formatTomans(selectedSlotDiscountAmount)} تومان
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
                  disabled={!promoCodeInput.trim() || selectedSlotBasePrice === null || validatePromoMutation.isPending}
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
                  name={walletCashBalance === null ? "AlertCircle" : isWalletSufficient ? "ShieldCheck" : "AlertCircle"}
                  size={20}
                  color={walletCashBalance !== null && isWalletSufficient ? "#059669" : "#D97706"}
                />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodySm" weight="bold" style={{ color: isWalletSufficient ? "#065F46" : "#92400E" }}>
                    {walletCashBalance === null
                      ? "موجودی کیف پول در دسترس نیست"
                      : finalPayableAmount === null
                        ? "مبلغ نهایی از سرور در دسترس نیست"
                        : isWalletSufficient
                          ? "پرداخت امن و آنی از کیف پول سلامت یارا"
                          : "کسری موجودی کیف پول سلامت"}
                  </AppText>
                  <AppText variant="captionSm" style={{ color: isWalletSufficient ? "#047857" : "#B45309", marginTop: 2 }}>
                    {walletCashBalance === null
                      ? "برای بررسی موجودی، صفحه کیف پول را باز کنید."
                      : `موجودی کیف پول شما: ${toPersianDigits(walletCashBalance.toLocaleString("fa-IR"))} تومان`}
                  </AppText>
                </View>
              </View>

              {walletCashBalance !== null && finalPayableAmount !== null && !isWalletSufficient && (
                <View style={styles.deficitPillRow}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#B45309" }}>
                    کسری برای پرداخت این نوبت:
                  </AppText>
                  <AppText variant="bodySm" weight="bold" style={{ color: "#D97706" }}>
                    {formatTomans(deficitAmount)} تومان
                  </AppText>
                </View>
              )}
            </View>

            <View style={styles.invoiceDivider} />

            {/* Final Payable */}
            <View style={styles.invoiceRowFinal}>
              <AppText variant="labelLg" weight="bold" color="primary">
                مبلغ تخمینی قبل از ثبت نوبت:
              </AppText>
              <AppText variant="headingSm" weight="bold" color="action">
                {formatTomansWithCurrency(finalPayableAmount)}
              </AppText>
            </View>
          </View>
        </ScrollView>

        <View style={{ paddingTop: theme.spacing.md, gap: theme.spacing.sm }}>
          <Button
            title="ادامه و پرداخت از کیف پول"
            variant="primary"
            size="lg"
            fullWidth
            disabled={finalPayableAmount === null}
            onPress={() => {
              setPreInvoiceSheetVisible(false);
              handleProceedToCheckout();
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
        <View style={styles.fullScreenProContainer}>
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
        </View>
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
                const solarDate = formatSolarDateHelper(slot?.starts_at);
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
                    recipientRelationship: (booking?.pricing_snapshot?.patient_relationship as string) || (attendeeCategory === "self" ? "بیمار اصلی" : ""),
                    solarDateString: solarDate,
                    timeString: `ساعت ${toPersianDigits(topHeldPopupInfo?.timeLabel || "")}`,
                    locationName: slot?.location_address || booking?.location_address || "—",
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
                  جزئیات نوبت قطعی شما
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  کد رهگیری: {confirmedAppointmentModalInfo?.booking?.booking_number || confirmedAppointmentModalInfo?.booking?.booking_id || "—"}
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
                  وضعیت نوبت:
                </AppText>
                <View style={styles.paidBadgePill}>
                  <AppText variant="captionSm" weight="bold" style={{ color: "#059669", fontSize: 11 }}>
                    {confirmedAppointmentModalInfo?.booking?.status || "—"}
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
      borderTopLeftRadius: theme.radius["2xl"],
      borderTopRightRadius: theme.radius["2xl"],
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
