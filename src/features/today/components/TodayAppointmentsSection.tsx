/**
 * TodayAppointmentsSection — Upcoming and Active Appointments on Today Tab.
 *
 * Renders confirmed appointments specifically on their booked date and time:
 * - Only displays when the appointment's scheduled date matches the selected date on the calendar.
 * - Displays under its exact scheduled time header (e.g. ۱۷:۳۰).
 * - Row 1: Right = "ویزیت متخصص قلب", Left = "نوبت حضوری / نوبت آنلاین"
 * - Row 2: Doctor Profile Avatar + Doctor Name
 * - Tapping navigates directly to AppointmentDetailScreen.
 */

import React, { useMemo } from "react";
import {
  StyleSheet,
  View,
} from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useQuery } from "@tanstack/react-query";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { toPersianDigits } from "@/src/utils/digits";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints/booking";
import { getServerBookingPresentation } from "@/src/features/consultation/utils/bookingPresentation";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { TodayAppointmentCard } from "./TodayAppointmentCard";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { deviceIs24Hour, formatClockTime } from "@/src/lib/settings/format";

export interface TodayAppointmentsSectionProps {
  selectedDate?: Date;
  onNavigateToBooking?: (providerUserId: string) => void;
  onNavigateToWallet?: () => void;
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function snapshotText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/**
 * The Today list supports legacy bookings whose only display metadata is in
 * their pricing snapshot. Detail screens always use the strict server
 * presentation helper; snapshot metadata is a list-only fallback and is never
 * used to reconstruct a missing linked slot or its identity.
 */
function getTodayBookingPresentation(booking: BookingDto) {
  const presentation = getServerBookingPresentation(booking);
  const row = booking as BookingDto & Record<string, unknown>;
  const hasLinkedSlot = Boolean(snapshotText(row.slot_id));
  const snapshot = !hasLinkedSlot
    ? (booking.pricing_snapshot as Record<string, unknown> | null | undefined)
    : undefined;
  const fallback = (current: string, value: unknown) =>
    current === "—" ? snapshotText(value) ?? current : current;

  return {
    ...presentation,
    doctorName: fallback(presentation.doctorName, snapshot?.doctor_name),
    doctorSpecialty: fallback(
      presentation.doctorSpecialty,
      snapshot?.doctor_specialty,
    ),
    doctorAvatarUrl:
      presentation.doctorAvatarUrl ?? snapshotText(snapshot?.doctor_avatar_url),
    clinicName: fallback(presentation.clinicName, snapshot?.clinic_name),
    serviceTitle: fallback(presentation.serviceTitle, snapshot?.service_title),
    patientName: fallback(presentation.patientName, snapshot?.patient_name),
    locationAddress: fallback(
      presentation.locationAddress,
      snapshot?.location_address,
    ),
  };
}

export const TodayAppointmentsSection: React.FC<TodayAppointmentsSectionProps> = ({
  selectedDate = new Date(),
  onNavigateToBooking,
  onNavigateToWallet,
}) => {
  const theme = useAppTheme();
  const clockFormat = useSettingsStore((state) => state.server.clock_format);

  // Fetch user's confirmed bookings with safe fallback & fast live polling
  const { data: rawBookings = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["booking-mine"],
    queryFn: async () => {
      const res = await bookingApi.listMine();
      if (Array.isArray(res)) return res;
      if (res && Array.isArray((res as any).data)) return (res as any).data;
      if (res && Array.isArray((res as any).items)) return (res as any).items;
      return [];
    },
    staleTime: 30_000,
    gcTime: 300000,
    // Booking status changes are rare; focus/mount refetch replaces the old
    // 10-second background poll that ran even while offline or bookable-empty.
    refetchInterval: false,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const bookingsList: BookingDto[] = useMemo(() => {
    if (Array.isArray(rawBookings)) return rawBookings;
    if (rawBookings && Array.isArray((rawBookings as any).data)) return (rawBookings as any).data;
    if (rawBookings && Array.isArray((rawBookings as any).items)) return (rawBookings as any).items;
    return [];
  }, [rawBookings]);

  // Filter active & confirmed bookings strictly scheduled for the selectedDate
  const dayBookings = useMemo(() => {
    return bookingsList.filter((b) => {
      if (!b || typeof b !== "object") return false;
      // Only real, paid/confirmed bookings belong on the Today schedule.
      // HELD (unpaid reservation) and PENDING_CONFIRMATION are checkout states;
      // showing them here turns a stale cart hold into a fake appointment.
      const isStatusActive =
        b.status === "CONFIRMED" ||
        b.status === "IN_PROGRESS" ||
        b.status === "RESCHEDULED";

      if (!isStatusActive) return false;

      const startsAtIso =
        (b.pricing_snapshot?.starts_at as string) ||
        b.confirmed_at;

      if (!startsAtIso) return false;
      const apptDate = new Date(startsAtIso);
      if (Number.isNaN(apptDate.getTime())) return false;

      return sameLocalDay(apptDate, selectedDate);
    });
  }, [bookingsList, selectedDate]);

  // Group appointments by scheduled time slot (e.g. "۱۷:۳۰")
  const groupedBookings = useMemo(() => {
    const sorted = [...dayBookings].sort((a, b) => {
      const timeA = new Date(
        String((a.pricing_snapshot?.starts_at as string) || a.confirmed_at || ""),
      ).getTime();
      const timeB = new Date(
        String((b.pricing_snapshot?.starts_at as string) || b.confirmed_at || ""),
      ).getTime();
      return timeA - timeB;
    });

    const groupsMap = new Map<string, { timeKey: string; timeLabel: string; items: BookingDto[] }>();

    for (const b of sorted) {
      const startsAtIso =
        String((b.pricing_snapshot?.starts_at as string) || b.confirmed_at || "");

      const { time, period } = formatClockTime(startsAtIso, {
        clockFormat,
        deviceIs24Hour: deviceIs24Hour(),
      });

      const timeLabel = `${toPersianDigits(time)}${period ? ` ${period}` : ""}`;
      const timeKey = time;

      if (!groupsMap.has(timeKey)) {
        groupsMap.set(timeKey, {
          timeKey,
          timeLabel,
          items: [],
        });
      }
      groupsMap.get(timeKey)!.items.push(b);
    }

    return Array.from(groupsMap.values());
  }, [dayBookings, clockFormat]);

  if (isLoading && dayBookings.length === 0) {
    return null;
  }

  // A failed read is not "no appointments": surface the error and the real
  // booking/wallet entry points passed from Today instead of a silent blank.
  if (isError && dayBookings.length === 0) {
    return (
      <View style={styles(theme).errorContainer} testID="today-appointments-error">
        <AppIcon name="CalendarX2" size={theme.icons.sm} color={theme.colors.status.error} />
        <AppText variant="captionMd" color="secondary" align="right" style={styles(theme).errorText}>
          دریافت قرار ملاقات ناموفق بود.
        </AppText>
        <AppText
          variant="captionSm"
          color="primary"
          weight="bold"
          onPress={() => void refetch()}
          accessibilityRole="button"
          accessibilityLabel="تلاش دوباره برای دریافت قرار ملاقات"
        >
          تلاش دوباره
        </AppText>
        {onNavigateToBooking ? (
          <AppText
            variant="captionSm"
            color="primary"
            weight="bold"
            onPress={() => onNavigateToBooking("")}
            accessibilityRole="button"
            accessibilityLabel="رزرو نوبت جدید"
          >
            رزرو نوبت
          </AppText>
        ) : null}
        {onNavigateToWallet ? (
          <AppText
            variant="captionSm"
            color="primary"
            weight="bold"
            onPress={onNavigateToWallet}
            accessibilityRole="button"
            accessibilityLabel="رفتن به کیف پول"
          >
            کیف پول
          </AppText>
        ) : null}
      </View>
    );
  }

  if (dayBookings.length === 0) {
    return null;
  }

  const handleOpenDetails = (b: BookingDto) => {
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.AppointmentDetail,
      params: { bookingId: b.booking_id },
    });
  };

