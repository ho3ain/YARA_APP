/**
 * TodayAppointmentCard — Dedicated direct appointment card on Today Tab.
 *
 * Designed to match the clean, modern aesthetic of the Norbridge health card design:
 * - Circular Doctor Avatar
 * - Dark Navy Bold Doctor Title (e.g. دکتر سارا احمدی)
 * - Gray Subtitle for Clinic/Institute or Specialty (e.g. کلینیک تخصصی نوربریج)
 * - Sky-blue Action Arrow (ArrowLeft in RTL)
 * - Bottom Metadata Row with Sky-blue Clock and Calendar icons
 * - Modality / Status badge (حضوری / آنلاین / تأییدشده)
 * - Conditional Active Telehealth Entry Room (15-min window)
 */

import React, { useMemo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
} from "react-native";
import Toast from "react-native-toast-message";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { toPersianDigits } from "@/src/utils/digits";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { haptics } from "@/src/lib/haptics";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";

export interface TodayAppointmentCardProps {
  booking: BookingDto;
  doctorName?: string;
  doctorSpecialty?: string;
  clinicOrInstituteName?: string;
  doctorAvatarUrl?: string;
  serviceTitle?: string;
  locationTitle?: string;
  startsAt?: string;
  endsAt?: string;
  onViewDetails: (booking: BookingDto) => void;
  onManageOrCancel: (booking: BookingDto) => void;
  onEnterOnlineRoom?: (booking: BookingDto) => void;
}

