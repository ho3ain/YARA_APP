import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { AuthStackParamList } from "../types";
import { ForgotPasswordScreen, LoginScreen, RegisterScreen } from "@/src/features/auth/screens";

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      initialRouteName={Routes.Auth.Login}
      screenOptions={nativeStackScreenOptions}
    >
      <Stack.Screen name={Routes.Auth.Login} component={LoginScreen} />

      <Stack.Screen name={Routes.Auth.Register} component={RegisterScreen} />

      <Stack.Screen
        name={Routes.Auth.ForgotPassword}
        component={ForgotPasswordScreen}
      />
    </Stack.Navigator>
  );
}
