import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import React, { useMemo } from "react";
import type { ComponentType } from "react";

import { useAppTheme } from "@/src/theme/useAppTheme";

import { Routes } from "../routes";
import type { MainTabParamList } from "../types";
import { MAIN_TABS, type MainTabRoute } from "../mainTabs";

import { AccountStackNavigator } from "./AccountStackNavigator";
import { SupportStackNavigator } from "./SupportStackNavigator";
import { TodayStackNavigator } from "./TodayStackNavigator";
import { TreatmentStackNavigator } from "./TreatmentStackNavigator";
import { MainTabBar } from "../MainTabBar";

const Tab = createBottomTabNavigator<MainTabParamList>();

/**
 * Every tab's screen, keyed by the route name `MAIN_TABS` declares.
 *
 * The order of the bar itself comes from `MAIN_TABS` (see
 * `src/navigation/mainTabs.ts`) so the visual RTL order, the a11y order and the
 * route names live in exactly one place.
 */
const TAB_COMPONENTS: Record<MainTabRoute, ComponentType> = {
  [Routes.Tabs.Today]: TodayStackNavigator,
  [Routes.Tabs.Support]: SupportStackNavigator,
  [Routes.Tabs.Treatment]: TreatmentStackNavigator,
  [Routes.Tabs.Profile]: AccountStackNavigator,
};

const TREATMENT_WIZARD_ROUTES = new Set<string>([
  Routes.Treatment.SelectMedication,
  Routes.Treatment.MedicationRecipient,
  Routes.Treatment.SelectMedicationUnit,
  Routes.Treatment.MedicationCondition,
  Routes.Treatment.MedicationConditionSearch,
  Routes.Treatment.AddCareRecipient,
  Routes.Treatment.ItemDetail,
  Routes.Treatment.MedicationInformation,
  Routes.Treatment.MedicationIntakeAdvice,
  Routes.Treatment.MedicationInventoryManagement,
  Routes.Treatment.MedicationReminderSettings,
  "Treatment.SelectMeasurement",
  "Treatment.MeasurementConfiguration",
  "Treatment.MeasurementRecipient",
  "Treatment.SelectActivity",
  "Treatment.ActivityRecipient",
  "Treatment.SelectSymptom",
  "Treatment.SymptomRecipient",
  Routes.Treatment.SymptomEntry,
  Routes.Reminder.Pattern,
  Routes.Reminder.Details,
  Routes.Reminder.Review,
  Routes.Reminder.Frequency,
  Routes.Reminder.Advanced,
  Routes.Reminder.MedicationDetails,
  Routes.Reminder.Inventory,
  Routes.Reminder.MedicationReview,
]);

/**
 * The tab shell.
 *
 * `tabBar` is the app's own `MainTabBar` — one implementation that owns the
 * height, safe-area handling, icon size, label typography, spacing, colours and
 * active state.
 */
export function BottomTabsNavigator() {
  const theme = useAppTheme();

  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      animation: "fade" as const,
      tabBarActiveTintColor: theme.colors.action.primary,
      tabBarInactiveTintColor: theme.colors.text.tertiary,
    }),
    [theme.colors.action.primary, theme.colors.text.tertiary],
  );

  return (
    <Tab.Navigator
      initialRouteName={Routes.Tabs.Today}
      screenOptions={screenOptions}
      tabBar={(props) => <MainTabBar {...props} />}
    >
      {MAIN_TABS.map((tab) => (
        <Tab.Screen
          key={tab.route}
          name={tab.route}
          component={TAB_COMPONENTS[tab.route]}
          options={({ route }) => {
            const focusedRoute = getFocusedRouteNameFromRoute(route);
            const isTreatmentStack = tab.route === Routes.Tabs.Treatment;
            const hideTabBar =
              isTreatmentStack &&
              focusedRoute !== undefined &&
              TREATMENT_WIZARD_ROUTES.has(focusedRoute);
            return {
              tabBarLabel: tab.label,
              ...(hideTabBar ? { tabBarStyle: { display: "none" } } : {}),
            };
          }}
        />
      ))}
    </Tab.Navigator>
  );
}
