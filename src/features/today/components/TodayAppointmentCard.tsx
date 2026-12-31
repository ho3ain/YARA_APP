/**
 * TodayAppointmentCard — Appointment card on Today Tab conforming to Yara Design System.
 *
 * Structure:
 * - Row 1 (Top Row): Right = "ویزیت متخصص قلب", Left = "نوبت حضوری / نوبت آنلاین"
 * - Row 2 (Bottom Row): Doctor Profile Avatar + Doctor Name (with verified checkmark)
 * - Tapping navigates to AppointmentDetailScreen.
 * - Conforms strictly to Yara Today screen card design tokens.
 */

import React, { useMemo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
} from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Avatar } from "@/src/components/avatar/Avatar";
import { haptics } from "@/src/lib/haptics";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";

export interface TodayAppointmentCardProps {
  booking: BookingDto;
  doctorName?: string;
  doctorSpecialty?: string;
  clinicOrInstituteName?: string;
  doctorAvatarUrl?: string;
  serviceTitle?: string;
  locationTitle?: string;
  isOnline?: boolean;
  onPress: () => void;
}

export const TodayAppointmentCard: React.FC<TodayAppointmentCardProps> = ({
  booking,
  doctorName = "پزشک",
  doctorSpecialty,
  doctorAvatarUrl,
  serviceTitle,
  isOnline: isOnlineProp,
  onPress,
}) => {
  const theme = useAppTheme();

  const isOnline =
    isOnlineProp ??
    (booking.service_type_key === "online_video_consultation" ||
      booking.service_type_key === "text_consultation" ||
      Boolean(booking.service_type_key?.includes("online")));

  // Format the Specialty Header Title (e.g. "ویزیت متخصص قلب و عروق" / "ویزیت فوق تخصص مغز و اعصاب")
  const specialtyTitle = useMemo(() => {
    if (doctorSpecialty && doctorSpecialty !== "—") {
      const clean = doctorSpecialty.trim();
      if (
        clean.startsWith("متخصص") ||
        clean.startsWith("فوق تخصص") ||
        clean.startsWith("پزشک") ||
        clean.startsWith("دکتر")
      ) {
        return `ویزیت ${clean}`;
      }
      return `ویزیت متخصص ${clean}`;
    }
    if (serviceTitle && serviceTitle !== "—") return serviceTitle;
    return "ویزیت پزشک متخصص";
  }, [doctorSpecialty, serviceTitle]);

  // Format Modality Label (e.g. "نوبت حضوری" / "نوبت آنلاین")
  const modalityLabel = isOnline ? "نوبت آنلاین" : "نوبت حضوری";

  const handleCardPress = () => {
    haptics.selection();
    onPress();
  };

  return (
    <Pressable
      testID="btn-appointment-card"
      accessibilityRole="button"
      accessibilityLabel={`${specialtyTitle}، ${doctorName}، ${modalityLabel}`}
      onPress={handleCardPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.background.surface,
          borderColor: theme.colors.border.secondary,
          ...theme.shadows.xs,
        },
        pressed && { opacity: theme.motion.pressed.opacity, transform: [{ scale: 0.99 }] },
      ]}
    >
      {/* ── Row 1 (Top Row): Right = "ویزیت متخصص قلب", Left = "نوبت حضوری / نوبت آنلاین" ── */}
      <View style={styles.topRow}>
        <AppText
          variant="bodyMd"
          weight="bold"
          color="primary"
          style={styles.specialtyTitleText}
          numberOfLines={1}
        >
          {specialtyTitle}
        </AppText>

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
            {modalityLabel}
          </AppText>
        </View>
      </View>

      {/* ── Row 2 (Bottom Row): Doctor Profile Avatar + Doctor Name ── */}
      <View style={styles.doctorRow}>
        <Avatar
          value={null}
          photoUrl={doctorAvatarUrl}
          fallbackName={doctorName}
          size="md"
        />
        <View style={styles.doctorNameGroup}>
          <AppText variant="bodySm" weight="medium" color="secondary">
            {doctorName}
          </AppText>
          {Boolean(
            (booking.pricing_snapshot as Record<string, unknown> | undefined)
              ?.doctor_verified === true ||
              (booking as any).doctor_verified === true ||
              (booking as any).doctor?.is_verified === true,
          ) ? (
            <View style={styles.verifiedBadge} testID="appointment-verified-badge">
              <AppIcon name="Check" size={9} color="#FFFFFF" strokeWidth={2.8} />
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    width: "100%",
    marginBottom: 8,
  },
  topRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 8,
  },
  specialtyTitleText: {
    flexShrink: 1,
  },
  modalityPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  doctorRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  doctorNameGroup: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  verifiedBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
});
