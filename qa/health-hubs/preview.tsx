/** Isolated QA entry only. No imports from production entry and no real account or authentication. */
import React from "react";
import { registerRootComponent } from "expo";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { useAppTheme } from "../../src/theme/useAppTheme";
import { useSettingsStore } from "../../src/app/state/settingsStore";
import { useAuthStore } from "../../src/app/state/authStore";
import { useLocalMedicationReminderStore } from "../../src/features/reminder/local/localMedicationReminderStore";
import { getFontAssets } from "../../src/constants/fonts";
import { AppText } from "../../src/components/ui/AppText";
import { HealthHubsStackNavigator } from "../../src/navigation/navigators/HealthHubsStackNavigator";
import { ProfessionalsStackNavigator } from "../../src/navigation/navigators/ProfessionalsStackNavigator";
import { Routes } from "../../src/navigation/routes";
import { navigationRef } from "../../src/navigation/navigationRef";
import type { RootStackParamList } from "../../src/navigation/types";
import { apiClient } from "../../src/lib/api/client";
const query = new URLSearchParams(window.location.search);
apiClient.defaults.baseURL = window.location.origin;
useAuthStore.setState({
  status: "authenticated",
  user: {
    user_id: "visual-qa-only",
    email: "qa@example.invalid",
    role: "patient",
  },
});
useSettingsStore.setState((state) => ({
  local: {
    ...state.local,
    themeMode: query.get("theme") === "dark" ? "dark" : "light",
    reduceMotion: query.get("motion") !== "on",
  },
}));
useLocalMedicationReminderStore.setState({
  hydrated: true,
  records: [],
  hydrateError: null,
});
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
const Root = createNativeStackNavigator<RootStackParamList>();
const views = {
  doctor: Routes.HealthHubs.Doctor,
  pharmacy: Routes.HealthHubs.Pharmacy,
  store: Routes.HealthHubs.Store,
  pharmacies: Routes.HealthHubs.Pharmacies,
  specialties: Routes.HealthHubs.Specialties,
  deals: Routes.HealthHubs.Deals,
  medication: Routes.HealthHubs.MedicationInfo,
} as const;
const target =
  views[query.get("view") as keyof typeof views] ?? Routes.HealthHubs.Doctor;
function ExistingDestinationNotice() {
  return (
    <AppText align="center">
      محیط QA: مقصد موجود اپ باز شد؛ جریان بالینی یا خرید شبیه‌سازی نمی‌شود.
    </AppText>
  );
}
function Preview() {
  const [fonts] = useFonts(getFontAssets());
  const theme = useAppTheme();
  if (!fonts) return null;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background.primary }}>
      <AppText variant="captionSm" color="secondary" align="center">
        محیط QA — حساب و همهٔ داده‌ها آزمایشی‌اند
      </AppText>
      <NavigationContainer
        ref={navigationRef}
        initialState={{
          routes: [
            {
              name: Routes.Root.HealthHubs,
              state: {
                routes: [
                  {
                    name: target,
                    params:
                      target === Routes.HealthHubs.MedicationInfo
                        ? {
                            medicationId:
                              "e05871f8-37db-4b50-a7e4-559ca799fd42",
                          }
                        : undefined,
                  },
                ],
              },
            },
          ],
        }}
      >
        <Root.Navigator screenOptions={{ headerShown: false }}>
          <Root.Screen
            name={Routes.Root.HealthHubs}
            component={HealthHubsStackNavigator}
          />
          <Root.Screen
            name={Routes.Root.Professionals}
            component={ProfessionalsStackNavigator}
          />
          <Root.Screen
            name={Routes.Root.Consultation}
            component={ExistingDestinationNotice}
          />
          <Root.Screen
            name={Routes.Root.Main}
            component={ExistingDestinationNotice}
          />
        </Root.Navigator>
      </NavigationContainer>
    </View>
  );
}
function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={client}>
          <ThemeProvider>
            <Preview />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
registerRootComponent(App);
