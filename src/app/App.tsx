import React from "react";
import { AppBootstrap } from "./AppBootstrap";
import { AppProviders } from "./AppProviders";

export function App() {
  return (
    <AppProviders>
      <AppBootstrap />
    </AppProviders>
  );
}
