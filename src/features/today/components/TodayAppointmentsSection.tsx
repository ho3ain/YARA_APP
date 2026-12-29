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
import { useQuery } from "@tanstack/react-query";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { toPersianDigits } from "@/src/utils/digits";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints/booking";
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

export const TodayAppointmentsSection: React.FC<TodayAppointmentsSectionProps> = ({
  selectedDate = new Date(),
}) => {
  const theme = useAppTheme();
  const clockFormat = useSettingsStore((state) => state.server.clock_format);

  // Fetch user's confirmed bookings with safe fallback & fast live polling
  const { data: rawBookings = [], isLoading } = useQuery({
    queryKey: ["booking-mine"],
    queryFn: async () => {
      try {
        const res = await bookingApi.listMine();
        if (Array.isArray(res)) return res;
        if (res && Array.isArray((res as any).data)) return (res as any).data;
        if (res && Array.isArray((res as any).items)) return (res as any).items;
        return [];
      } catch {
        return [];
      }
    },
    staleTime: 0,
    gcTime: 300000,
    refetchInterval: 10000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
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
      const isStatusActive =
        b.status === "CONFIRMED" ||
        b.status === "IN_PROGRESS" ||
        b.status === "RESCHEDULED" ||
        b.status === "HELD";

      if (!isStatusActive) return false;

      const startsAtIso =
        (b.pricing_snapshot?.starts_at as string) ||
        b.confirmed_at ||
        b.created_at;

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
        (a.pricing_snapshot?.starts_at as string) || a.confirmed_at || a.created_at,
      ).getTime();
      const timeB = new Date(
        (b.pricing_snapshot?.starts_at as string) || b.confirmed_at || b.created_at,
      ).getTime();
      return timeA - timeB;
    });

    const groupsMap = new Map<string, { timeKey: string; timeLabel: string; items: BookingDto[] }>();

    for (const b of sorted) {
      const startsAtIso =
        (b.pricing_snapshot?.starts_at as string) ||
        b.confirmed_at ||
        b.created_at;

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

  if (dayBookings.length === 0) {
    return null;
  }

  const handleOpenDetails = (b: BookingDto) => {
    const docName =
      (b.pricing_snapshot?.doctor_name as string) ||
      (b as any).doctor_name ||
      "دکتر سارا احمدی";
    const docSpecialty =
      (b.pricing_snapshot?.doctor_specialty as string) ||
      (b as any).doctor_specialty ||
      "متخصص قلب و عروق";
    const clinicName =
      (b.pricing_snapshot?.clinic_name as string) ||
      (b as any).clinic_name ||
      "کلینیک تخصصی سلامت یارا";
    const docAvatar =
      (b.pricing_snapshot?.doctor_avatar_url as string) ||
      (b as any).doctor_avatar_url ||
      (b as any).doctor?.avatar_url;
    const isOnline = Boolean(
      b.service_type_key === "online_video_consultation" ||
        b.service_type_key === "text_consultation" ||
        b.service_type_key?.includes("online"),
    );
    const serviceTitle =
      (b.pricing_snapshot?.service_title as string) ||
      (b as any).service_title ||
      (isOnline ? "مشاوره آنلاین تصویری یارا" : "ویزیت حضوری مطب تخصصی");
    const patientName =
      (b.pricing_snapshot?.patient_name as string) ||
      (b as any).patient_name ||
      (b as any).subject_display_name ||
      "خودم (بیمار اصلی)";
    const locationAddress = isOnline
      ? "اتاق اختصاصی ویزیت تصویری سلامت یارا"
      : (b.pricing_snapshot?.location_address as string) ||
        (b as any).location_address ||
        "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴";

    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.AppointmentDetail,
      params: {
        bookingId: b.booking_id,
        booking: b,
        doctorName: docName,
        doctorSpecialty: docSpecialty,
        doctorAvatarUrl: docAvatar,
        clinicName,
        serviceTitle,
        patientName,
        locationAddress,
        isOnline,
      },
    });
  };

  return (
    <View style={styles.container}>
      {groupedBookings.map((group) => (
        <View key={`appt-time-group-${group.timeKey}`} style={styles.timeGroup}>
          <View style={styles.timeSectionHeader} testID={`appt-time-section-${group.timeKey}`}>
            <AppText variant="labelMd" weight="bold" style={styles.timeLabelText}>
              {group.timeLabel}
            </AppText>
          </View>

          {group.items.map((booking) => {
            const docName =
              (booking.pricing_snapshot?.doctor_name as string) ||
              (booking as any).doctor_name ||
              "دکتر سارا احمدی";
            const docSpecialty =
              (booking.pricing_snapshot?.doctor_specialty as string) ||
              (booking as any).doctor_specialty ||
              "متخصص قلب و عروق";
            const clinicName =
              (booking.pricing_snapshot?.clinic_name as string) ||
              (booking as any).clinic_name ||
              "کلینیک تخصصی سلامت یارا";
            const docAvatar =
              (booking.pricing_snapshot?.doctor_avatar_url as string) ||
              (booking as any).doctor_avatar_url ||
              (booking as any).doctor?.avatar_url;
            const isOnline = Boolean(
              booking.service_type_key === "online_video_consultation" ||
                booking.service_type_key === "text_consultation" ||
                booking.service_type_key?.includes("online"),
            );
            const serviceTitle =
              (booking.pricing_snapshot?.service_title as string) ||
              (booking as any).service_title ||
              (isOnline ? "مشاوره آنلاین تصویری" : "ویزیت حضوری مطب تخصصی");
            const locationTitle =
              (booking.pricing_snapshot?.location_address as string) ||
              (booking as any).location_address;

            return (
              <TodayAppointmentCard
                key={booking.booking_id}
                booking={booking}
                doctorName={docName}
                doctorSpecialty={docSpecialty}
                clinicOrInstituteName={clinicName}
                doctorAvatarUrl={docAvatar}
                serviceTitle={serviceTitle}
                locationTitle={locationTitle}
                isOnline={isOnline}
                onPress={() => handleOpenDetails(booking)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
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
});
