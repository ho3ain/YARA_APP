import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Animated,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useUnreadCount } from "@/src/features/notifications/hooks/useNotifications";
import { useTodayPendingCount } from "@/src/features/today/hooks/useReminders";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { usePatientMedications } from "@/src/features/treatment/hooks/useMedications";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { motion as motionTokens } from "@/src/constants/motion";
import { Routes } from "./routes";
import { TAB_ROOT_AND_SETTINGS_ROUTES } from "./settingsTabVisibility";

import {
  MAIN_TAB_BAR_DIRECTION,
  MAIN_TABS,
  mainTabIcon,
  type MainTabConfig,
} from "./mainTabs";

/** Icon box, logical units. One size for every destination, in both states. */
export const TAB_ICON_SIZE = 22;

type TabBadge = { count?: number; symbol?: string; unreadA11y?: string };

/**
 * MainTabBar — THE bottom navigation of the app.
 *
 * Floating dark teal capsule navbar with active white pill expansion and smooth
 * spring/layout morphing transitions matching YARA brand design system.
 */
export function MainTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { data: unreadCount = 0 } = useUnreadCount();
  const todayPendingCount = useTodayPendingCount();

  // Treatment plan items count (server + local-first)
  const activePerson = useAccountStore((s) => s.activePerson);
  const ownerUserId = useAuthStore((s) => s.user?.user_id);
  const { data: medicationsData } = usePatientMedications(activePerson?.id);
  const localRecords = useLocalMedicationReminderStore((s) => s.records);

  const treatmentItemCount = useMemo(() => {
    const serverCount = medicationsData?.length ?? 0;
    const localCount = selectLocalMedicationReminders(
      localRecords,
      ownerUserId,
      activePerson?.id,
    ).filter((record) => record.activeState === "active").length;
    return serverCount + localCount;
  }, [medicationsData, localRecords, ownerUserId, activePerson?.id]);

  const contentHeight = theme.layout.tabBar.height;
  const bottomInset = insets?.bottom ?? 0;

  // Keyboard: hide the bar while typing by translating it out of view.
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [translateY] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardUp(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardUp(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: keyboardUp ? contentHeight + bottomInset + 20 : 0,
      duration: motionTokens.duration.fast,
      useNativeDriver: true,
    }).start();
  }, [keyboardUp, contentHeight, bottomInset, translateY]);

  // Animate layout changes when tab changes
  useEffect(() => {
    try {
      LayoutAnimation.configureNext({
        duration: 250,
        update: { type: LayoutAnimation.Types.easeInEaseOut },
        create: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
        delete: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
      });
    } catch {
      // fallback
    }
  }, [state.index]);

  const badgeFor = useCallback(
    (tab: MainTabConfig): TabBadge | undefined => {
      // 1. On Today tab: show unread count if any, or number of remaining tasks if > 0 (hidden if 0)
      if (tab.route === Routes.Tabs.Today) {
        if (unreadCount > 0) {
          return {
            count: unreadCount,
            unreadA11y: `امروز، ${toPersianDigits(unreadCount)} مورد خوانده‌نشده`,
          };
        }
        return todayPendingCount > 0
          ? { count: todayPendingCount }
          : undefined;
      }
      // 2. On Treatment tab: if user has 0 registered items, show "!" badge
      if (tab.route === Routes.Tabs.Treatment) {
        return treatmentItemCount === 0 ? { symbol: "!" } : undefined;
      }
      return undefined;
    },
    [unreadCount, todayPendingCount, treatmentItemCount],
  );

  const activeRoute = state.routes[state.index];
  const activeOptions = descriptors[activeRoute?.key]?.options;
  if (
    activeOptions?.tabBarStyle &&
    (activeOptions.tabBarStyle as { display?: string }).display === "none"
  ) {
    return null;
  }

  const nestedState = activeRoute?.state as
    | { index?: number; routes?: Array<{ name: string }> }
    | undefined;
  const currentChildRoute =
    nestedState?.routes && typeof nestedState.index === "number"
      ? nestedState.routes[nestedState.index]?.name
      : undefined;

  if (
    currentChildRoute &&
    !TAB_ROOT_AND_SETTINGS_ROUTES.has(currentChildRoute)
  ) {
    return null;
  }

  return (
    <Animated.View style={{ transform: [{ translateY }] }}>
      <View
        style={[
          styles.bar,
          { height: contentHeight + bottomInset, paddingBottom: bottomInset },
        ]}
        accessibilityRole="tablist"
        testID="main-tab-bar"
      >
        <View style={styles.capsule}>
          {state.routes.map((route, index) => {
            const tab = MAIN_TABS.find((entry) => entry.route === route.name);
            if (!tab) return null;

            const focused = state.index === index;
            const options = descriptors[route.key]?.options;
            const label =
              typeof options?.tabBarLabel === "string"
                ? options.tabBarLabel
                : tab.label;
            const badge = badgeFor(tab);

            const onPress = () => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                try {
                  LayoutAnimation.configureNext({
                    duration: 250,
                    update: { type: LayoutAnimation.Types.easeInEaseOut },
                    create: {
                      type: LayoutAnimation.Types.easeInEaseOut,
                      property: LayoutAnimation.Properties.opacity,
                    },
                    delete: {
                      type: LayoutAnimation.Types.easeInEaseOut,
                      property: LayoutAnimation.Properties.opacity,
                    },
                  });
                } catch {
                  // fallback
                }
                navigation.navigate(route.name, route.params);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: "tabLongPress", target: route.key });
            };

            const badgeText = badge?.symbol
              ? badge.symbol
              : badge?.count !== undefined
                ? badge.count > 99
                  ? `${toPersianDigits(99)}+`
                  : toPersianDigits(badge.count)
                : null;

            const activeIconColor = "#174A46";
            const inactiveIconColor = theme.isDark ? "#8FAFA7" : "#768C87";

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                onLongPress={onLongPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={
                  badge?.unreadA11y
                    ? badge.unreadA11y
                    : badge?.count !== undefined
                      ? `${label}، ${toPersianDigits(badge.count)}`
                      : label
                }
                testID={`tab-${route.name}`}
                style={({ pressed }) => [
                  styles.item,
                  focused ? styles.itemActive : styles.itemInactive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.itemInner}>
                  <View style={styles.iconWrapper}>
                    <AppIcon
                      name={mainTabIcon(tab.route)}
                      size={TAB_ICON_SIZE}
                      color={focused ? activeIconColor : inactiveIconColor}
                    />
                    {badgeText ? (
                      <View style={styles.badge}>
                        <AppText
                          variant="captionSm"
                          weight="bold"
                          style={styles.badgeText}
                        >
                          {badgeText}
                        </AppText>
                      </View>
                    ) : null}
                  </View>

                  {focused ? (
                    <AppText
                      variant="labelMd"
                      weight="bold"
                      numberOfLines={1}
                      style={styles.activeLabel}
                    >
                      {label}
                    </AppText>
                  ) : (
                    <AppText style={styles.hiddenLabel}>{label}</AppText>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) => {
  const isDark = theme.isDark;

  return StyleSheet.create({
    bar: {
      paddingHorizontal: theme.spacing.md,
      backgroundColor: "transparent",
      justifyContent: "center",
      alignItems: "center",
    },
    capsule: {
      flexDirection: MAIN_TAB_BAR_DIRECTION,
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: isDark ? "#132D2A" : "#FFFFFF",
      borderRadius: 36,
      borderWidth: 1,
      borderColor: isDark
        ? "rgba(255, 255, 255, 0.08)"
        : "rgba(23, 74, 70, 0.08)",
      paddingHorizontal: 8,
      paddingVertical: 6,
      width: "100%",
      marginBottom: 6,
      shadowColor: "#0A2624",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.3 : 0.1,
      shadowRadius: 12,
      elevation: 6,
    },
    item: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 24,
    },
    itemActive: {
      backgroundColor: isDark ? "#FFFFFF" : "#E8F4F0",
      paddingHorizontal: 16,
      paddingVertical: 8,
      shadowColor: "#0A2624",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.15 : 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    itemInactive: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "transparent",
    },
    itemInner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    iconWrapper: {
      position: "relative",
      alignItems: "center",
      justifyContent: "center",
      width: TAB_ICON_SIZE,
      height: TAB_ICON_SIZE,
    },
    activeLabel: {
      color: "#174A46",
      fontSize: 13,
      fontWeight: "700",
      textAlign: "right",
    },
    hiddenLabel: {
      position: "absolute",
      width: 0,
      height: 0,
      opacity: 0,
      overflow: "hidden",
    },
    badge: {
      position: "absolute",
      top: -6,
      right: -8,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 3,
      backgroundColor: theme.colors.status.error,
      borderWidth: 1.5,
      borderColor: isDark ? "#132D2A" : "#FFFFFF",
      zIndex: 10,
    },
    badgeText: {
      color: "#FFFFFF",
      fontSize: 10,
      lineHeight: 12,
      fontWeight: "700",
      textAlign: "center",
    },
  });
};
