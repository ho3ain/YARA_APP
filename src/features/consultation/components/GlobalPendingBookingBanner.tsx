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
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  // Track navigation state changes to hide banner on checkout and booking screens
  useEffect(() => {
    const checkRoute = () => {
      if (navigationRef.isReady()) {
        const route = navigationRef.getCurrentRoute();
        setCurrentRouteName(route?.name || "");
      }
    };
    checkRoute();

    let unsubscribe: (() => void) | undefined;
    if (navigationRef.isReady()) {
      unsubscribe = navigationRef.addListener("state", checkRoute);
    }

    const interval = setInterval(checkRoute, 500);
    return () => {
      clearInterval(interval);
      unsubscribe?.();
    };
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
        b &&
        b.status === "HELD" &&
        b.hold_expires_at &&
        new Date(b.hold_expires_at).getTime() > currentTimestamp &&
        (!b.created_at || (currentTimestamp - new Date(b.created_at).getTime() < 10 * 60 * 1000)),
    );
  }, [bookingsList, currentTimestamp]);

  // Second-by-second countdown
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTimestamp(now);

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
  }, [activeHoldBooking, queryClient]);

  // Animation values for Full Banner
  const bannerTranslateY = useRef(new Animated.Value(140)).current;
  const bannerOpacity = useRef(new Animated.Value(0)).current;
  const bannerScale = useRef(new Animated.Value(0.92)).current;

  // Animation values for Collapsed Green Tab
  const tabTranslateY = useRef(new Animated.Value(60)).current;
  const tabOpacity = useRef(new Animated.Value(0)).current;
  const tabScale = useRef(new Animated.Value(0.7)).current;

  const [isVisibleInDom, setIsVisibleInDom] = useState(false);

  // Exclude Checkout / Invoice screen, Doctor Booking screen, Confirmation, Failed and Detail screens
  const isExcludedScreen = useMemo(() => {
    return (
      currentRouteName === Routes.Consultation.Checkout ||
      currentRouteName === Routes.Consultation.Booking ||
      currentRouteName === Routes.Consultation.AppointmentConfirmation ||
      currentRouteName === Routes.Consultation.AppointmentPaymentFailed ||
      currentRouteName === Routes.Consultation.AppointmentDetail ||
      currentRouteName.includes("Checkout") ||
      currentRouteName.includes("Booking") ||
      currentRouteName.includes("Confirmation") ||
      currentRouteName.includes("PaymentFailed") ||
      currentRouteName.includes("AppointmentDetail")
    );
  }, [currentRouteName]);

  const shouldShow = Boolean(activeHoldBooking) && !isExcludedScreen;

  useEffect(() => {
    if (!shouldShow) {
      // Completely hide both banner and tab
      Animated.parallel([
        Animated.timing(bannerTranslateY, {
          toValue: 140,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(bannerOpacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(tabTranslateY, {
          toValue: 60,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(tabOpacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setIsVisibleInDom(false);
      });
      return;
    }

    setIsVisibleInDom(true);

    if (!isCollapsed) {
      // Expand Full Banner, Collapse Green Tab
      Animated.parallel([
        // Banner Spring in
        Animated.spring(bannerTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          speed: 18,
          bounciness: 5,
        }),
        Animated.spring(bannerScale, {
          toValue: 1,
          useNativeDriver: true,
          speed: 18,
          bounciness: 5,
        }),
        Animated.timing(bannerOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),

        // Tab Spring out
        Animated.timing(tabTranslateY, {
          toValue: 60,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(tabScale, {
          toValue: 0.7,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(tabOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Collapse Full Banner, Show Green Tab with delightful bouncy spring
      Animated.parallel([
        // Banner Slide out
        Animated.timing(bannerTranslateY, {
          toValue: 140,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(bannerScale, {
          toValue: 0.92,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(bannerOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),

        // Tab Bouncy Spring in
        Animated.spring(tabTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          speed: 16,
          bounciness: 8,
        }),
        Animated.spring(tabScale, {
          toValue: 1,
          useNativeDriver: true,
          speed: 16,
          bounciness: 8,
        }),
        Animated.timing(tabOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [
    shouldShow,
    isCollapsed,
    bannerTranslateY,
    bannerScale,
    bannerOpacity,
    tabTranslateY,
    tabScale,
    tabOpacity,
  ]);

  if (!shouldShow) {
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

  const handleCollapse = () => {
    haptics.sheetSnap();
    setIsCollapsed(true);
  };

  const handleExpand = () => {
    haptics.sheetSnap();
    setIsCollapsed(false);
  };

  const styles = createStyles(theme, insets);

  return (
    <>
      {/* 1. Full Expanded Floating Banner */}
      <Animated.View
        style={[
          styles.floatingContainer,
          {
            transform: [
              { translateY: bannerTranslateY },
              { scale: bannerScale },
            ],
            opacity: bannerOpacity,
          },
        ]}
        pointerEvents={shouldShow && !isCollapsed ? "auto" : "none"}
      >
        {/* Top Attached Collapse Tab */}
        <Pressable
          onPress={handleCollapse}
          hitSlop={12}
          style={({ pressed }) => [
            styles.topCollapseTab,
            pressed && { opacity: 0.7 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="جمع کردن بنر"
        >
          <AppIcon
            name="ChevronDown"
            size={18}
            color={theme.colors.text.tertiary}
            strokeWidth={2.4}
          />
        </Pressable>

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

          {/* Left side: Green Action Button (RTL) */}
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
          </View>
        </Pressable>
      </Animated.View>

      {/* 2. Collapsed Green Floating Tab with Icon & Timer */}
      <Animated.View
        style={[
          styles.floatingTabContainer,
          {
            transform: [
              { translateY: tabTranslateY },
              { scale: tabScale },
            ],
            opacity: tabOpacity,
          },
        ]}
        pointerEvents={shouldShow && isCollapsed ? "auto" : "none"}
      >
        <Pressable
          onPress={handleExpand}
          style={({ pressed }) => [
            styles.greenTab,
            pressed && { opacity: 0.88, transform: [{ scale: 0.96 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel="باز کردن بنر رزرو نوبت"
        >
          <View style={styles.tabInner}>
            {/* Live Clock & Timer */}
            <View style={styles.tabTimerWrap}>
              <AppIcon name="Clock" size={14} color="#FFFFFF" strokeWidth={2.2} />
              <AppText variant="captionSm" weight="bold" style={styles.tabTimerText}>
                {timerFormatted}
              </AppText>
            </View>

            <View style={styles.tabDivider} />

            {/* Label & Chevron Up indicator */}
            <AppText variant="captionSm" weight="bold" style={styles.tabLabelText}>
              تکمیل رزرو
            </AppText>

            <AppIcon
              name="ChevronUp"
              size={18}
              color="#FFFFFF"
              strokeWidth={2.6}
            />
          </View>
        </Pressable>
      </Animated.View>
    </>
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
    topCollapseTab: {
      position: "absolute",
      top: -11,
      alignSelf: "center",
      zIndex: 10,
      backgroundColor: theme.isDark ? "#334155" : "#F1F5F9",
      paddingHorizontal: 16,
      paddingVertical: 2,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.isDark ? "#475569" : "#E2E8F0",
    },
    bannerCard: {
      backgroundColor: theme.isDark ? "#1E293B" : "#FFFFFF",
      borderRadius: 24,
      borderWidth: 0,
      paddingVertical: 10,
      paddingHorizontal: 14,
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
    collapseButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.isDark ? "#334155" : "#F1F5F9",
    },

    /* Collapsed Green Tab */
    floatingTabContainer: {
      position: "absolute",
      bottom: bottomOffset,
      alignSelf: "center",
      zIndex: 9999,
      elevation: 12,
      shadowColor: "#16A34A",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.38,
      shadowRadius: 12,
    },
    greenTab: {
      backgroundColor: "#16A34A",
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 22,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
    },
    tabInner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    tabTimerWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
    },
    tabTimerText: {
      color: "#FFFFFF",
      fontSize: 13,
    },
    tabDivider: {
      width: 1,
      height: 14,
      backgroundColor: "rgba(255, 255, 255, 0.4)",
    },
    tabLabelText: {
      color: "#FFFFFF",
      fontSize: 13,
    },
  });
}
