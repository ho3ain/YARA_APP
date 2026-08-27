import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "../routes";
import type { SupportStackParamList } from "../types";

const Stack = createNativeStackNavigator<SupportStackParamList>();

import { SupportScreen } from "@/src/features/support/screens/SupportScreen";

const Stack = createNativeStackNavigator<SupportStackParamList>();

export function SupportStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Support.Home} component={SupportScreen} />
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
  subtitle: {
    marginTop: 8,
  },
});
