// src/navigation/navigators/TodayStackNavigator.tsx
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Routes } from "../routes";
import type { TodayStackParamList } from "../types";

const Stack = createNativeStackNavigator<TodayStackParamList>();

function TodayHome() {
  const theme = useAppTheme();
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.colors.background.primary },
      ]}
    >
      <AppText variant="headingLg">امروز</AppText>
      <AppText variant="bodyMd" color="secondary" style={styles.subtitle}>
        برنامه‌های مراقبتی امروز شما در اینجا نمایش داده می‌شود.
      </AppText>
    </View>
  );
}

export function TodayStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Today.Home} component={TodayHome} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  subtitle: { marginTop: 8, textAlign: "center" },
});
