/**
 * TodayAppointmentCard — Dedicated direct appointment card on Today Tab.
 *
 * Displays:
 * - Doctor Name, Specialty, Verified Badge, Photo/Avatar
 * - Service Type & Modality (In-Person / Online Video)
 * - Persian Solar Date & Time (e.g. دوشنبه ۲۶ آذر ۱۴۰۵ • ساعت ۱۷:۳۰)
 * - Location / Modality (Clinic Address or YARA Secure Telehealth Room)
 * - Booking Status Badge (تأییدشده / در حال انجام)
 * - Remaining Time Badge (امروز • ۲ ساعت دیگر / فردا)
 * - Action 1: «مشاهده جزئیات»
 * - Action 2: «مدیریت یا لغو نوبت»
 * - Action 3 (Online): «ورود به اتاق ویزیت» (Enabled ONLY within 15 min window before starts_at)
 * - Action 4: «افزودن به تقویم گوشی»
 */

import React, { useMemo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
} from "react-native";
import Toast from "react-native-toast-message";

import { useTheme } from "@/src/theme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { toPersianDigits } from "@/src/utils/digits";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { haptics } from "@/src/lib/haptics/haptics";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";
import { addAppointmentToCalendar } from "@/src/features/consultation/utils/appointmentCalendarService";

