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
  const [dismissedUntilTimestamp, setDismissedUntilTimestamp] = useState<number | null>(null);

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

  // Second-by-second countdown & 30-second snooze evaluator
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTimestamp(now);

      // Check if 30s dismissal snooze has elapsed
      if (dismissedUntilTimestamp && now >= dismissedUntilTimestamp) {
        setDismissedUntilTimestamp(null);
      }

      // Check if active hold expired
      if (activeHoldBooking?.hold_expires_at) {
        const msLeft = new Date(activeHoldBooking.hold_expires_at).getTime() - now;
        if (msLeft <= 0) {
          queryClient.invalidateQueries({ queryKey: ["booking-mine"] });
          queryClient.invalidateQueries({ queryKey: ["booking-availability"] });
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeHoldBooking, dismissedUntilTimestamp, queryClient]);

  // Slide down dismiss animation
  const translateY = useRef(new Animated.Value(140)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const [isVisibleInDom, setIsVisibleInDom] = useState(false);

  const isSnoozed = Boolean(
    dismissedUntilTimestamp && currentTimestamp < dismissedUntilTimestamp,
  );

  const shouldShow =
    Boolean(activeHoldBooking) &&
    !isSnoozed &&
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
          toValue: 140,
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
      // Robust nested stack navigation to Root.Consultation -> Consultation.Checkout
      navigationRef.navigate(Routes.Root.Consultation as any, {
        screen: Routes.Consultation.Checkout,
        params: {
          bookingId: activeHoldBooking.booking_id,
          booking: activeHoldBooking,
          slotId: activeHoldBooking.slot_id,
          providerUserId: activeHoldBooking.provider_user_id,
          recipientName: recipientLabel,
          initialHoldExpiresAt: activeHoldBooking.hold_expires_at,
        },
      });
    }
  };

  const handleDismiss30Seconds = () => {
    haptics.selection();
    // Snooze banner for 30 seconds
    setDismissedUntilTimestamp(Date.now() + 30000);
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
        {/* Right side: Timer Pill & Main Text (RTL) */}
        <View style={styles.rightContentWrap}>
          <View style={styles.timerPill}>
            <AppText variant="labelLg" weight="bold" style={styles.timerText}>
              {timerFormatted}
            </AppText>
          </View>

          <AppText
            variant="bodyMd"
            weight="bold"
            color="primary"
            numberOfLines={1}
            style={styles.bannerTitle}
          >
            رزرو نوبت خود را نهایی کنید
          </AppText>
        </View>

        {/* Left side: Green Action Button & Close X Button (RTL) */}
        <View style={styles.leftActionsWrap}>
          <Pressable
            onPress={handleBannerPress}
            style={({ pressed }) => [
              styles.actionButton,
              pressed && { opacity: 0.85 },
            ]}
          >
            <AppText variant="bodySm" weight="bold" style={styles.actionButtonText}>
              نهایی‌سازی
            </AppText>
          </Pressable>

          <Pressable
            onPress={handleDismiss30Seconds}
            hitSlop={12}
            style={({ pressed }) => [
              styles.closeButton,
              pressed && { opacity: 0.6 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="بستن موقت بنر"
          >
            <AppIcon name="X" size={17} color={theme.colors.text.tertiary} />
          </Pressable>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function createStyles(theme: AppTheme, insets: { bottom: number }) {
  const bottomOffset = Math.max(insets.bottom + 8, 16);

  return StyleSheet.create({
    floatingContainer: {
      position: "absolute",
      bottom: bottomOffset,
      left: 16,
      right: 16,
      zIndex: 9999,
      elevation: 12,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: theme.isDark ? 0.35 : 0.12,
      shadowRadius: 16,
    },
    bannerCard: {
      backgroundColor: theme.isDark ? "#1E293B" : "#FFFFFF",
      borderRadius: 24,
      borderWidth: 0,
      paddingVertical: 8,
      paddingHorizontal: 12,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    rightContentWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      flex: 1,
      marginRight: 2,
    },
    timerPill: {
      backgroundColor: theme.isDark ? "#334155" : "#F1F5F9",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    timerText: {
      color: theme.isDark ? "#F8FAFC" : "#0F172A",
      fontSize: 15,
      textAlign: "center",
    },
    bannerTitle: {
      flex: 1,
      textAlign: "right",
      fontSize: 14,
    },
    leftActionsWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    actionButton: {
      backgroundColor: "#16A34A",
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    actionButtonText: {
      color: "#FFFFFF",
      fontSize: 14,
    },
    closeButton: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
  });
}
