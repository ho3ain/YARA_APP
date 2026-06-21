import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { Routes } from "../routes";
import type { AuthStackParamList } from "../types";

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Auth.Login} component={() => null} />

      <Stack.Screen name={Routes.Auth.Register} component={() => null} />

      <Stack.Screen name={Routes.Auth.ForgotPassword} component={() => null} />
    </Stack.Navigator>
  );
}