export const TodayAppointmentCard: React.FC<TodayAppointmentCardProps> = ({
  booking,
  doctorName = "دکتر سارا احمدی",
  doctorSpecialty = "متخصص قلب و عروق",
  clinicOrInstituteName = "کلینیک تخصصی قلب و عروق نوربریج",
  doctorAvatarUrl,
  serviceTitle = "ویزیت تخصصی",
  locationTitle,
  startsAt,
  endsAt,
  onViewDetails,
  onManageOrCancel,
  onEnterOnlineRoom,
}) => {
  const theme = useAppTheme();

  const isOnline =
    booking.service_type_key === "online_video_consultation" ||
    booking.service_type_key === "text_consultation" ||
    booking.service_type_key?.includes("online");

  const appointmentStartIso =
    startsAt ||
    (booking.pricing_snapshot?.starts_at as string) ||
    booking.confirmed_at ||
    booking.created_at;

  const appointmentEndIso =
    endsAt ||
    (booking.pricing_snapshot?.ends_at as string) ||
    new Date(new Date(appointmentStartIso).getTime() + 30 * 60000).toISOString();

  // Persian date & time calculation
  const { dateLabel, timeLabel, timeRangeLabel } = useMemo(() => {
    try {
      const dStart = new Date(appointmentStartIso);
      const dEnd = new Date(appointmentEndIso);
      const jalali = formatJalaliDayFa(appointmentStartIso) || "امروز";
      const startH = dStart.getHours().toString().padStart(2, "0");
      const startM = dStart.getMinutes().toString().padStart(2, "0");
      const endH = dEnd.getHours().toString().padStart(2, "0");
      const endM = dEnd.getMinutes().toString().padStart(2, "0");

      return {
        dateLabel: jalali,
        timeLabel: `${toPersianDigits(startH)}:${toPersianDigits(startM)}`,
        timeRangeLabel: `${toPersianDigits(startH)}:${toPersianDigits(startM)} الی ${toPersianDigits(endH)}:${toPersianDigits(endM)}`,
      };
    } catch {
      return {
        dateLabel: "امروز",
        timeLabel: "۱۷:۳۰",
        timeRangeLabel: "۱۱:۰۰ الی ۱۳:۰۰",
      };
    }
  }, [appointmentStartIso, appointmentEndIso]);

  // Online Visit Room Time Window (Active ONLY within 15 min before starts_at until ends_at)
  const isOnlineRoomActive = useMemo(() => {
    if (!isOnline) return false;
    const now = Date.now();
    const startMs = new Date(appointmentStartIso).getTime();
    const endMs = new Date(appointmentEndIso).getTime();
    const activeWindowStartMs = startMs - 15 * 60 * 1000; // 15 mins before
    return now >= activeWindowStartMs && now <= endMs;
  }, [isOnline, appointmentStartIso, appointmentEndIso]);

  const handleCardPress = () => {
    haptics.selection();
    onViewDetails(booking);
  };

  const handleOnlineRoomPress = () => {
    haptics.buttonPress();
    if (isOnlineRoomActive) {
      if (onEnterOnlineRoom) {
        onEnterOnlineRoom(booking);
      } else {
        Toast.show({
          type: "info",
          text1: "ورود به اتاق ویزیت تصویری",
          text2: "در حال اتصال به اتاق امن مشاوره آنلاین یارا...",
          position: "bottom",
          bottomOffset: 85,
        });
      }
    } else {
      Toast.show({
        type: "info",
        text1: "زمان ورود به اتاق ویزیت",
        text2: `اتاق ویزیت آنلاین ۱۵ دقیقه پیش از شروع نوبت (ساعت ${timeLabel}) فعال می‌شود.`,
        position: "bottom",
        bottomOffset: 85,
      });
    }
  };

  const handleCalendarExport = async (e: any) => {
    e?.stopPropagation?.();
    haptics.buttonPress();
    await addAppointmentToCalendar({
      bookingId: booking.booking_id,
      bookingNumber: booking.booking_number,
      doctorName,
      specialty: doctorSpecialty,
      serviceTitle,
      location:
        locationTitle ||
        (isOnline
          ? "بستر ارتباط تصویری یارا"
          : "تهران، خیابان ولیعصر، نبش توانیر، ساختمان پزشکان، پلاک ۱۲۴"),
      startsAt: appointmentStartIso,
      endsAt: appointmentEndIso,
      isOnline,
      status: booking.status === "RESCHEDULED" ? "RESCHEDULED" : "CONFIRMED",
    });
  };

  const subtitleDisplay = clinicOrInstituteName || doctorSpecialty;

  return (
    <Pressable
      testID="btn-appointment-card"
      accessibilityRole="button"
      accessibilityLabel={`نوبت ویزیت با ${doctorName} در ${subtitleDisplay}، تاریخ ${dateLabel} ساعت ${timeRangeLabel}`}
      onPress={handleCardPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.background.surface,
          borderColor: theme.colors.border.secondary,
        },
        pressed && { opacity: 0.94, transform: [{ scale: 0.99 }] },
      ]}
    >
      {/* ── Top Header Row (Doctor Avatar + Name/Institute + Blue Arrow) ── */}
      <View style={styles.topHeaderRow}>
        <View style={styles.doctorProfileGroup}>
          <View style={styles.avatarWrapper}>
            <Avatar
              uri={doctorAvatarUrl}
              name={doctorName}
              size={52}
            />
          </View>

          <View style={styles.doctorNameAndInstCol}>
            <View style={styles.doctorNameRow}>
              <AppText variant="bodyLg" weight="bold" style={styles.doctorNameText}>
                {doctorName}
              </AppText>
              <View style={styles.verifiedBadge}>
                <AppIcon name="Check" size={11} color="#FFFFFF" />
              </View>
            </View>

            <AppText variant="captionMd" style={styles.instituteSubtitleText} numberOfLines={1}>
              {subtitleDisplay}
            </AppText>
          </View>
        </View>

        {/* Sky-Blue Action Arrow */}
        <View style={styles.arrowButtonWrap}>
          <AppIcon
            name="ArrowLeft"
            size={22}
            color="#0284C7"
            strokeWidth={2.2}
          />
        </View>
      </View>

      {/* ── Bottom Metadata Row (Clock + Time, Calendar + Date, Modality Tag) ── */}
      <View style={styles.bottomMetadataRow}>
        <View style={styles.metaItemsGroup}>
          {/* Time with Sky-Blue Clock Icon */}
          <View style={styles.metaItem}>
            <AppIcon name="Clock" size={16} color="#0284C7" strokeWidth={1.8} />
            <AppText variant="captionMd" weight="medium" style={styles.metaItemText}>
              {timeRangeLabel}
            </AppText>
          </View>

          {/* Date with Sky-Blue Calendar Icon */}
          <View style={styles.metaItem}>
            <AppIcon name="Calendar" size={16} color="#0284C7" strokeWidth={1.8} />
            <AppText variant="captionMd" weight="medium" style={styles.metaItemText}>
              {dateLabel}
            </AppText>
          </View>
        </View>

        {/* Status / Modality Tag */}
        <View style={styles.statusTagWrapper}>
          <View
            style={[
              styles.modalityPill,
              { backgroundColor: isOnline ? "#E0F2FE" : "#F1F5F9" },
            ]}
          >
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: isOnline ? "#0284C7" : "#475569" }}
            >
              {isOnline ? "آنلاین" : "حضوری"}
            </AppText>
          </View>
        </View>
      </View>

      {/* ── Online Teleconsultation Quick Entry Button (Active in 15m window) ── */}
      {isOnline && isOnlineRoomActive && (
        <View style={styles.activeRoomBanner}>
          <Pressable
            testID="btn-enter-teleconsultation-room"
            accessibilityRole="button"
            accessibilityLabel="ورود به اتاق ویزیت تصویری آنلاین"
            onPress={(e) => {
              e.stopPropagation();
              handleOnlineRoomPress();
            }}
            style={({ pressed }) => [
              styles.activeRoomBtn,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <AppIcon name="Video" size={16} color="#FFFFFF" />
            <AppText variant="bodySm" weight="bold" style={styles.activeRoomBtnText}>
              ورود به اتاق ویزیت تصویری (اکنون فعال است)
            </AppText>
          </Pressable>
        </View>
      )}

      {/* ── Quick Action Pills (View Details, Manage, Calendar) ── */}
      <View style={styles.quickActionsBar}>
        <Pressable
          testID="btn-view-booking-details"
          accessibilityRole="button"
          accessibilityLabel="مشاهده جزئیات"
          onPress={(e) => {
            e.stopPropagation();
            haptics.buttonPress();
            onViewDetails(booking);
          }}
          style={({ pressed }) => [
            styles.quickActionPill,
            pressed && { opacity: 0.7 },
          ]}
        >
          <AppIcon name="Eye" size={13} color="#475569" />
          <AppText variant="captionSm" weight="medium" color="secondary">
            مشاهده جزئیات
          </AppText>
        </Pressable>

        <Pressable
          testID="btn-manage-cancel-booking"
          accessibilityRole="button"
          accessibilityLabel="مدیریت یا لغو"
          onPress={(e) => {
            e.stopPropagation();
            haptics.buttonPress();
            onManageOrCancel(booking);
          }}
          style={({ pressed }) => [
            styles.quickActionPill,
            pressed && { opacity: 0.7 },
          ]}
        >
          <AppIcon name="Settings" size={13} color="#475569" />
          <AppText variant="captionSm" weight="medium" color="secondary">
            مدیریت یا لغو
          </AppText>
        </Pressable>

        <Pressable
          testID="btn-add-to-calendar"
          accessibilityRole="button"
          accessibilityLabel="افزودن به تقویم گوشی"
          onPress={handleCalendarExport}
          style={({ pressed }) => [
            styles.quickActionPill,
            styles.calendarPill,
            pressed && { opacity: 0.7 },
          ]}
        >
          <AppIcon name="CalendarPlus" size={13} color="#0284C7" />
          <AppText variant="captionSm" weight="bold" style={{ color: "#0284C7" }}>
            تقویم گوشی
          </AppText>
        </Pressable>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 18,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 3,
  },
  topHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  doctorProfileGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  avatarWrapper: {
    position: "relative",
  },
  doctorNameAndInstCol: {
    flex: 1,
    alignItems: "flex-end",
    gap: 3,
  },
  doctorNameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  doctorNameText: {
    color: "#0A2540",
    fontSize: 16,
    letterSpacing: -0.2,
  },
  verifiedBadge: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  instituteSubtitleText: {
    color: "#718096",
    fontSize: 13,
  },
  arrowButtonWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 4,
  },
  bottomMetadataRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
    paddingBottom: 8,
    borderTopWidth: 0.5,
    borderTopColor: "#F1F5F9",
  },
  metaItemsGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 18,
    flexWrap: "wrap",
    flex: 1,
  },
  metaItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  metaItemText: {
    color: "#475569",
    fontSize: 13,
  },
  statusTagWrapper: {
    alignItems: "flex-start",
  },
  modalityPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  activeRoomBanner: {
    marginTop: 10,
    marginBottom: 4,
  },
  activeRoomBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#16A34A",
    paddingVertical: 10,
    borderRadius: 14,
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  activeRoomBtnText: {
    color: "#FFFFFF",
  },
  quickActionsBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: "#F8FAFC",
  },
  quickActionPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    borderWidth: 0.5,
    borderColor: "#E2E8F0",
  },
  calendarPill: {
    backgroundColor: "#F0F9FF",
    borderColor: "#BAE6FD",
  },
});
