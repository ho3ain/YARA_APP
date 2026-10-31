// src/navigation/navigators/ContentStackNavigator.tsx
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { ContentStackParamList } from "../types";

import { ArticleScreen } from "@/src/features/content/screens/ArticleScreen";
import { ForYouScreen } from "@/src/features/content/screens/ForYouScreen";
import { JourneyScreen } from "@/src/features/content/screens/JourneyScreen";
import { JourneysScreen } from "@/src/features/content/screens/JourneysScreen";
import { SavedScreen } from "@/src/features/content/screens/SavedScreen";

/**
 * The personalised-content stack, mounted as `Root.Content`.
 *
 * It is a full-screen flow rather than a fifth bottom tab for two reasons. The tab bar is
 * a fixed product decision (امروز | پشتیبانی | درمان | پروفایل), and content is something a
 * reader reaches *from* their day — a module on Today, a slot inside an article, a journey
 * step — not a destination that competes with the four tabs. `Root.Progress` follows the same
 * pattern for the same reason, which is why the back stack behaves: opening an article from
 * Today and pressing back lands on Today, and Article → back from For You lands on For You,
 * because each screen pushes onto this one stack.
 *
 * Screens are declared in the order a reader walks them, and every one of them is reachable
 * from a real affordance in the app (see `features/content/model/contentNavigation.ts`).
 */
const Stack = createNativeStackNavigator<ContentStackParamList>();

export function ContentStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator screenOptions={nativeStackScreenOptions}>
      <Stack.Screen name={Routes.Content.ForYou} component={ForYouScreen} />
      <Stack.Screen name={Routes.Content.Article} component={ArticleScreen} />
      <Stack.Screen name={Routes.Content.Saved} component={SavedScreen} />
      <Stack.Screen name={Routes.Content.Journeys} component={JourneysScreen} />
      <Stack.Screen name={Routes.Content.Journey} component={JourneyScreen} />
    </Stack.Navigator>
  );
}
