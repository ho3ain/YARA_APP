/** ISOLATED visual fixture. Not imported by index.js or reachable in the app. */
import React, { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { registerRootComponent } from "expo";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { getFontAssets } from "../../src/constants/fonts";
import { useSettingsStore } from "../../src/app/state/settingsStore";
import { ServiceHubView } from "../../src/features/service-hub/screens/ServiceHubView";
import type { ServiceHubData } from "../../src/features/service-hub/hooks/useServiceHubData";
import { MainTabBar } from "../../src/navigation/MainTabBar";
import { MAIN_TABS } from "../../src/navigation/mainTabs";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

const params = new URLSearchParams(window.location.search);
const mode = params.get("theme") === "dark" ? "dark" : "light";
useSettingsStore.setState((state) => ({
  local: { ...state.local, themeMode: mode },
}));
const client = new QueryClient({
  defaultOptions: { queries: { enabled: false, retry: false } },
});
const noop = () => undefined;
const caseStatus = params.get("status") ?? "in_consultation";
const data: ServiceHubData = {
  isPatient: true,
  isLoading: false,
  isError: false,
  isRefreshing: false,
  isCasesLoading: caseStatus === "loading",
  isCasesError: caseStatus === "error",
  refetchAll: noop,
  entitlements: null,
  subscription: {
    pro_quota: 8,
    subscription: {
      subscription_id: "visual-fixture",
      plan_key: "fixture",
      plan_name_fa: null,
      price_minor: null,
      duration_days: null,
      started_at: null,
      ends_at: "2026-12-01T00:00:00Z",
      quota_total: 8,
      quota_used: 3,
      quota_remaining: 5,
      status: "active",
      renewal_at: null,
    },
  },
  cases: [{ case_id: "visual-case", status: caseStatus }],
  pendingCases: 1,
  completedCases: 0,
  cancelledCases: 0,
  firstOpenCaseId: null,
  unreadCount: 2,
  ticketCount: 0,
  savedCount: 0,
  refill: { total: 0, eligible: 0, firstLocalId: null },
};
const routes = MAIN_TABS.map((tab) => ({ key: tab.route, name: tab.route }));
const tabProps = {
  state: { index: 1, routes },
  descriptors: Object.fromEntries(
    routes.map((route) => [route.key, { options: {} }]),
  ),
  navigation: { emit: () => ({ defaultPrevented: false }), navigate: noop },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
} as unknown as BottomTabBarProps;

function Preview() {
  const [loaded] = useFonts(getFontAssets());
  const scrollRef = useRef<ScrollView | null>(null);
  const [visible, setVisible] = useState(true);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <View style={{ flex: 1 }}>
            <ServiceHubView
              data={data}
              isConnected={params.get("offline") !== "true"}
              navigation={{
                scrollRef,
                onSectionLayout: () => noop,
                scrollTo: noop,
                open: noop,
              }}
              recommendations={{
                visible,
                dismiss: () => setVisible(false),
                postpone: () => setVisible(false),
              }}
            />
            <MainTabBar {...tabProps} />
          </View>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
registerRootComponent(Preview);
