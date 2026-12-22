// src/navigation/navigators/CommunityStackNavigator.tsx
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { CommunityStackParamList } from "../types";

import { CommunityDiscoveryScreen } from "@/src/features/community/screens/CommunityDiscoveryScreen";
import { CommunityFeedScreen } from "@/src/features/community/screens/CommunityFeedScreen";
import { CommunityDetailScreen } from "@/src/features/community/screens/CommunityDetailScreen";
import { PostDetailScreen } from "@/src/features/community/screens/PostDetailScreen";
import { CreatePostScreen } from "@/src/features/community/screens/CreatePostScreen";
import { CommunityModerationScreen } from "@/src/features/community/screens/CommunityModerationScreen";
import { CommunityNotificationsScreen } from "@/src/features/community/screens/CommunityNotificationsScreen";
import { FeedPreferencesScreen } from "@/src/features/community/screens/FeedPreferencesScreen";
import { HashtagDetailScreen } from "@/src/features/community/screens/HashtagDetailScreen";
import { TopicDetailScreen } from "@/src/features/community/screens/TopicDetailScreen";
import { SuggestedDoctorsScreen } from "@/src/features/community/screens/SuggestedDoctorsScreen";
import { CommunitySearchScreen } from "@/src/features/community/screens/CommunitySearchScreen";
import { SearchResultsFeedScreen } from "@/src/features/community/screens/SearchResultsFeedScreen";
import { TaxonomyExplorerScreen } from "@/src/features/community/screens/TaxonomyExplorerScreen";

/**
 * Phase 6 Care Community Foundation Stack, mounted as `Root.Community`.
 *
 * It is a full-screen flow providing independent health education, Q&A, and
 * provider-led community spaces while strictly preserving clinical isolation.
 */
const Stack = createNativeStackNavigator<CommunityStackParamList>();

export function CommunityStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      initialRouteName={Routes.Community.Feed}
      screenOptions={nativeStackScreenOptions}
    >
      <Stack.Screen
        name={Routes.Community.Feed}
        component={CommunityFeedScreen}
      />
      <Stack.Screen
        name={Routes.Community.Discovery}
        component={CommunityDiscoveryScreen}
      />
      <Stack.Screen
        name={Routes.Community.Detail}
        component={CommunityDetailScreen}
      />
      <Stack.Screen
        name={Routes.Community.PostDetail}
        component={PostDetailScreen}
      />
      <Stack.Screen
        name={Routes.Community.CreatePost}
        component={CreatePostScreen}
      />
      <Stack.Screen
        name={Routes.Community.Moderation}
        component={CommunityModerationScreen}
      />
      <Stack.Screen
        name={Routes.Community.Notifications}
        component={CommunityNotificationsScreen}
      />
      <Stack.Screen
        name={Routes.Community.Preferences}
        component={FeedPreferencesScreen}
      />
      <Stack.Screen
        name={Routes.Community.HashtagDetail}
        component={HashtagDetailScreen}
      />
      <Stack.Screen
        name={Routes.Community.TopicDetail}
        component={TopicDetailScreen}
      />
      <Stack.Screen
        name={Routes.Community.SuggestedDoctors}
        component={SuggestedDoctorsScreen}
      />
      <Stack.Screen
        name={Routes.Community.Search}
        component={CommunitySearchScreen}
      />
      <Stack.Screen
        name={Routes.Community.SearchResults}
        component={SearchResultsFeedScreen}
      />
      <Stack.Screen
        name={Routes.Community.Taxonomy}
        component={TaxonomyExplorerScreen}
      />
    </Stack.Navigator>
  );
}
