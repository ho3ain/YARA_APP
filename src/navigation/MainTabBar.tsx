import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Animated,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from "react-native";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useUnreadCount } from "@/src/features/notifications/hooks/useNotifications";
import { useTodayPendingCount } from "@/src/features/today/hooks/useReminders";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { motion as motionTokens } from "@/src/constants/motion";

import {
  MAIN_TAB_BAR_DIRECTION,
  MAIN_TABS,
  mainTabIcon,
  type MainTabConfig,
} from "./mainTabs";

/** Icon box, logical units. One size for every destination, in both states. */
export const TAB_ICON_SIZE = 22;

/**
 * MainTabBar — THE bottom navigation of the app.
 *
 * Floating dark capsule navbar with active pill expansion and smooth spring/layout
 * morphing transitions matching the modern design system.
 */
export function MainTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { data: unreadCount = 0 } = useUnreadCount();
  const todayPendingCount = useTodayPendingCount();

  const contentHeight = theme.layout.tabBar.height;
  const bottomInset = insets?.bottom ?? 0;

  // Keyboard: hide the bar while typing by translating it out of view.
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [translateY] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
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

  // Animate layout changes when tab changes from anywhere
  useEffect(() => {
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch {
      // fallback
    }
  }, [state.index]);

  const badgeFor = useCallback(
    (tab: MainTabConfig): number | undefined => {
      // On Today tab: show number of remaining tasks for that day
      if (tab.route === MAIN_TABS[0].route) {
        return todayPendingCount > 0 ? todayPendingCount : undefined;
      }
      return undefined;
    },
    [todayPendingCount],
  );

  const activeRoute = state.routes[state.index];
  const activeOptions = descriptors[activeRoute?.key]?.options;
  if (
    activeOptions?.tabBarStyle &&
    (activeOptions.tabBarStyle as { display?: string }).display === "none"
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
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                } catch {
                  // fallback
                }
                navigation.navigate(route.name, route.params);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: "tabLongPress", target: route.key });
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                onLongPress={onLongPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={
                  badge
                    ? `${label}، ${toPersianDigits(badge)} مورد خوانده‌نشده`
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
                  <AppIcon
                    name={mainTabIcon(tab.route)}
                    size={TAB_ICON_SIZE}
                    color={focused ? "#18191E" : "#9CA3AF"}
                  />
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
                    <AppText style={styles.hiddenLabel}>
                      {label}
                    </AppText>
                  )}
                </View>

                {badge ? (
                  <View style={[styles.badge, focused && styles.badgeFocused]}>
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={styles.badgeText}
                    >
                      {badge > 99
                        ? `${toPersianDigits(99)}+`
                        : toPersianDigits(badge)}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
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
      backgroundColor: "#18191E",
      borderRadius: 36,
      paddingHorizontal: 8,
      paddingVertical: 6,
      width: "100%",
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 10,
      elevation: 8,
    },
    item: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 24,
    },
    itemActive: {
      backgroundColor: "#FFFFFF",
      paddingHorizontal: 16,
      paddingVertical: 8,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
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
    activeLabel: {
      color: "#18191E",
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
      top: -4,
      right: -4,
      minWidth: theme.spacing.lg,
      height: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxs,
      backgroundColor: theme.colors.status.error,
    },
    badgeFocused: {
      top: -2,
      right: 2,
    },
    badgeText: {
      color: theme.colors.text.inverse,
      fontSize: theme.typography.caption.sm.fontSize,
      lineHeight: theme.typography.caption.sm.lineHeight,
    },
  });
