import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { bookingApi, type BookingDto } from "@/src/lib/api/endpoints";
import { haptics } from "@/src/lib/haptics";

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

export function GlobalPendingBookingBanner() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [currentTimestamp, setCurrentTimestamp] = useState<number>(Date.now());
  const [currentRouteName, setCurrentRouteName] = useState<string>("");

  // Track navigation state changes to hide banner on checkout screen
  useEffect(() => {
    const checkRoute = () => {
      if (navigationRef.isReady()) {
        const route = navigationRef.getCurrentRoute();
        setCurrentRouteName(route?.name || "");
      }
    };
    checkRoute();
    const interval = setInterval(checkRoute, 1000);
    return () => clearInterval(interval);
  }, []);

  const myBookingsQuery = useQuery({
    queryKey: ["booking-mine"],
    refetchInterval: 10000,
    queryFn: () => bookingApi.listMine().catch(() => []),
  });

  const bookingsList: BookingDto[] = (myBookingsQuery.data || []) as BookingDto[];

  // Find active held booking (< 10 minutes)
  const activeHoldBooking = useMemo(() => {
    return bookingsList.find(
      (b) =>
        b.status === "HELD" &&
        b.hold_expires_at &&
        new Date(b.hold_expires_at).getTime() > currentTimestamp,
    );
  }, [bookingsList, currentTimestamp]);

  // Second-by-second countdown
  useEffect(() => {
    if (!activeHoldBooking?.hold_expires_at) return;

    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTimestamp(now);

      const msLeft = new Date(activeHoldBooking.hold_expires_at!).getTime() - now;
      if (msLeft <= 0) {
        queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
        queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeHoldBooking, queryClient]);

  // Slide down dismiss animation
  const translateY = useRef(new Animated.Value(120)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const [isVisibleInDom, setIsVisibleInDom] = useState(false);

  const shouldShow =
    Boolean(activeHoldBooking) &&
    currentRouteName !== Routes.Consultation.Checkout;

  useEffect(() => {
    if (shouldShow) {
      setIsVisibleInDom(true);
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          speed: 18,
          bounciness: 4,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 120,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setIsVisibleInDom(false);
      });
    }
  }, [shouldShow, translateY, opacity]);

  if (!isVisibleInDom && !shouldShow) {
    return null;
  }

  const msLeft = activeHoldBooking?.hold_expires_at
    ? Math.max(0, new Date(activeHoldBooking.hold_expires_at).getTime() - currentTimestamp)
    : 0;
  const secTotal = Math.floor(msLeft / 1000);
  const mins = Math.floor(secTotal / 60);
  const secs = secTotal % 60;
  const timerFormatted = `${toPersianDigits(mins)}:${toPersianDigits(secs < 10 ? `0${secs}` : secs)}`;

  const recipientLabel =
    activeHoldBooking?.subject_display_name || "بیمار اصلی";

  const handleBannerPress = () => {
    if (!activeHoldBooking) return;
    haptics.selection();

    if (navigationRef.isReady()) {
      navigationRef.navigate(Routes.Consultation.Checkout as any, {
        bookingId: activeHoldBooking.booking_id,
        booking: activeHoldBooking,
        slotId: activeHoldBooking.slot_id,
        providerUserId: activeHoldBooking.provider_user_id,
        recipientName: recipientLabel,
        initialHoldExpiresAt: activeHoldBooking.hold_expires_at,
      });
    }
  };

  const styles = createStyles(theme, insets);

  return (
    <Animated.View
      style={[
        styles.floatingContainer,
        {
          transform: [{ translateY }],
          opacity,
        },
      ]}
      pointerEvents={shouldShow ? "auto" : "none"}
    >
      <Pressable onPress={handleBannerPress} style={styles.bannerCard}>
        {/* Right side: Alert Clock Icon & Text Info (RTL) */}
        <View style={styles.infoRow}>
          <View style={styles.iconCircle}>
            <AppIcon name="Clock" size={18} color="#D97706" />
          </View>

          <View style={styles.textWrap}>
            <View style={styles.titleRow}>
              <AppText variant="labelLg" weight="bold" style={styles.bannerTitle}>
                رزرو نوبت نیمه‌کاره شما
              </AppText>
              <View style={styles.timerPill}>
                <AppText variant="captionSm" weight="bold" style={styles.timerText}>
                  {timerFormatted}
                </AppText>
              </View>
            </View>

            <AppText
              variant="captionSm"
              numberOfLines={1}
              style={styles.bannerSubtitle}
            >
              برای «{recipientLabel}» • کلیک برای نهایی‌سازی
            </AppText>
          </View>
        </View>

        {/* Left side: Action Button (RTL) */}
        <View style={styles.actionPill}>
          <AppText variant="captionSm" weight="bold" style={styles.actionPillText}>
            نهایی‌سازی
          </AppText>
          <AppIcon name="ChevronLeft" size={14} color="#FFFFFF" strokeWidth={2.5} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

function createStyles(theme: AppTheme, insets: { bottom: number }) {
  const bottomOffset = Math.max(insets.bottom + 12, 20);

  return StyleSheet.create({
    floatingContainer: {
      position: "absolute",
      bottom: bottomOffset,
      left: 16,
      right: 16,
      zIndex: 9999,
      elevation: 12,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
    },
    bannerCard: {
      backgroundColor: theme.isDark ? "#1E293B" : "#FFFBEB",
      borderColor: theme.isDark ? "#D97706" : "#F59E0B",
      borderWidth: 1.5,
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 14,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    infoRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.isDark ? "rgba(217, 119, 6, 0.2)" : "#FEF3C7",
      alignItems: "center",
      justifyContent: "center",
    },
    textWrap: {
      flex: 1,
      alignItems: "flex-end",
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    bannerTitle: {
      color: theme.isDark ? "#F8FAFC" : "#92400E",
      textAlign: "right",
    },
    timerPill: {
      backgroundColor: theme.isDark ? "rgba(217, 119, 6, 0.25)" : "#FDE68A",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    timerText: {
      color: theme.isDark ? "#FCD34D" : "#B45309",
    },
    bannerSubtitle: {
      color: theme.isDark ? "#94A3B8" : "#B45309",
      textAlign: "right",
      marginTop: 2,
    },
    actionPill: {
      backgroundColor: "#D97706",
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 10,
      marginLeft: 8,
    },
    actionPillText: {
      color: "#FFFFFF",
    },
  });
}
