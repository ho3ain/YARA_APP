import React from "react";
import { AppNavigator } from "./AppNavigator";
import { AppProviders } from "./AppProviders";

export function AppBootstrap() {
  return (
    <AppProviders>
      <AppNavigator />
    </AppProviders>
  );
}