export interface TodayAppointmentCardProps {
  booking: BookingDto;
  doctorName?: string;
  doctorSpecialty?: string;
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
  doctorAvatarUrl,
  serviceTitle = "ویزیت تخصصی",
  locationTitle,
  startsAt,
  endsAt,
  onViewDetails,
  onManageOrCancel,
  onEnterOnlineRoom,
}) => {
  const theme = useTheme();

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
  const { dateLabel, timeLabel } = useMemo(() => {
    try {
      const d = new Date(appointmentStartIso);
      const jalali = formatJalaliDayFa(appointmentStartIso) || "امروز";
      const hours = d.getHours().toString().padStart(2, "0");
      const minutes = d.getMinutes().toString().padStart(2, "0");
      return {
        dateLabel: jalali,
        timeLabel: `${toPersianDigits(hours)}:${toPersianDigits(minutes)}`,
      };
    } catch {
      return { dateLabel: "امروز", timeLabel: "۱۷:۳۰" };
    }
  }, [appointmentStartIso]);

  // Remaining time calculation
  const remainingTimeBadge = useMemo(() => {
    try {
      const now = Date.now();
      const startMs = new Date(appointmentStartIso).getTime();
      const diffMs = startMs - now;
      const diffHours = Math.round(diffMs / (1000 * 60 * 60));
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

      if (diffMs <= 0 && diffMs > -45 * 60 * 1000) {
        return { text: "در حال برگزاری", isUrgent: true };
      }
      if (diffHours <= 0) {
        return { text: "تا دقایقی دیگر", isUrgent: true };
      }
      if (diffHours <= 3) {
        return { text: `امروز • ${toPersianDigits(diffHours)} ساعت دیگر`, isUrgent: true };
      }
      if (diffDays === 0 || diffHours <= 12) {
        return { text: `امروز • ساعت ${timeLabel}`, isUrgent: false };
      }
      if (diffDays === 1) {
        return { text: `فردا • ساعت ${timeLabel}`, isUrgent: false };
      }
      return { text: `${toPersianDigits(diffDays)} روز دیگر`, isUrgent: false };
    } catch {
      return { text: `امروز • ساعت ${timeLabel}`, isUrgent: false };
    }
  }, [appointmentStartIso, timeLabel]);

  // Online Visit Room Time Window (Active ONLY within 15 min before starts_at until ends_at)
  const isOnlineRoomActive = useMemo(() => {
    if (!isOnline) return false;
    const now = Date.now();
    const startMs = new Date(appointmentStartIso).getTime();
    const endMs = new Date(appointmentEndIso).getTime();
    const activeWindowStartMs = startMs - 15 * 60 * 1000; // 15 mins before
    return now >= activeWindowStartMs && now <= endMs;
  }, [isOnline, appointmentStartIso, appointmentEndIso]);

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

  const handleCalendarExport = async () => {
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

  const locationDisplay =
    locationTitle ||
    (isOnline
      ? "مشاوره آنلاین تصویری (اتاق اختصاصی یارا)"
      : "مطب تخصصی: تهران، خیابان ولیعصر، پلاک ۱۲۴");

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.card.background, borderColor: theme.colors.border.subtle }]}>
      {/* Top Header Row: Doctor Info + Badges */}
      <View style={styles.headerRow}>
        <View style={styles.doctorInfoWrap}>
          <Avatar
            uri={doctorAvatarUrl}
            name={doctorName}
            size={48}
          />
          <View style={styles.doctorTextWrap}>
            <View style={styles.doctorNameRow}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {doctorName}
              </AppText>
              <View style={styles.verifiedBadge}>
                <AppIcon name="Check" size={11} color="#FFFFFF" />
              </View>
            </View>
            <AppText variant="captionMd" color="secondary" numberOfLines={1}>
              {doctorSpecialty}
            </AppText>
          </View>
        </View>

        <View style={styles.statusBadgesCol}>
          <View style={[styles.statusBadge, { backgroundColor: "#DCFCE7", borderColor: "#86EFAC" }]}>
            <View style={[styles.statusDot, { backgroundColor: "#16A34A" }]} />
            <AppText variant="captionSm" weight="bold" style={{ color: "#15803D" }}>
              {booking.status === "IN_PROGRESS" ? "در حال انجام" : "تأییدشده"}
            </AppText>
          </View>

          <View style={[styles.modalityBadge, { backgroundColor: isOnline ? "#E0F2FE" : "#F3E8FF" }]}>
            <AppIcon
              name={isOnline ? "Video" : "MapPin"}
              size={11}
              color={isOnline ? "#0284C7" : "#7E22CE"}
            />
            <AppText
              variant="captionSm"
              weight="medium"
              style={{ color: isOnline ? "#0369A1" : "#6B21A8", marginRight: 3 }}
            >
              {isOnline ? "ویزیت آنلاین" : "ویزیت حضوری"}
            </AppText>
          </View>
        </View>
      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: theme.colors.border.subtle }]} />

      {/* Middle Details Box */}
      <View style={styles.detailsContainer}>
        {/* Date & Time Row */}
        <View style={styles.detailRow}>
          <View style={[styles.iconPill, { backgroundColor: theme.colors.action.primarySoft }]}>
            <AppIcon name="Calendar" size={14} color={theme.colors.action.primary} />
          </View>
          <View style={styles.detailTextCol}>
            <AppText variant="bodySm" weight="bold" color="primary">
              {dateLabel} • ساعت {timeLabel}
            </AppText>
            <AppText variant="captionSm" color="secondary">
              کد پیگیری نوبت: {toPersianDigits(booking.booking_number)}
            </AppText>
          </View>

          {/* Remaining Time Badge */}
          <View
            style={[
              styles.remainingBadge,
              {
                backgroundColor: remainingTimeBadge.isUrgent
                  ? "#FEE2E2"
                  : theme.colors.background.secondary,
              },
            ]}
          >
            <AppIcon
              name="Clock"
              size={12}
              color={remainingTimeBadge.isUrgent ? "#DC2626" : theme.colors.text.secondary}
            />
            <AppText
              variant="captionSm"
              weight="bold"
              style={{
                color: remainingTimeBadge.isUrgent ? "#B91C1C" : theme.colors.text.secondary,
                marginRight: 4,
              }}
            >
              {remainingTimeBadge.text}
            </AppText>
          </View>
        </View>

        {/* Location / Modality Row */}
        <View style={styles.detailRow}>
          <View style={[styles.iconPill, { backgroundColor: isOnline ? "#E0F2FE" : "#ECFDF5" }]}>
            <AppIcon
              name={isOnline ? "Video" : "MapPin"}
              size={14}
              color={isOnline ? "#0284C7" : "#059669"}
            />
          </View>
          <View style={styles.detailTextCol}>
            <AppText variant="captionMd" color="primary" numberOfLines={2}>
              {locationDisplay}
            </AppText>
          </View>
        </View>
      </View>

      {/* Online Room Button (Conditional) */}
      {isOnline && (
        <View style={styles.onlineRoomWrapper}>
          <Pressable
            testID="btn-enter-teleconsultation-room"
            accessibilityRole="button"
            accessibilityLabel={
              isOnlineRoomActive
                ? "ورود به اتاق ویزیت تصویری آنلاین"
                : "ورود به اتاق ویزیت تصویری (غیرفعال)"
            }
            onPress={handleOnlineRoomPress}
            style={({ pressed }) => [
              styles.onlineRoomBtn,
              isOnlineRoomActive ? styles.onlineRoomBtnActive : styles.onlineRoomBtnInactive,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <AppIcon
              name={isOnlineRoomActive ? "Video" : "Clock"}
              size={18}
              color={isOnlineRoomActive ? "#FFFFFF" : "#64748B"}
            />
            <AppText
              variant="bodySm"
              weight="bold"
              style={[
                styles.onlineRoomBtnText,
                { color: isOnlineRoomActive ? "#FFFFFF" : "#64748B" },
              ]}
            >
              {isOnlineRoomActive
                ? "ورود به اتاق ویزیت تصویری"
                : "ورود به اتاق ویزیت (فعال‌سازی ۱۵ دقیقه قبل از نوبت)"}
            </AppText>
          </Pressable>
        </View>
      )}

      {/* Bottom Action Buttons Row */}
      <View style={styles.actionsRow}>
        <Pressable
          testID="btn-view-booking-details"
          accessibilityRole="button"
          accessibilityLabel="مشاهده جزئیات نوبت"
          onPress={() => {
            haptics.buttonPress();
            onViewDetails(booking);
          }}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.primaryActionBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
          ]}
        >
          <AppIcon name="Eye" size={14} color="#1E293B" />
          <AppText variant="captionMd" weight="bold" color="primary" style={styles.actionBtnText}>
            مشاهده جزئیات
          </AppText>
        </Pressable>

        <Pressable
          testID="btn-manage-cancel-booking"
          accessibilityRole="button"
          accessibilityLabel="مدیریت یا لغو نوبت"
          onPress={() => {
            haptics.buttonPress();
            onManageOrCancel(booking);
          }}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.secondaryActionBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
          ]}
        >
          <AppIcon name="Settings" size={14} color="#64748B" />
          <AppText variant="captionMd" weight="medium" color="secondary" style={styles.actionBtnText}>
            مدیریت یا لغو
          </AppText>
        </Pressable>

        <Pressable
          testID="btn-add-to-calendar"
          accessibilityRole="button"
          accessibilityLabel="افزودن به تقویم گوشی"
          onPress={handleCalendarExport}
          style={({ pressed }) => [
            styles.iconActionBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.95 }] },
          ]}
        >
          <AppIcon name="CalendarPlus" size={16} color={theme.colors.action.primary} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  headerRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  doctorInfoWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  doctorTextWrap: {
    flex: 1,
    alignItems: "flex-end",
  },
  doctorNameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
  },
  verifiedBadge: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  statusBadgesCol: {
    alignItems: "flex-start",
    gap: 4,
  },
  statusBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 0.5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  modalityBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 10,
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },
  detailsContainer: {
    gap: 10,
  },
  detailRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  iconPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  detailTextCol: {
    flex: 1,
    alignItems: "flex-end",
  },
  remainingBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  onlineRoomWrapper: {
    marginTop: 12,
  },
  onlineRoomBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  onlineRoomBtnActive: {
    backgroundColor: "#16A34A",
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  onlineRoomBtnInactive: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  onlineRoomBtnText: {
    textAlign: "center",
  },
  actionsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
  },
  actionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    flex: 1,
  },
  primaryActionBtn: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  secondaryActionBtn: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  actionBtnText: {
    marginRight: 2,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    alignItems: "center",
    justifyContent: "center",
  },
});