  return (
    <View style={styles(theme).container}>
      {groupedBookings.map((group) => (
        <View key={`appt-time-group-${group.timeKey}`} style={styles(theme).timeGroup}>
          <View style={styles(theme).timeSectionHeader} testID={`appt-time-section-${group.timeKey}`}>
            <AppText variant="labelMd" weight="bold" style={styles(theme).timeLabelText}>
              {group.timeLabel}
            </AppText>
          </View>

          {group.items.map((booking) => {
            const presentation = getTodayBookingPresentation(booking);

            return (
              <TodayAppointmentCard
                key={booking.booking_id}
                booking={booking}
                doctorName={presentation.doctorName}
                doctorSpecialty={presentation.doctorSpecialty}
                clinicOrInstituteName={presentation.clinicName}
                doctorAvatarUrl={presentation.doctorAvatarUrl}
                serviceTitle={presentation.serviceTitle}
                locationTitle={presentation.locationAddress}
                isOnline={presentation.isOnline}
                onPress={() => handleOpenDetails(booking)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = (theme: ReturnType<typeof useAppTheme>) => StyleSheet.create({
  container: {
    marginVertical: 2,
    width: "100%",
  },
  timeGroup: {
    marginBottom: 8,
  },
  timeSectionHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginBottom: 6,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  timeLabelText: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "bold",
  },
  errorContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.background.surface,
    borderWidth: 1,
    borderColor: theme.colors.border.secondary,
  },
  errorText: { flex: 1, textAlign: "right" },
});

