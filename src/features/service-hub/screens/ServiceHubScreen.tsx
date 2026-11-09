/** Mounted Services tab: real account data, preferences and navigation boundary. */
import React from "react";
import { useNetInfo } from "@react-native-community/netinfo";

import { useRecommendationPrefs } from "../hooks/useRecommendationPrefs";
import { useServiceHubData } from "../hooks/useServiceHubData";
import { useServiceHubNavigation } from "../hooks/useServiceHubNavigation";
import { ServiceHubView } from "./ServiceHubView";

export function ServiceHubScreen() {
  const data = useServiceHubData();
  const navigation = useServiceHubNavigation(data);
  const recommendations = useRecommendationPrefs();
  const { isConnected } = useNetInfo();
  return (
    <ServiceHubView
      data={data}
      navigation={navigation}
      recommendations={recommendations}
      isConnected={isConnected}
    />
  );
}
