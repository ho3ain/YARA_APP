import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "../routes";
import type { SupportStackParamList } from "../types";

const Stack = createNativeStackNavigator<SupportStackParamList>();

function SupportHome() {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background.primary,
        },
      ]}
    >
      <AppText variant="headingLg" color="primary">
        پشتیبانی
      </AppText>
      <AppText variant="bodyMd" color="secondary" style={styles.subtitle}>
        صفحه پشتیبانی
      </AppText>
    </View>
  );
}

export function SupportStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Support.Home} component={SupportHome} />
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
