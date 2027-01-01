/**
 * AppointmentManagementHubScreen — مرکز جامع مدیریت نوبت‌ها (نوبت‌های من)
 *
 * Implements full appointment lifecycle management fully aligned with the YARA Design System:
 * 1. 4 Tab Status Buckets:
 *    - پیش‌رو (Upcoming: CONFIRMED, RESCHEDULED, IN_PROGRESS)
 *    - در انتظار (Pending Action: HELD, PENDING_CONFIRMATION, PENDING_PAYMENT)
 *    - انجام‌شده (Completed: COMPLETED)
 *    - لغوشده (Cancelled: CANCELLED, EXPIRED, NO_SHOW, PAYMENT_FAILED, UNPAID_EXPIRED)
 * 2. Next Appointment Hero Card:
 *    - Doctor name, specialty, confirmed badge, preparation status
 *    - Persian solar date & time
 *    - Instant Action CTAs (Call / Online Video Room, Chat / Details)
 *    - Quick Tools (Calendar Export, Map Directions, Support, Receipt)
 * 3. Dual View Mode (Toggle):
 *    - List / Timeline View grouped by status & schedule
 *    - Integrated Jalali Monthly / Weekly Calendar View (Care Calendar style)
 * 4. Comprehensive Search & Filter Bar:
 *    - Multi-field text search (Doctor name, specialty, tracking number, patient name, clinic)
 *    - Advanced Modal filter by Modality (Online / In-Person) and Patient (Self / Care Circle)
 * 5. Quick Re-Booking (رزرو مجدد):
 *    - One-tap re-booking from past/cancelled visits directly into Doctor's Booking Screen
 * 6. Empty State:
 *    - Fully centered vertically in the viewport, transparent background (no card frame),
 *      no subtitle, single clean title and prominent «رزرو نوبت پزشک» button.
 * 7. Distinct Cancellation Reasons & Details:
 *    - Clean scheduled date and time displayed on every card.
 *    - Short informative status phrases without icons (e.g. «رزرو اولیه • عدم پرداخت در مهلت»،
 *      «خطای درگاه بانکی • کسر نشدن وجه»، «لغو توسط شما • استرداد به کیف پول»).
 *    - Refined, modern pill status badges for all cancellation types.
 */

import React, { useState, useMemo, useCallback } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  RefreshControl,
  Share,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";

import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { RotatingChevron } from "@/src/components/motion/RotatingChevron";
import {
  DirectionalReveal,
  type RevealDirection,
} from "@/src/components/motion/DirectionalReveal";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import { haptics } from "@/src/lib/haptics";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints/booking";
import { toPersianDigits } from "@/src/utils/digits";
import {
  getTodayJalaliDate,
  buildJalaliMonthGrid,
  getJalaliMonthLabel,
  getJalaliWeekdayLabel,
  isoDateToCalendarDate,
  isSameJalaliDate,
  type CalendarDateValue,
} from "@/src/shared/calendar/jalaliDate";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";
import { getServerBookingPresentation } from "@/src/features/consultation/utils/bookingPresentation";

type TabKey = "upcoming" | "pending" | "completed" | "cancelled";
type ViewMode = "list" | "calendar";

export type CancellationReasonType =
  | "UNPAID_EXPIRED" // رزرو اولیه بدون پرداخت (انقضای مهلت)
  | "PAYMENT_FAILED" // پرداخت ناموفق (خطای بانکی)
  | "CANCELLED_BY_PATIENT" // لغو شده توسط بیمار (استرداد وجه)
  | "CANCELLED_BY_DOCTOR" // لغو شده توسط پزشک (استرداد وجه)
  | "NO_SHOW" // عدم مراجعه
  | "NONE";

interface EnrichedAppointment {
  booking: BookingDto;
  bookingId: string;
  bookingNumber: string;
  doctorName: string;
  doctorSpecialty: string;
  doctorAvatarUrl?: string;
  clinicName: string;
  serviceTitle: string;
  patientName: string;
  patientRelationship?: string;
  locationAddress: string;
  startsAt: string;
  endsAt: string;
  dateLabel: string;
  timeLabel: string;
  timeRangeLabel: string;
  durationMinutes: number | null;
  amountPaidTomans: number | null;
  paymentReference: string;
  paymentMethod: string;
  isOnline: boolean;
  subjectMode: string | null;
  status: BookingDto["status"];
  isPrepared: boolean;
  cancellationType: CancellationReasonType;
}

const WEEKDAYS = [
  { key: "sat", label: "ش", full: "شنبه", isWeekend: false },
  { key: "sun", label: "ی", full: "یکشنبه", isWeekend: false },
  { key: "mon", label: "د", full: "دوشنبه", isWeekend: false },
  { key: "tue", label: "س", full: "سه‌شنبه", isWeekend: false },
  { key: "wed", label: "چ", full: "چهارشنبه", isWeekend: false },
  { key: "thu", label: "پ", full: "پنج‌شنبه", isWeekend: false },
  { key: "fri", label: "ج", full: "جمعه", isWeekend: true },
];

