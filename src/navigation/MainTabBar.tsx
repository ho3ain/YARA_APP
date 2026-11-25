import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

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
/** Icon → label gap (design spec: 3). Off the spacing scale on purpose. */
const TAB_ICON_LABEL_GAP = 3;

/**
 * MainTabBar — THE bottom navigation of the app.
 *
 * One component, one set of numbers, rendered by the tab navigator for every
 * top-level screen. It replaces the library's default bar because that bar
 * hard-coded per-platform heights (`88` on iOS, `64` on Android, with the
 * safe-area inset baked INTO the 64 on one platform and not the other) — which
 * is why the bar used to be a different height on different screens.
 *
 * Layout contract (now the single source of truth):
 *   content height = `theme.layout.tabBar.height` (64)  — never device-aware
 *   + `insets.bottom`                                   — safe area, added once
 *   = the space the navigator reserves below the screen
 *
 * Nothing here reads the screen above it, so a long list, an open accordion,
 * an empty state or a loading spinner cannot change the bar's dimensions.
 */
export function MainTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { data: unreadCount = 0 } = useUnreadCount();
  const todayPendingCount = useTodayPendingCount();

  const contentHeight = theme.layout.tabBar.height;
  const bottomInset = insets?.bottom ?? 0;

  // Keyboard: the app has always hidden the bar while typing (tabBarHideOnKeyboard
  // on the old bar). Hiding it by MOVING it keeps the reserved space stable — the
  // content above never reflows, which is what a resize would do.
  const [keyboardUp, setKeyboardUp] = useState(false);
  // Lazy state, not a ref: the value is READ during render (it is the style),
  // and creating it once per mount is all the identity it needs.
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
      toValue: keyboardUp ? contentHeight + bottomInset : 0,
      duration: motionTokens.duration.fast,
      useNativeDriver: true,
    }).start();
  }, [keyboardUp, contentHeight, bottomInset, translateY]);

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
        {state.routes.map((route, index) => {
          const tab = MAIN_TABS.find((entry) => entry.route === route.name);
          if (!tab) return null;

          const focused = state.index === index;
          // The screen can still hide/rename itself through options; the
          // dimensions never come from there.
          const options = descriptors[route.key]?.options;
          const label =
            typeof options?.tabBarLabel === "string" ? options.tabBarLabel : tab.label;
          const badge = badgeFor(tab);

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            // Reselecting the active destination is the navigator's own
            // behaviour (scroll-to-top / pop-to-root) — it must not re-navigate.
            if (!focused && !event.defaultPrevented) {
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
                pressed && { opacity: theme.motion.pressed.opacity },
              ]}
            >
              <View style={styles.body}>
                <View style={styles.stack}>
                  <View style={styles.iconSlot}>
                    <AppIcon
                      name={mainTabIcon(tab.route)}
                      size={TAB_ICON_SIZE}
                      color={
                        focused
                          ? theme.colors.action.primary
                          : theme.colors.text.tertiary
                      }
                    />
                  </View>
                  <AppText
                    variant="captionSm"
                    weight="medium"
                    align="center"
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                    style={{
                      ...styles.label,
                      color: focused
                        ? theme.colors.action.primary
                        : theme.colors.text.tertiary,
                    }}
                  >
                    {label}
                  </AppText>
                </View>
                {/* The badge belongs to the destination, not to its icon. */}
                {badge ? (
                  <View style={styles.badge}>
                    <AppText variant="captionSm" weight="bold" style={styles.badgeText}>
                      {badge > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(badge)}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    bar: {
      flexDirection: MAIN_TAB_BAR_DIRECTION,
      alignItems: "stretch",
      paddingHorizontal: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderTopWidth: theme.borders.thin,
      borderTopColor: theme.colors.border.secondary,
    },
    item: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    body: {
      alignItems: "center",
      justifyContent: "center",
    },
    stack: {
      flexDirection: "column",
      alignItems: "center",
      // Icon above label — a compact stack, not a centred row.
      gap: TAB_ICON_LABEL_GAP,
    },
    iconSlot: {
      height: TAB_ICON_SIZE,
      alignItems: "center",
      justifyContent: "center",
    },
    label: {
      fontSize: theme.typography.caption.sm.fontSize,
      lineHeight: theme.typography.caption.sm.lineHeight,
    },
    badge: {
      position: "absolute",
      top: -theme.spacing.sm,
      right: -theme.spacing.xl,
      minWidth: theme.spacing.lg,
      height: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxs,
      backgroundColor: theme.colors.status.error,
    },
    badgeText: {
      color: theme.colors.text.inverse,
      fontSize: theme.typography.caption.sm.fontSize,
      lineHeight: theme.typography.caption.sm.lineHeight,
    },
  });
