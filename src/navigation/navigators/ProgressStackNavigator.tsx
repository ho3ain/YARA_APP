// src/navigation/navigators/ProgressStackNavigator.tsx
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Routes } from "../routes";
import type { ProgressStackParamList } from "../types";

const Stack = createNativeStackNavigator<ProgressStackParamList>();

function ProgressHome() {
  const theme = useAppTheme();
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.colors.background.primary },
      ]}
    >
      <AppText variant="headingLg">پیشرفت</AppText>
      <AppText variant="bodyMd" color="secondary" style={styles.subtitle}>
        گزارش‌های سلامتی و نمودارهای بهبودی شما.
      </AppText>
    </View>
  );
}

export function ProgressStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Progress.Home} component={ProgressHome} />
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