export function AppointmentManagementHubScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<TabKey>("upcoming");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedModalityFilter, setSelectedModalityFilter] = useState<"all" | "online" | "in_person">("all");
  const [selectedRecipientFilter, setSelectedRecipientFilter] = useState<"all" | "self" | "family">("all");

  // Jalali Calendar Navigation State
  const todayJalali = useMemo(() => getTodayJalaliDate(), []);
  const [calendarYear, setCalendarYear] = useState(todayJalali.year);
  const [calendarMonth, setCalendarMonth] = useState(todayJalali.month);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<CalendarDateValue>(todayJalali);
  const [isCalendarWeeklyMode, setIsCalendarWeeklyMode] = useState(false);
  // Month travel direction for the smooth grid slide animation.
  const [calendarRevealDirection, setCalendarRevealDirection] = useState<RevealDirection>("next");

  // Cancellation Modal State
  const [cancelTargetBooking, setCancelTargetBooking] = useState<EnrichedAppointment | null>(null);

  // Query User Bookings
  const {
    data: rawBookings = [],
    isLoading,
    isRefetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["booking-mine"],
    queryFn: () => bookingApi.listMine(),
    staleTime: 0,
    gcTime: 300000,
    refetchInterval: 10000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // Cancel Booking Mutation
  const cancelMutation = useMutation({
    mutationFn: async ({ bookingId, reason }: { bookingId: string; reason: string }) => {
      return bookingApi.cancel(bookingId, reason);
    },
    onSuccess: (updatedBooking) => {
      haptics.selection();
      setCancelTargetBooking(null);
      queryClient.setQueryData(["booking-detail", updatedBooking.booking_id], updatedBooking);
      queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      Toast.show({
        type: "info",
        text1: "وضعیت نوبت به‌روزرسانی شد",
        text2: updatedBooking.status === "CANCELLED"
          ? "لغو طبق پاسخ سرور ثبت شد؛ وضعیت ظرفیت از سرور بازبینی می‌شود."
          : `وضعیت فعلی سرور: ${updatedBooking.status}`,
      });
    },
    onError: (err: any) => {
      haptics.error();
      Toast.show({
        type: "error",
        text1: "خطا در لغو نوبت",
        text2: err?.message || "امکان لغو این نوبت وجود ندارد.",
      });
    },
  });

  // Enrich only server-returned bookings; missing metadata remains unknown.
  const enrichedList: EnrichedAppointment[] = useMemo(() => {
    if (rawBookings.length === 0) return [];

    return rawBookings.map((b: BookingDto) => {
      const snapshot = (b.pricing_snapshot || {}) as Record<string, any>;
      const presentation = getServerBookingPresentation(b);

      let cancellationType: CancellationReasonType = "NONE";
      if (
        b.status === "EXPIRED" ||
        snapshot.cancellation_type === "UNPAID_EXPIRED"
      ) {
        cancellationType = "UNPAID_EXPIRED";
      } else if (
        snapshot.cancellation_type === "PAYMENT_FAILED" ||
        snapshot.payment_status === "FAILED" ||
        (b as any).payment_status === "FAILED"
      ) {
        cancellationType = "PAYMENT_FAILED";
      } else if (b.status === "NO_SHOW") {
        cancellationType = "NO_SHOW";
      } else if (b.status === "CANCELLED" || b.status === "REJECTED") {
        cancellationType =
          snapshot.cancelled_by === "provider" || b.status === "REJECTED"
            ? "CANCELLED_BY_DOCTOR"
            : "CANCELLED_BY_PATIENT";
      }

      return {
        booking: b,
        bookingId: b.booking_id,
        bookingNumber: presentation.bookingNumber,
        doctorName: presentation.doctorName,
        doctorSpecialty: presentation.doctorSpecialty,
        doctorAvatarUrl: presentation.doctorAvatarUrl,
        clinicName: presentation.clinicName,
        serviceTitle: presentation.serviceTitle,
        patientName: presentation.patientName,
        patientRelationship: presentation.patientRelationship || undefined,
        locationAddress: presentation.locationAddress,
        startsAt: presentation.startsAt,
        endsAt: presentation.endsAt,
        dateLabel: presentation.dateLabel,
        timeLabel: presentation.timeLabel,
        timeRangeLabel: presentation.timeRangeLabel,
        durationMinutes: presentation.durationMinutes,
        amountPaidTomans: presentation.amountPaidTomans,
        paymentReference: presentation.paymentReference,
        paymentMethod: presentation.paymentMethod,
        isOnline: presentation.isOnline,
        subjectMode: presentation.subjectMode,
        status: b.status,
        isPrepared: (b as any).is_prepared === true,
        cancellationType,
      };
    });
  }, [rawBookings]);

  // Tab Counts
  const counts = useMemo(() => {
    return {
      upcoming: enrichedList.filter((a) =>
        ["CONFIRMED", "RESCHEDULED", "IN_PROGRESS"].includes(a.status),
      ).length,
      pending: enrichedList.filter((a) =>
        ["HELD", "PENDING_CONFIRMATION", "PENDING_PAYMENT" as any].includes(a.status),
      ).length,
      completed: enrichedList.filter((a) => a.status === "COMPLETED").length,
      cancelled: enrichedList.filter((a) =>
        ["CANCELLED", "EXPIRED", "NO_SHOW"].includes(a.status),
      ).length,
    };
  }, [enrichedList]);

  // Filtered by Tab, Search & Modal filters
  const tabFilteredList = useMemo(() => {
    return enrichedList.filter((item) => {
      // 1. Tab Status Gating
      if (activeTab === "upcoming") {
        if (!["CONFIRMED", "RESCHEDULED", "IN_PROGRESS"].includes(item.status)) return false;
      } else if (activeTab === "pending") {
        if (!["HELD", "PENDING_CONFIRMATION"].includes(item.status)) return false;
      } else if (activeTab === "completed") {
        if (item.status !== "COMPLETED") return false;
      } else if (activeTab === "cancelled") {
        if (!["CANCELLED", "EXPIRED", "NO_SHOW"].includes(item.status)) return false;
      }

      // 2. Modality Filter
      if (selectedModalityFilter === "online" && !item.isOnline) return false;
      if (selectedModalityFilter === "in_person" && item.isOnline) return false;

      // 3. Recipient / Patient Filter
      if (selectedRecipientFilter === "self" && item.subjectMode !== "self") return false;
      if (
        selectedRecipientFilter === "family" &&
        item.subjectMode !== "circle" &&
        item.subjectMode !== "new"
      ) return false;

      // 4. Multi-field Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesDoc = item.doctorName.toLowerCase().includes(q);
        const matchesSpec = item.doctorSpecialty.toLowerCase().includes(q);
        const matchesNum = item.bookingNumber.toLowerCase().includes(q);
        const matchesRef = item.paymentReference.toLowerCase().includes(q);
        const matchesPatient = item.patientName.toLowerCase().includes(q);
        const matchesClinic = item.clinicName.toLowerCase().includes(q);
        const matchesService = item.serviceTitle.toLowerCase().includes(q);
        const matchesAddress = item.locationAddress.toLowerCase().includes(q);

        if (
          !matchesDoc &&
          !matchesSpec &&
          !matchesNum &&
          !matchesRef &&
          !matchesPatient &&
          !matchesClinic &&
          !matchesService &&
          !matchesAddress
        ) {
          return false;
        }
      }

      return true;
    });
  }, [enrichedList, activeTab, selectedModalityFilter, selectedRecipientFilter, searchQuery]);

  // Next Upcoming Hero Appointment (first upcoming item)
  const nextUpcomingHero = useMemo(() => {
    if (activeTab !== "upcoming") return null;
    return (
      tabFilteredList.find((a) =>
        ["CONFIRMED", "RESCHEDULED", "IN_PROGRESS"].includes(a.status),
      ) || null
    );
  }, [tabFilteredList, activeTab]);

  // Remaining upcoming items if hero is rendered
  const listItemsToRender = useMemo(() => {
    if (activeTab === "upcoming" && nextUpcomingHero) {
      return tabFilteredList.filter((item) => item.bookingId !== nextUpcomingHero.bookingId);
    }
    return tabFilteredList;
  }, [tabFilteredList, activeTab, nextUpcomingHero]);

  // Set of Jalali day numbers that have appointments in the currently viewed month
  const monthAppointmentDays = useMemo(() => {
    const daysSet = new Set<number>();
    enrichedList.forEach((item) => {
      if (!item.startsAt) return;
      try {
        const j = isoDateToCalendarDate(item.startsAt.slice(0, 10));
        if (j.year === calendarYear && j.month === calendarMonth) {
          daysSet.add(j.day);
        }
      } catch {
        // Ignored
      }
    });
    return daysSet;
  }, [enrichedList, calendarYear, calendarMonth]);

  // Filter appointments for the selected calendar day
  const calendarDayAppointments = useMemo(() => {
    return enrichedList.filter((item) => {
      if (!item.startsAt) return false;
      try {
        const j = isoDateToCalendarDate(item.startsAt.slice(0, 10));
        const dateMatch = isSameJalaliDate(j, selectedCalendarDate);
        if (!dateMatch) return false;

        if (selectedModalityFilter === "online" && !item.isOnline) return false;
        if (selectedModalityFilter === "in_person" && item.isOnline) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchesDoc = item.doctorName.toLowerCase().includes(q);
          const matchesSpec = item.doctorSpecialty.toLowerCase().includes(q);
          const matchesNum = item.bookingNumber.toLowerCase().includes(q);
          const matchesPatient = item.patientName.toLowerCase().includes(q);
          if (!matchesDoc && !matchesSpec && !matchesNum && !matchesPatient) return false;
        }

        return true;
      } catch {
        return false;
      }
    });
  }, [enrichedList, selectedCalendarDate, selectedModalityFilter, searchQuery]);

  // Calendar Grid Cells with appointment indicators
  const calendarCells = useMemo(() => {
    return buildJalaliMonthGrid(calendarYear, calendarMonth, selectedCalendarDate);
  }, [calendarYear, calendarMonth, selectedCalendarDate]);

  // Visible cells: either all 42 or only the active week row
  const visibleGridCells = useMemo(() => {
    if (!isCalendarWeeklyMode) return calendarCells;
    const selectedIdx = calendarCells.findIndex(
      (c) => c.isCurrentMonth && c.day === selectedCalendarDate.day,
    );
    if (selectedIdx === -1) return calendarCells.slice(0, 7);
    const startRowIdx = Math.floor(selectedIdx / 7) * 7;
    return calendarCells.slice(startRowIdx, startRowIdx + 7);
  }, [calendarCells, isCalendarWeeklyMode, selectedCalendarDate]);

  const isFilterActive = selectedModalityFilter !== "all" || selectedRecipientFilter !== "all";

  // Navigation Handlers (Global ref safe navigation across all stacks)
  const handleOpenDetail = useCallback((item: EnrichedAppointment) => {
    haptics.selection();
    navigationRef.navigate(Routes.Root.Consultation as any, {
      screen: Routes.Consultation.AppointmentDetail,
      params: { bookingId: item.bookingId },
    });
  }, []);

  const handleRebookDoctor = useCallback((item: EnrichedAppointment) => {
    haptics.buttonPress();
    navigationRef.navigate(Routes.Root.Consultation as any, {
      screen: Routes.Consultation.Booking,
      params: {
        provider_user_id: item.booking.provider_user_id || "",
        doctor_name: item.doctorName,
        doctor_specialty: item.doctorSpecialty,
        doctor_avatar_url: item.doctorAvatarUrl,
        service_type_key: item.booking.service_type_key,
      },
    });
  }, []);

  // Doctor Booking Wizard Navigation CTA
  const handleGoToBookingWizard = useCallback(() => {
    haptics.buttonPress();
    navigationRef.navigate(Routes.Root.Consultation as any, {
      screen: Routes.Consultation.CareMatching,
      params: { role: "doctor" },
    });
  }, []);

  const handleExportCalendar = useCallback(async (item: EnrichedAppointment) => {
    haptics.buttonPress();
    await addAppointmentToCalendar({
      bookingId: item.bookingId,
      bookingNumber: item.bookingNumber,
      doctorName: item.doctorName,
      specialty: item.doctorSpecialty,
      serviceTitle: item.serviceTitle,
      location: item.locationAddress,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      isOnline: item.isOnline,
      status: item.status,
    });
  }, []);

  const handleShareAppointment = useCallback(async (item: EnrichedAppointment) => {
    haptics.selection();
    const payment = await bookingApi.getPayment(item.bookingId).catch(() => null);
    const presentation = getServerBookingPresentation(item.booking, payment);
    const hasCapturedPayment = Boolean(presentation.capturedPayment);
    const shareText = [
      hasCapturedPayment ? "🏥 رسید نوبت سلامت یارا" : "🏥 مشخصات نوبت سلامت یارا",
      "━━━━━━━━━━━━━━━━━━━━━━",
      `📌 کد پیگیری: ${toPersianDigits(item.bookingNumber)}`,
      `👨‍⚕️ پزشک: ${item.doctorName} (${item.doctorSpecialty})`,
      `📅 تاریخ و زمان: ${item.dateLabel} • ${item.timeRangeLabel}`,
      `🩺 خدمت: ${item.serviceTitle}`,
      `👤 بیمار: ${item.patientName}`,
      `📍 محل مراجعه: ${item.locationAddress}`,
    ];
    if (hasCapturedPayment) {
      shareText.push(
        `💳 مبلغ پرداخت‌شده: ${presentation.formattedAmount} تومان`,
        `🔢 مرجع پرداخت: ${toPersianDigits(presentation.paymentReference)} (${presentation.paymentMethod})`,
      );
    }
    shareText.push(
      "━━━━━━━━━━━━━━━━━━━━━━",
      "سامانه جامع سلامت و مشاوره تخصصی یارا",
    );

    try {
      await Share.share({
        message: shareText.join("\n"),
        title: hasCapturedPayment ? "رسید نوبت یارا" : "مشخصات نوبت یارا",
      });
    } catch {
      // Ignored
    }
  }, []);

  // Calendar Month Navigation — prev/next month slides smoothly in the
  // direction of travel (DirectionalReveal keyed by the visible month).
  const handlePrevMonth = () => {
    haptics.selection();
    setCalendarRevealDirection("prev");
    if (calendarMonth === 1) {
      setCalendarMonth(12);
      setCalendarYear((y) => y - 1);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    haptics.selection();
    setCalendarRevealDirection("next");
    if (calendarMonth === 12) {
      setCalendarMonth(1);
      setCalendarYear((y) => y + 1);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    haptics.selection();
    setCalendarRevealDirection(
      todayJalali.year > calendarYear ||
        (todayJalali.year === calendarYear && todayJalali.month > calendarMonth)
        ? "next"
        : "prev",
    );
    setCalendarYear(todayJalali.year);
    setCalendarMonth(todayJalali.month);
    setSelectedCalendarDate(todayJalali);
  };

  const isViewingCurrentMonth = calendarYear === todayJalali.year && calendarMonth === todayJalali.month;

  // Empty state title resolver (No subtitle, single clean title)
  const emptyTitle = useMemo(() => {
    if (isError) return "وضعیت نوبت‌ها در دسترس نیست";
    if (searchQuery.trim() || isFilterActive) {
      return "نتیجه‌ای یافت نشد";
    }
    switch (activeTab) {
      case "upcoming":
        return "نوبت پیش‌رویی ندارید";
      case "pending":
        return "نوبتی در انتظار اقدام ندارید";
      case "completed":
        return "نوبت انجام‌شده‌ای یافت نشد";
      case "cancelled":
        return "نوبت لغوشده‌ای وجود ندارد";
      default:
        return "نوبتی در این بخش وجود ندارد";
    }
  }, [activeTab, searchQuery, isFilterActive, isError]);

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <View style={styles.root}>
        {/* ── 1. Top Header Bar ── */}
        <View style={styles.topHeader}>
          <Pressable
            onPress={() => {
              haptics.selection();
              navigation.goBack();
            }}
            hitSlop={12}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="بازگشت"
          >
            <AppIcon name="ChevronRight" size={24} color={theme.colors.text.primary} />
          </Pressable>

          <AppText variant="headingSm" weight="bold" color="primary">
            نوبت‌های من
          </AppText>

          {/* View Mode Toggle Pill (List vs Calendar) */}
          <View style={styles.viewModeTogglePill}>
            <Pressable
              onPress={() => {
                haptics.selection();
                setViewMode("list");
              }}
              style={[
                styles.modeToggleBtn,
                viewMode === "list" && styles.modeToggleBtnActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="نمایش لیستی"
            >
              <AppIcon
                name="LayoutList"
                size={16}
                color={viewMode === "list" ? "#FFFFFF" : theme.colors.text.secondary}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.selection();
                setViewMode("calendar");
              }}
              style={[
                styles.modeToggleBtn,
                viewMode === "calendar" && styles.modeToggleBtnActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="نمایش تقویمی"
            >
              <AppIcon
                name="CalendarDays"
                size={16}
                color={viewMode === "calendar" ? "#FFFFFF" : theme.colors.text.secondary}
              />
            </Pressable>
          </View>
        </View>

        {(isLoading || isError) ? (
          <View style={{ marginHorizontal: 16, marginTop: 8, padding: 12, gap: 8 }}>
            <AppText variant="captionMd" color={isError ? "error" : "secondary"}>
              {isError
                ? `وضعیت نوبت‌ها در دسترس نیست. ${error instanceof Error ? error.message : "خطای سرور"}`
                : "در حال بارگذاری نوبت‌ها از سرور…"}
            </AppText>
            {isError ? (
              <Button
                title="تلاش مجدد"
                variant="outline"
                size="sm"
                onPress={() => void refetch()}
              />
            ) : null}
          </View>
        ) : null}

        {/* ── 2. Search & Filter Bar ── */}
        <View style={styles.searchFilterRow}>
          <View style={styles.searchInputWrap}>
            <AppIcon name="Search" size={18} color={theme.colors.text.tertiary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="جست‌وجوی پزشک، تخصص، کد پیگیری یا درمانگاه..."
              placeholderTextColor={theme.colors.text.disabled}
              style={[
                styles.searchInput,
                { color: theme.colors.text.primary, textAlign: "right" },
              ]}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={() => {
              haptics.selection();
              setIsFilterModalOpen(true);
            }}
            style={[
              styles.filterBtn,
              isFilterActive && styles.filterBtnActive,
            ]}
            accessibilityRole="button"
            accessibilityLabel="فیلتر پیشرفته"
          >
            <AppIcon
              name="SlidersHorizontal"
              size={18}
              color={isFilterActive ? "#FFFFFF" : theme.colors.action.primaryDark}
            />
            {isFilterActive && <View style={styles.filterActiveDot} />}
          </Pressable>
        </View>

        {/* ── 3. Four Status Tabs (Upcoming, Pending, Completed, Cancelled) ── */}
        <View style={styles.tabBar}>
          {(
            [
              { key: "upcoming", label: "پیش‌رو", count: counts.upcoming },
              { key: "pending", label: "در انتظار", count: counts.pending },
              { key: "completed", label: "انجام‌شده", count: counts.completed },
              { key: "cancelled", label: "لغوشده", count: counts.cancelled },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  haptics.selection();
                  setActiveTab(tab.key);
                }}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <View style={styles.tabLabelGroup}>
                  <AppText
                    variant="captionSm"
                    weight={isActive ? "bold" : "medium"}
                    numberOfLines={1}
                    style={[
                      styles.tabLabelText,
                      {
                        color: isActive
                          ? theme.colors.action.primary
                          : theme.colors.text.secondary,
                      },
                    ]}
                  >
                    {tab.label}
                  </AppText>
                  {tab.count > 0 && (
                    <View style={[styles.tabCountBadge, isActive && styles.tabCountBadgeActive]}>
                      <AppText
                        variant="captionSm"
                        weight="bold"
                        style={{
                          fontSize: 10,
                          color: isActive
                            ? theme.colors.action.primaryDark
                            : theme.colors.text.secondary,
                        }}
                      >
                        {toPersianDigits(tab.count)}
                      </AppText>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* ── 4. Main Content Area ── */}
        {viewMode === "calendar" ? (
          /* ══════════════════════════════════════════════════════════
             CALENDAR VIEW MODE (Care Calendar Styled)
             ══════════════════════════════════════════════════════════ */
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.calendarContainer}>
              <View style={styles.calendarCard}>
                {/* Month & Year Navigation Header */}
                <View style={styles.calendarHeaderContainer}>
                  <View style={styles.monthHeaderRow}>
                    <Pressable
                      onPress={handlePrevMonth}
                      hitSlop={8}
                      style={styles.navButton}
                      accessibilityRole="button"
                      accessibilityLabel="ماه قبل"
                    >
                      <AppIcon name="ChevronRight" size={18} color={theme.colors.text.primary} />
                    </Pressable>

                    <View style={styles.monthTitleCenter}>
                      <AppText variant="headingSm" weight="bold" color="primary">
                        {getJalaliMonthLabel(calendarMonth)} {toPersianDigits(calendarYear)}
                      </AppText>

                      {!isViewingCurrentMonth && (
                        <Pressable
                          onPress={handleJumpToToday}
                          style={styles.todayChip}
                          accessibilityRole="button"
                          accessibilityLabel="برو به امروز"
                        >
                          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                            امروز
                          </AppText>
                        </Pressable>
                      )}
                    </View>

                    <Pressable
                      onPress={handleNextMonth}
                      hitSlop={8}
                      style={styles.navButton}
                      accessibilityRole="button"
                      accessibilityLabel="ماه بعد"
                    >
                      <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.primary} />
                    </Pressable>
                  </View>

                  {/* Weekday Labels (RTL: شنبه تا جمعه) */}
                  <View style={styles.weekdaysRow}>
                    {WEEKDAYS.map((wd) => (
                      <View
                        key={wd.key}
                        style={[
                          styles.weekdayPill,
                          wd.isWeekend && styles.weekdayPillWeekend,
                        ]}
                      >
                        <AppText
                          variant="captionSm"
                          weight="bold"
                          style={{
                            color: wd.isWeekend
                              ? theme.colors.status.errorText
                              : theme.colors.text.secondary,
                          }}
                        >
                          {wd.label}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Grid — slides smoothly on month travel */}
                <DirectionalReveal
                  key={`${calendarYear}-${calendarMonth}-${isCalendarWeeklyMode ? "weekly" : "monthly"}`}
                  direction={calendarRevealDirection}
                >
                <View style={styles.gridContainer}>
                  <View style={styles.grid}>
                    {visibleGridCells.map((cell) => {
                      if (!cell.isCurrentMonth || cell.day === 0) {
                        return <View key={cell.key} style={styles.emptyCell} />;
                      }

                      const hasAppt = monthAppointmentDays.has(cell.day);
                      const isSelected =
                        selectedCalendarDate.year === calendarYear &&
                        selectedCalendarDate.month === calendarMonth &&
                        selectedCalendarDate.day === cell.day;

                      return (
                        <View key={cell.key} style={styles.dayCellContainer}>
                          <Pressable
                            onPress={() => {
                              haptics.selection();
                              setSelectedCalendarDate({
                                year: calendarYear,
                                month: calendarMonth,
                                day: cell.day,
                                calendarType: "jalali",
                              });
                            }}
                            style={[
                              styles.dayPill,
                              cell.isToday && styles.dayPillToday,
                              isSelected && styles.dayPillSelected,
                            ]}
                          >
                            <AppText
                              variant="captionSm"
                              weight={isSelected || cell.isToday ? "bold" : "medium"}
                              style={{
                                color: isSelected
                                  ? "#FFFFFF"
                                  : cell.isToday
                                    ? theme.colors.action.primaryDark
                                    : theme.colors.text.primary,
                              }}
                            >
                              {toPersianDigits(cell.day)}
                            </AppText>
                            {hasAppt ? (
                              <View
                                style={[
                                  styles.apptDotIndicator,
                                  isSelected && { backgroundColor: "#FFFFFF" },
                                ]}
                              />
                            ) : (
                              <View style={styles.apptDotPlaceholder} />
                            )}
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </View>

                </DirectionalReveal>

                {/* Expand / Minimize Toggle Bar */}
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    setIsCalendarWeeklyMode((prev) => !prev);
                  }}
                  style={styles.expandToggleBar}
                >
                  <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                    {isCalendarWeeklyMode ? "مشاهده تقویم ماهانه" : "مشاهده تقویم هفتگی"}
                  </AppText>
                  <RotatingChevron
                    expanded={!isCalendarWeeklyMode}
                    color={theme.colors.action.primaryDark}
                    size={16}
                  />
                </Pressable>
              </View>

              {/* Selected Date Appointments List */}
              <View style={styles.calDayApptsSection}>
                <AppText variant="labelLg" weight="bold" color="primary">
                  نوبت‌های {getJalaliWeekdayLabel(selectedCalendarDate.year, selectedCalendarDate.month, selectedCalendarDate.day)}،{" "}
                  {toPersianDigits(selectedCalendarDate.day)} {getJalaliMonthLabel(selectedCalendarDate.month)}
                </AppText>

                {calendarDayAppointments.length === 0 ? (
                  <View style={styles.emptyDayNoticeTransparent}>
                    <View style={styles.emptyIconCircle}>
                      <AppIcon name="CalendarX" size={28} color={theme.colors.text.tertiary} />
                    </View>
                    <AppText variant="bodyMd" weight="bold" color="primary" align="center">
                      برای این تاریخ نوبتی ثبت نشده است
                    </AppText>
                    <Button
                      title="رزرو نوبت پزشک"
                      variant="primary"
                      size="sm"
                      rightIcon="CalendarPlus"
                      onPress={handleGoToBookingWizard}
                      style={{ marginTop: 4, minWidth: 160 }}
                    />
                  </View>
                ) : (
                  calendarDayAppointments.map((item) => (
                    <AppointmentTimelineCard
                      key={item.bookingId}
                      item={item}
                      theme={theme}
                      styles={styles}
                      onPress={() => handleOpenDetail(item)}
                      onRebook={() => handleRebookDoctor(item)}
                      onCancel={() => setCancelTargetBooking(item)}
                      onCalendar={() => handleExportCalendar(item)}
                      onShare={() => handleShareAppointment(item)}
                    />
                  ))
                )}
              </View>
            </View>
          </ScrollView>
        ) : tabFilteredList.length === 0 ? (
          /* ══════════════════════════════════════════════════════════
             CENTERED EMPTY STATE (No Card Box, Strictly Centered, No Subtitle)
             ══════════════════════════════════════════════════════════ */
          <View style={styles.emptyScreenCenter}>
            <View style={styles.emptyIconCircleLarge}>
              <AppIcon name="CalendarX" size={38} color={theme.colors.text.tertiary} />
            </View>
            <AppText variant="headingSm" weight="bold" color="primary" align="center">
              {emptyTitle}
            </AppText>
            <Button
              title="رزرو نوبت پزشک"
              variant="primary"
              size="md"
              rightIcon="CalendarPlus"
              onPress={handleGoToBookingWizard}
              style={styles.emptyBookingBtn}
            />
          </View>
        ) : (
          /* ══════════════════════════════════════════════════════════
             LIST / TIMELINE VIEW MODE (Populated)
             ══════════════════════════════════════════════════════════ */
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  haptics.selection();
                  refetch();
                }}
                colors={[theme.colors.action.primary]}
                tintColor={theme.colors.action.primary}
              />
            }
          >
            {/* ── Featured "Next Appointment" Hero Card (only when upcoming tab has items) ── */}
            {nextUpcomingHero && (
              <View style={styles.heroSection}>
                <View style={styles.heroSectionHeader}>
                  <Pressable hitSlop={8} onPress={() => handleOpenDetail(nextUpcomingHero)}>
                    <AppIcon name="MoreVertical" size={18} color={theme.colors.text.tertiary} />
                  </Pressable>
                  <AppText variant="labelLg" weight="bold" color="primary">
                    نوبت بعدی شما
                  </AppText>
                </View>

                <Card variant="default" padding="lg" style={styles.nextAppointmentCard}>
                  {/* Top Row: Doctor & Service details */}
                  <View style={styles.heroTopRow}>
                    <View style={styles.heroCalendarBox}>
                      <AppIcon
                        name={nextUpcomingHero.isOnline ? "Video" : "CalendarCheck"}
                        size={24}
                        color={theme.colors.action.primaryDark}
                        strokeWidth={2.2}
                      />
                    </View>

                    <View style={styles.heroDoctorCol}>
                      <View style={styles.heroDoctorNameRow}>
                        <AppText variant="bodyLg" weight="bold" color="primary">
                          {nextUpcomingHero.doctorName}
                        </AppText>
                        <View style={styles.verifiedBadge}>
                          <AppIcon name="Check" size={10} color="#FFFFFF" strokeWidth={2.8} />
                        </View>
                      </View>
                      <AppText variant="captionSm" color="secondary">
                        {nextUpcomingHero.doctorSpecialty} • {nextUpcomingHero.serviceTitle}
                      </AppText>
                      <AppText
                        variant="captionSm"
                        weight="bold"
                        style={{ color: theme.colors.action.primaryDark, marginTop: 3 }}
                      >
                        {nextUpcomingHero.dateLabel} • ساعت {nextUpcomingHero.timeLabel}
                      </AppText>
                    </View>
                  </View>

                  {/* Status & Readiness Badges */}
                  <View style={styles.heroBadgesRow}>
                    <View style={styles.statusPillConfirmed}>
                      <AppIcon name="ShieldCheck" size={12} color={theme.colors.status.successText} />
                      <AppText
                        variant="captionSm"
                        weight="bold"
                        style={{ color: theme.colors.status.successText }}
                      >
                        {nextUpcomingHero.status === "IN_PROGRESS"
                          ? "در حال ویزیت"
                          : nextUpcomingHero.status === "RESCHEDULED"
                            ? "زمان‌بندی مجدد"
                            : "تأیید شده"}
                      </AppText>
                    </View>
                    {nextUpcomingHero.isPrepared ? (
                      <View style={styles.statusPillPrepared}>
                        <AppIcon name="Sparkles" size={12} color={theme.colors.action.primaryDark} />
                        <AppText
                          variant="captionSm"
                          weight="medium"
                          style={{ color: theme.colors.action.primaryDark }}
                        >
                          اطلاعات تکمیل شده
                        </AppText>
                      </View>
                    ) : null}
                  </View>

                  {/* Main CTA Action Buttons (Call / Room & Details) */}
                  <View style={styles.heroActionButtonsRow}>
                    <Pressable
                      onPress={() => handleOpenDetail(nextUpcomingHero)}
                      style={({ pressed }) => [
                        styles.heroCallBtn,
                        pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="ورود به ویزیت یا نقشه"
                    >
                      <AppIcon
                        name={nextUpcomingHero.isOnline ? "Video" : "MapPin"}
                        size={16}
                        color="#FFFFFF"
                      />
                      <AppText variant="bodySm" weight="bold" style={{ color: "#FFFFFF" }}>
                        {nextUpcomingHero.isOnline ? "جزئیات ویزیت آنلاین" : "جزئیات نوبت"}
                      </AppText>
                    </Pressable>

                    <Pressable
                      onPress={() => handleOpenDetail(nextUpcomingHero)}
                      style={({ pressed }) => [
                        styles.heroChatBtn,
                        pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="مشاهده جزئیات نوبت"
                    >
                      <AppIcon name="FileText" size={16} color={theme.colors.action.primaryDark} />
                      <AppText
                        variant="bodySm"
                        weight="bold"
                        style={{ color: theme.colors.action.primaryDark }}
                      >
                        جزئیات نوبت
                      </AppText>
                    </Pressable>
                  </View>

                  {/* Quick Micro Actions Strip */}
                  <View style={styles.heroMicroActionsStrip}>
                    <Pressable
                      onPress={() => handleExportCalendar(nextUpcomingHero)}
                      style={styles.heroMicroBtn}
                    >
                      <AppIcon name="CalendarPlus" size={13} color={theme.colors.text.secondary} />
                      <AppText variant="captionSm" color="secondary">
                        تقویم
                      </AppText>
                    </Pressable>

                    <Pressable
                      onPress={() => handleShareAppointment(nextUpcomingHero)}
                      style={styles.heroMicroBtn}
                    >
                      <AppIcon name="Share2" size={13} color={theme.colors.text.secondary} />
                      <AppText variant="captionSm" color="secondary">
                        اشتراک
                      </AppText>
                    </Pressable>

                    <Pressable
                      onPress={() => setCancelTargetBooking(nextUpcomingHero)}
                      style={styles.heroMicroBtn}
                    >
                      <AppIcon name="Settings" size={13} color={theme.colors.text.secondary} />
                      <AppText variant="captionSm" color="secondary">
                        مدیریت / لغو
                      </AppText>
                    </Pressable>
                  </View>
                </Card>
              </View>
            )}

            {/* ── Timeline Grouped List Section (Zero labels above list) ── */}
            <View style={styles.timelineListSection}>
              {listItemsToRender.map((item) => (
                <AppointmentTimelineCard
                  key={item.bookingId}
                  item={item}
                  theme={theme}
                  styles={styles}
                  onPress={() => handleOpenDetail(item)}
                  onRebook={() => handleRebookDoctor(item)}
                  onCancel={() => setCancelTargetBooking(item)}
                  onCalendar={() => handleExportCalendar(item)}
                  onShare={() => handleShareAppointment(item)}
                />
              ))}
            </View>
          </ScrollView>
        )}

        {/* ── 5. Advanced Filter Modal Sheet ── */}
        <Modal
          visible={isFilterModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setIsFilterModalOpen(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setIsFilterModalOpen(false)}>
            <Pressable style={styles.modalSheetCard} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeaderRow}>
                <AppText variant="headingSm" weight="bold" color="primary">
                  فیلترهای پیشرفته نوبت‌ها
                </AppText>
                <Pressable onPress={() => setIsFilterModalOpen(false)} hitSlop={10}>
                  <AppIcon name="X" size={20} color={theme.colors.text.tertiary} />
                </Pressable>
              </View>

              {/* Modality Filter Section */}
              <View style={styles.filterGroup}>
                <AppText variant="labelMd" weight="bold" color="primary" style={{ marginBottom: 8 }}>
                  نوع بستر ویزیت
                </AppText>
                <View style={styles.filterPillsContainer}>
                  {(
                    [
                      { key: "all", label: "همه بسترها" },
                      { key: "online", label: "مشاوره آنلاین تصویری" },
                      { key: "in_person", label: "ویزیت حضوری مطب" },
                    ] as const
                  ).map((m) => (
                    <Pressable
                      key={m.key}
                      onPress={() => {
                        haptics.selection();
                        setSelectedModalityFilter(m.key);
                      }}
                      style={[
                        styles.filterOptionPill,
                        selectedModalityFilter === m.key && styles.filterOptionPillActive,
                      ]}
                    >
                      <AppText
                        variant="captionSm"
                        weight={selectedModalityFilter === m.key ? "bold" : "medium"}
                        style={{
                          color:
                            selectedModalityFilter === m.key
                              ? "#FFFFFF"
                              : theme.colors.text.primary,
                        }}
                      >
                        {m.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Patient / Care Circle Filter Section */}
              <View style={styles.filterGroup}>
                <AppText variant="labelMd" weight="bold" color="primary" style={{ marginBottom: 8 }}>
                  متقاضی نوبت (حلقه مراقبت)
                </AppText>
                <View style={styles.filterPillsContainer}>
                  {(
                    [
                      { key: "all", label: "همه بیماران" },
                      { key: "self", label: "خودم (بیمار اصلی)" },
                      { key: "family", label: "اعضای خانواده و همراهان" },
                    ] as const
                  ).map((r) => (
                    <Pressable
                      key={r.key}
                      onPress={() => {
                        haptics.selection();
                        setSelectedRecipientFilter(r.key);
                      }}
                      style={[
                        styles.filterOptionPill,
                        selectedRecipientFilter === r.key && styles.filterOptionPillActive,
                      ]}
                    >
                      <AppText
                        variant="captionSm"
                        weight={selectedRecipientFilter === r.key ? "bold" : "medium"}
                        style={{
                          color:
                            selectedRecipientFilter === r.key
                              ? "#FFFFFF"
                              : theme.colors.text.primary,
                        }}
                      >
                        {r.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.filterActionsRow}>
                <Button
                  title="اعمال فیلترها"
                  variant="primary"
                  size="md"
                  fullWidth
                  onPress={() => {
                    haptics.selection();
                    setIsFilterModalOpen(false);
                  }}
                />
                <Button
                  title="پاک‌کردن فیلترها"
                  variant="ghost"
                  size="md"
                  fullWidth
                  onPress={() => {
                    haptics.selection();
                    setSelectedModalityFilter("all");
                    setSelectedRecipientFilter("all");
                    setSearchQuery("");
                    setIsFilterModalOpen(false);
                  }}
                />
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── 6. Cancel Confirmation Modal ── */}
        <Modal
          visible={Boolean(cancelTargetBooking)}
          transparent
          animationType="fade"
          onRequestClose={() => setCancelTargetBooking(null)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setCancelTargetBooking(null)}>
            <Pressable style={styles.cancelConfirmCard} onPress={(e) => e.stopPropagation()}>
              <View style={styles.cancelAlertIconBox}>
                <AppIcon name="AlertTriangle" size={28} color={theme.colors.status.error} />
              </View>

              <AppText variant="headingSm" weight="bold" color="primary" align="center">
                آیا از لغو این نوبت اطمینان دارید؟
              </AppText>

              <AppText variant="captionMd" color="secondary" align="center" style={styles.cancelNoticeText}>
                لغو فقط پس از پاسخ سرور ثبت می‌شود. برای نوبت پرداخت‌شده، استرداد وجه باید جداگانه انجام شود و ظرفیت طبق وضعیت سرور به‌روزرسانی می‌گردد.
              </AppText>

              <View style={styles.cancelModalActions}>
                <Button
                  title="تأیید و لغو نوبت"
                  variant="destructive"
                  size="md"
                  fullWidth
                  loading={cancelMutation.isPending}
                  onPress={() => {
                    if (cancelTargetBooking) {
                      cancelMutation.mutate({
                        bookingId: cancelTargetBooking.bookingId,
                        reason: "لغو از طریق مرکز نوبت‌های من",
                      });
                    }
                  }}
                />
                <Button
                  title="انصراف و بازگشت"
                  variant="outline"
                  size="md"
                  fullWidth
                  onPress={() => setCancelTargetBooking(null)}
                />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    </Screen>
  );
}

/**
 * Single Appointment Timeline / List Card Component
 */
function AppointmentTimelineCard({
  item,
  theme,
  styles,
  onPress,
  onRebook,
  onCancel,
  onCalendar,
  onShare,
}: {
  item: EnrichedAppointment;
  theme: AppTheme;
  styles: ReturnType<typeof createStyles>;
  onPress: () => void;
  onRebook: () => void;
  onCancel: () => void;
  onCalendar: () => void;
  onShare: () => void;
}) {
  const isPastOrFinished = ["COMPLETED", "CANCELLED", "EXPIRED", "NO_SHOW", "REJECTED"].includes(item.status);
  const isPending = ["HELD", "PENDING_CONFIRMATION", "PENDING_PAYMENT" as any].includes(item.status);
  const canExportCalendar = ["CONFIRMED", "RESCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(item.status);
  const canCancel = ["HELD", "PENDING_CONFIRMATION", "PENDING_PAYMENT", "CONFIRMED", "RESCHEDULED", "IN_PROGRESS"].includes(item.status);

  // Status badge config with clear distinction for cancellation types
  const getBadgeConfig = () => {
    if (item.status === "COMPLETED") {
      return {
        label: "انجام‌شده",
        bg: theme.colors.status.successSoft,
        border: theme.colors.status.successSoft,
        fg: theme.colors.status.successText,
      };
    }
    if (isPending) {
      return {
        label: item.status === "PENDING_CONFIRMATION"
          ? "در انتظار تأیید"
          : "در انتظار پرداخت",
        bg: theme.colors.status.warningSoft,
        border: theme.colors.status.warningSoft,
        fg: theme.colors.status.warningText,
      };
    }
    if (["CANCELLED", "EXPIRED", "NO_SHOW", "REJECTED"].includes(item.status)) {
      if (item.cancellationType === "UNPAID_EXPIRED") {
        return {
          label: "انقضای مهلت",
          bg: theme.colors.background.tinted,
          border: theme.colors.border.secondary,
          fg: theme.colors.text.secondary,
        };
      }
      if (item.cancellationType === "PAYMENT_FAILED") {
        return {
          label: "پرداخت ناموفق",
          bg: theme.colors.status.errorSoft,
          border: "rgba(239, 68, 68, 0.2)",
          fg: theme.colors.status.errorText,
        };
      }
      if (item.cancellationType === "CANCELLED_BY_DOCTOR") {
        return {
          label: "لغو توسط پزشک",
          bg: theme.colors.status.warningSoft,
          border: "rgba(245, 158, 11, 0.2)",
          fg: theme.colors.status.warningText,
        };
      }
      if (item.cancellationType === "NO_SHOW") {
        return {
          label: "عدم مراجعه",
          bg: theme.colors.background.tinted,
          border: theme.colors.border.secondary,
          fg: theme.colors.text.tertiary,
        };
      }
      return {
        label: "لغو توسط شما",
        bg: theme.colors.status.errorSoft,
        border: "rgba(239, 68, 68, 0.2)",
        fg: theme.colors.status.errorText,
      };
    }
    return {
      label: item.status === "IN_PROGRESS"
        ? "در حال ویزیت"
        : item.status === "RESCHEDULED"
          ? "زمان‌بندی مجدد"
          : "تأییدشده",
      bg: theme.colors.action.primarySoft,
      border: "rgba(23, 74, 70, 0.15)",
      fg: theme.colors.action.primaryDark,
    };
  };

  const getCancellationShortPhrase = (type: CancellationReasonType) => {
    switch (type) {
      case "UNPAID_EXPIRED":
        return "رزرو اولیه • عدم پرداخت در مهلت";
      case "PAYMENT_FAILED":
        return "خطای پرداخت • وضعیت وجه از سرور بازبینی شود";
      case "CANCELLED_BY_PATIENT":
        return "لغو توسط شما • استرداد وجه طبق وضعیت سرور";
      case "CANCELLED_BY_DOCTOR":
        return "لغو توسط پزشک • استرداد وجه طبق وضعیت سرور";
      case "NO_SHOW":
        return "عدم مراجعه به مطب";
      default:
        return null;
    }
  };

  const badgeConfig = getBadgeConfig();
  const cancellationPhrase = getCancellationShortPhrase(item.cancellationType);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.timelineCard,
        pressed && { opacity: 0.94, transform: [{ scale: 0.99 }] },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`نوبت ${item.doctorName}، تاریخ ${item.dateLabel}`}
    >
      <View style={styles.timelineCardContent}>
        {/* Right Column (RTL): Time Pillar Badge */}
        <View style={styles.timePillarCol}>
          <AppText variant="captionSm" weight="bold" color="primary">
            {item.timeLabel}
          </AppText>
          <AppText variant="captionSm" color="tertiary" style={{ fontSize: 10 }}>
            {item.isOnline ? "آنلاین" : "حضوری"}
          </AppText>
        </View>

        <View style={styles.timePillarDivider} />

        {/* Center Info Col: Doctor & Specialty */}
        <View style={styles.doctorInfoCol}>
          <View style={styles.docNameHeaderRow}>
            <AppText variant="bodyMd" weight="bold" color="primary">
              {item.doctorName}
            </AppText>
            <View
              style={[
                styles.cardStatusBadge,
                {
                  backgroundColor: badgeConfig.bg,
                  borderColor: badgeConfig.border,
                },
              ]}
            >
              <AppText
                variant="captionSm"
                weight="bold"
                style={{
                  fontSize: 10,
                  color: badgeConfig.fg,
                }}
              >
                {badgeConfig.label}
              </AppText>
            </View>
          </View>

          <AppText variant="captionSm" color="secondary" numberOfLines={1}>
            {item.doctorSpecialty} • {item.serviceTitle}
          </AppText>

          {/* Scheduled Date, Time & Patient */}
          <AppText variant="captionSm" color="tertiary" style={{ marginTop: 2 }}>
            {item.dateLabel} • ساعت {item.timeLabel} • {item.patientName}
          </AppText>

          {/* Short clean status phrase (without icon) */}
          {cancellationPhrase ? (
            <AppText
              variant="captionSm"
              weight="medium"
              style={{
                marginTop: 2,
                color:
                  item.cancellationType === "PAYMENT_FAILED"
                    ? theme.colors.status.errorText
                    : item.cancellationType === "UNPAID_EXPIRED"
                      ? theme.colors.text.secondary
                      : theme.colors.text.tertiary,
              }}
            >
              {cancellationPhrase}
            </AppText>
          ) : null}
        </View>

        {/* Left Action Icon / Chevron */}
        <View style={styles.cardChevronBox}>
          <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
        </View>
      </View>

      {/* Card Action Footer Bar */}
      <View style={styles.cardFooterBar}>
        {item.status === "COMPLETED" || isPastOrFinished ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onRebook();
            }}
            style={styles.rebookBtn}
          >
            <AppIcon name="RotateCcw" size={13} color={theme.colors.action.primaryDark} />
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: theme.colors.action.primaryDark }}
            >
              رزرو مجدد با این پزشک
            </AppText>
          </Pressable>
        ) : canExportCalendar ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onCalendar();
            }}
            style={styles.footerActionBtn}
          >
            <AppIcon name="CalendarPlus" size={13} color={theme.colors.action.primaryDark} />
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: theme.colors.action.primaryDark }}
            >
              افزودن به تقویم
            </AppText>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <View style={styles.footerActionsRight}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onShare();
            }}
            style={styles.footerMicroBtn}
            accessibilityLabel="اشتراک‌گذاری مشخصات نوبت"
          >
            <AppIcon name="Share2" size={14} color={theme.colors.text.secondary} />
          </Pressable>

          {canCancel && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              style={styles.footerMicroBtn}
              accessibilityLabel="لغو نوبت"
            >
              <AppIcon name="XCircle" size={14} color={theme.colors.status.error} />
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    topHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
    },
    backBtn: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.full,
    },
    viewModeTogglePill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 3,
      gap: 2,
    },
    modeToggleBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    modeToggleBtnActive: {
      backgroundColor: theme.colors.action.primary,
    },

    /* Search & Filter Bar */
    searchFilterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    searchInputWrap: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.md,
      height: 44,
      gap: theme.spacing.xs + 2,
    },
    searchInput: {
      flex: 1,
      fontSize: 13,
      paddingVertical: 0,
    },
    filterBtn: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
    },
    filterBtnActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    filterActiveDot: {
      position: "absolute",
      top: 6,
      right: 6,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.accent.surface || "#D6FA65",
    },

    /* Status Tab Bar */
    tabBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    tabItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    tabItemActive: {
      borderBottomColor: theme.colors.action.primary,
    },
    tabLabelGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },
    tabLabelText: {
      fontSize: 12,
      lineHeight: 18,
    },
    tabCountBadge: {
      backgroundColor: theme.colors.background.tinted,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
      minWidth: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    tabCountBadgeActive: {
      backgroundColor: theme.colors.action.primarySoft,
    },

    /* Scroll Area */
    scrollArea: {
      flex: 1,
    },
    scrollContent: {
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
      paddingBottom: 40,
    },

    /* Centered Empty Screen */
    emptyScreenCenter: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xl,
      gap: theme.spacing.md,
      backgroundColor: "transparent",
    },
    emptyIconCircleLarge: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: theme.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    emptyBookingBtn: {
      marginTop: theme.spacing.xs,
      minWidth: 180,
    },

    /* Next Appointment Hero Card */
    heroSection: {
      gap: theme.spacing.sm,
    },
    heroSectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    nextAppointmentCard: {
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      ...theme.shadows.sm,
      gap: theme.spacing.md,
    },
    heroTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    heroCalendarBox: {
      width: 50,
      height: 50,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    heroDoctorCol: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    heroDoctorNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    verifiedBadge: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    heroBadgesRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    statusPillConfirmed: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.status.successSoft,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    statusPillPrepared: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    heroActionButtonsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    heroCallBtn: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: theme.colors.action.primary,
      paddingVertical: theme.spacing.sm + 3,
      borderRadius: theme.radius.lg,
    },
    heroChatBtn: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      paddingVertical: theme.spacing.sm + 3,
      borderRadius: theme.radius.lg,
    },
    heroMicroActionsStrip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-around",
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.sm,
    },
    heroMicroBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },

    /* Timeline List Cards */
    timelineListSection: {
      gap: theme.spacing.md,
      flex: 1,
    },
    timelineCard: {
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      padding: theme.spacing.md,
      gap: theme.spacing.sm + 2,
      ...theme.shadows.sm,
    },
    timelineCardContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    timePillarCol: {
      alignItems: "center",
      justifyContent: "center",
      minWidth: 46,
      gap: 2,
    },
    timePillarDivider: {
      width: 1,
      height: 38,
      backgroundColor: theme.colors.border.secondary,
    },
    doctorInfoCol: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    docNameHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
    },
    cardStatusBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2.5,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
    },
    cardChevronBox: {
      paddingLeft: 2,
    },
    cardFooterBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.sm,
    },
    rebookBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.md,
    },
    footerActionBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.md,
    },
    footerActionsRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    footerMicroBtn: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
    },

    /* Calendar View Mode Styles (Care Calendar matching) */
    calendarContainer: {
      gap: theme.spacing.lg,
    },
    calendarCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      ...theme.shadows.sm,
    },
    calendarHeaderContainer: {
      backgroundColor: theme.colors.action.primarySoft,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.md,
    },
    monthHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    monthTitleCenter: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    todayChip: {
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    navButton: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    weekdaysRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-around",
      gap: 4,
    },
    weekdayPill: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.md,
      backgroundColor: "rgba(255, 255, 255, 0.75)",
    },
    weekdayPillWeekend: {
      backgroundColor: "rgba(254, 226, 226, 0.65)",
    },
    gridContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
    },
    grid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      rowGap: theme.spacing.xs,
    },
    emptyCell: {
      width: "14.28%",
      height: 44,
    },
    dayCellContainer: {
      width: "14.28%",
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    dayPill: {
      width: 40,
      height: 42,
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 2,
    },
    dayPillSelected: {
      backgroundColor: theme.colors.action.primary,
      ...theme.shadows.sm,
    },
    dayPillToday: {
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 1.2,
      borderColor: theme.colors.action.primary,
    },
    apptDotIndicator: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: theme.colors.action.primary,
      marginTop: 2,
    },
    apptDotPlaceholder: {
      width: 5,
      height: 5,
      marginTop: 2,
    },
    expandToggleBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.tinted,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    calDayApptsSection: {
      gap: theme.spacing.md,
    },
    emptyDayNoticeTransparent: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xl,
      gap: theme.spacing.sm,
      backgroundColor: "transparent",
    },

    emptyIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.xs,
    },

    /* Modal Backdrop & Sheets */
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(15, 23, 42, 0.55)",
      justifyContent: "flex-end",
    },
    modalSheetCard: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.xl,
      borderTopRightRadius: theme.radius.xl,
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
    },
    modalHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    filterGroup: {
      gap: theme.spacing.xs,
    },
    filterPillsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs + 2,
    },
    filterOptionPill: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.tinted,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    filterOptionPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    filterActionsRow: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },

    /* Cancel Alert Modal */
    cancelConfirmCard: {
      alignSelf: "center",
      marginHorizontal: theme.spacing.lg,
      marginVertical: "auto",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.lg,
      alignItems: "center",
      gap: theme.spacing.md,
      maxWidth: 360,
    },
    cancelAlertIconBox: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: theme.colors.status.errorSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelNoticeText: {
      lineHeight: 20,
      paddingHorizontal: theme.spacing.sm,
    },
    cancelModalActions: {
      width: "100%",
      gap: theme.spacing.sm,
      marginTop: 4,
    },
  });
}
