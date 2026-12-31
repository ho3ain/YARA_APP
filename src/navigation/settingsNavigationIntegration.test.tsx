import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { BottomTabsNavigator } from "./navigators/BottomTabsNavigator";
import { SETTINGS_DETAIL_ROUTES } from "./settingsTabVisibility";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("uuid", () => ({ v4: () => "integration-test-id" }));
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme }));
jest.mock("@/src/features/notifications/hooks/useNotifications", () => ({ useUnreadCount: () => ({ data: 0 }) }));
jest.mock("@/src/features/today/hooks/useReminders", () => ({ useTodayPendingCount: () => 0 }));
jest.mock("@/src/features/treatment/hooks/useMedications", () => ({ usePatientMedications: () => ({ data: [] }) }));

jest.mock("./navigators/TodayStackNavigator", () => ({
  TodayStackNavigator: () => jest.requireActual("react").createElement(jest.requireActual("react-native").View, { testID: "today-home" }),
}));
jest.mock("./navigators/SupportStackNavigator", () => ({
  SupportStackNavigator: () => jest.requireActual("react").createElement(jest.requireActual("react-native").View, { testID: "support-home" }),
}));

// Lightweight screens, but the real profile stack, treatment stack, bottom
// navigator and React Navigation state: a registration or visibility bug is not
// hidden by a mocked navigation.navigate implementation.
jest.mock("@/src/features/settings", () => {
  const ReactLocal = jest.requireActual("react");
  const { Pressable, Text, View } = jest.requireActual("react-native");
  const { useNavigation } = jest.requireActual("@react-navigation/native");
  const { SETTINGS_DETAIL_ROUTES: routes } = jest.requireActual("./settingsTabVisibility");

  function SettingsHubScreen() {
    const navigation = useNavigation();
    return ReactLocal.createElement(View, { testID: "settings-hub" },
      ReactLocal.createElement(Pressable, { accessibilityLabel: "back-hub", onPress: () => navigation.goBack() }, ReactLocal.createElement(Text, null, "back")),
      ...routes.map((name: string) => ReactLocal.createElement(Pressable, {
        key: name,
        accessibilityLabel: `open-${name}`,
        onPress: () => navigation.navigate(name),
      }, ReactLocal.createElement(Text, null, name))),
    );
  }
  function DetailScreen({ route }: { route: { name: string } }) {
    const navigation = useNavigation();
    return ReactLocal.createElement(View, null,
      ReactLocal.createElement(Text, { testID: "settings-detail" }, route.name),
      ReactLocal.createElement(Pressable, { accessibilityLabel: "back-detail", onPress: () => navigation.goBack() }, ReactLocal.createElement(Text, null, "back")),
    );
  }
  return {
    SettingsHubScreen,
    AppearanceScreen: DetailScreen,
    PreferencesScreen: DetailScreen,
    NotificationSettingsScreen: DetailScreen,
    SecuritySettingsScreen: DetailScreen,
    ConsentSettingsScreen: DetailScreen,
    DataExportScreen: DetailScreen,
    HealthConnectScreen: DetailScreen,
  };
});

jest.mock("@/src/features/account/screens", () => {
  const ReactLocal = jest.requireActual("react");
  const { Pressable, Text, View } = jest.requireActual("react-native");
  const { useNavigation } = jest.requireActual("@react-navigation/native");
  const { Routes } = jest.requireActual("./routes");
  const Empty = () => ReactLocal.createElement(View);
  function ProfileHomeScreen() {
    const navigation = useNavigation();
    return ReactLocal.createElement(Pressable, {
      accessibilityLabel: "open-profile-settings",
      onPress: () => navigation.navigate(Routes.Account.Settings),
    }, ReactLocal.createElement(Text, null, "profile home"));
  }
  return {
    ProfileHomeScreen,
    AccountDetailsScreen: Empty,
    CreateCaregiverProfileScreen: Empty,
    CreatePatientProfileScreen: Empty,
    EditCaregiverProfileScreen: Empty,
    EditPatientProfileScreen: Empty,
    FollowedItemsScreen: Empty,
    AppointmentManagementHubScreen: Empty,
    MedicalRecordsAndDocumentsScreen: Empty,
    OnboardingScreen: Empty,
  };
});
jest.mock("@/src/features/onboarding/screens/ConnectOptionalScreen", () => ({ ConnectOptionalScreen: () => null }));
jest.mock("@/src/features/pro/screens/ProLandingScreen", () => ({ ProLandingScreen: () => null }));
jest.mock("@/src/features/treatment/screens/TreatmentScreen", () => {
  const ReactLocal = jest.requireActual("react");
  const { Pressable, Text } = jest.requireActual("react-native");
  const { useNavigation } = jest.requireActual("@react-navigation/native");
  const { Routes } = jest.requireActual("./routes");
  function TreatmentHomeScreen() {
    const navigation = useNavigation();
    return ReactLocal.createElement(Pressable, {
      accessibilityLabel: "open-treatment-settings",
      onPress: () => navigation.navigate(Routes.Treatment.Settings),
    }, ReactLocal.createElement(Text, null, "treatment home"));
  }
  return { TreatmentHomeScreen };
});

describe("settings in the actual tab and stack navigators", () => {
  it.each([
    { tab: "پروفایل", open: "open-profile-settings" },
    { tab: "درمان", open: "open-treatment-settings" },
  ])("opens every detail with the bar visible throughout ($tab)", async ({ tab, open }) => {
    render(<NavigationContainer><BottomTabsNavigator /></NavigationContainer>);
    expect(screen.getByTestId("main-tab-bar")).toBeTruthy();
    fireEvent.press(screen.getByLabelText(tab));
    fireEvent.press(await screen.findByLabelText(open));
    await waitFor(() => expect(screen.getByTestId("settings-hub")).toBeTruthy());
    // Product decision: the bottom navigation is always visible, including
    // settings hubs and their detail screens.
    expect(screen.getByTestId("main-tab-bar")).toBeTruthy();

    for (const name of SETTINGS_DETAIL_ROUTES) {
      fireEvent.press(screen.getByLabelText(`open-${name}`));
      await waitFor(() => expect(screen.getByTestId("settings-detail").props.children).toBe(name));
      expect(screen.getByTestId("main-tab-bar")).toBeTruthy();
      fireEvent.press(screen.getByLabelText("back-detail"));
      await waitFor(() => expect(screen.getByTestId("settings-hub")).toBeTruthy());
      expect(screen.getByTestId("main-tab-bar")).toBeTruthy();
    }

    fireEvent.press(screen.getByLabelText("back-hub"));
    await waitFor(() => expect(screen.getByLabelText(open)).toBeTruthy());
    expect(screen.getByTestId("main-tab-bar")).toBeTruthy();
  });
});
