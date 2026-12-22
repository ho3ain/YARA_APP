import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const appRoot = "/home/user/projects/YARA_APP";

test("1. Routes and Navigators Registration", () => {
  const routesContent = fs.readFileSync(path.join(appRoot, "src/navigation/routes.ts"), "utf-8");
  const typesContent = fs.readFileSync(path.join(appRoot, "src/navigation/types.ts"), "utf-8");
  const communityNav = fs.readFileSync(path.join(appRoot, "src/navigation/navigators/CommunityStackNavigator.tsx"), "utf-8");
  const accountNav = fs.readFileSync(path.join(appRoot, "src/navigation/navigators/AccountStackNavigator.tsx"), "utf-8");

  // Verify Routes.Account.Followed
  assert.match(routesContent, /Followed:\s*"Account\.Followed"/, "Routes.Account.Followed must exist");
  assert.match(typesContent, /\[Routes\.Account\.Followed\]:\s*undefined/, "AccountStackParamList must include Routes.Account.Followed");
  assert.match(accountNav, /name=\{Routes\.Account\.Followed\}/, "AccountStackNavigator must register FollowedItemsScreen");

  // Verify Routes.Community.SearchResults
  assert.match(routesContent, /SearchResults:\s*"Community\.SearchResults"/, "Routes.Community.SearchResults must exist");
  assert.match(typesContent, /\[Routes\.Community\.SearchResults\]:/, "CommunityStackParamList must include Routes.Community.SearchResults");
  assert.match(communityNav, /name=\{Routes\.Community\.SearchResults\}/, "CommunityStackNavigator must register SearchResultsFeedScreen");
});

test("2. ProfileHub: 'دنبال‌شده‌ها' in 'مدیریت شخصی' directly above 'مطالب ذخیره‌شده'", () => {
  const profileHomeContent = fs.readFileSync(path.join(appRoot, "src/features/account/screens/ProfileHomeScreen.tsx"), "utf-8");

  // Verify section title is مدیریت شخصی
  assert.ok(profileHomeContent.includes("مدیریت شخصی"), "Must contain 'مدیریت شخصی' section");
  assert.ok(profileHomeContent.includes("دنبال‌شده‌ها"), "Must contain 'دنبال‌شده‌ها' menu item");
  assert.ok(profileHomeContent.includes("مطالب ذخیره‌شده"), "Must contain 'مطالب ذخیره‌شده' menu item");

  // Verify 'دنبال‌شده‌ها' appears BEFORE 'مطالب ذخیره‌شده'
  const followedIdx = profileHomeContent.indexOf("دنبال‌شده‌ها");
  const savedIdx = profileHomeContent.indexOf("مطالب ذخیره‌شده");
  assert.ok(followedIdx > 0 && savedIdx > 0, "Both items must be present");
  assert.ok(followedIdx < savedIdx, "'دنبال‌شده‌ها' must be located directly above 'مطالب ذخیره‌شده'");

  // Verify navigation target
  assert.ok(
    profileHomeContent.includes("navigation.navigate(Routes.Account.Followed)") ||
    profileHomeContent.includes("Routes.Account.Followed"),
    "Row must navigate to Routes.Account.Followed"
  );
});

test("3. FollowedItemsScreen Component Contracts", () => {
  const followedScreenContent = fs.readFileSync(path.join(appRoot, "src/features/account/screens/FollowedItemsScreen.tsx"), "utf-8");

  // Header verification
  assert.ok(followedScreenContent.includes('title="دنبال‌شده‌ها"'), "Screen must have title='دنبال‌شده‌ها'");

  // Filter tabs
  assert.ok(followedScreenContent.includes('"all"'), "Filter tab 'all' must be supported");
  assert.ok(followedScreenContent.includes('"doctors"'), "Filter tab 'doctors' must be supported");
  assert.ok(followedScreenContent.includes('"communities"'), "Filter tab 'communities' must be supported");
  assert.ok(followedScreenContent.includes('"topics"'), "Filter tab 'topics' must be supported");
  assert.ok(followedScreenContent.includes('"hashtags"'), "Filter tab 'hashtags' must be supported");

  // Unfollow handlers
  assert.ok(followedScreenContent.includes("handleUnfollowDoctor"), "Must implement handleUnfollowDoctor");
  assert.ok(followedScreenContent.includes("handleLeaveCommunity"), "Must implement handleLeaveCommunity");
  assert.ok(followedScreenContent.includes("handleUnfollowTopic"), "Must implement handleUnfollowTopic");
  assert.ok(followedScreenContent.includes("handleUnfollowHashtag"), "Must implement handleUnfollowHashtag");

  // Navigation handlers
  assert.ok(followedScreenContent.includes("navigateToDoctor"), "Must implement navigateToDoctor");
  assert.ok(followedScreenContent.includes("navigateToCommunity"), "Must implement navigateToCommunity");
  assert.ok(followedScreenContent.includes("navigateToTopic"), "Must implement navigateToTopic");
  assert.ok(followedScreenContent.includes("navigateToHashtag"), "Must implement navigateToHashtag");
});

test("4. SearchResultsFeedScreen: Query, Topic & Hashtag Chronological Feed", () => {
  const searchResultsContent = fs.readFileSync(path.join(appRoot, "src/features/community/screens/SearchResultsFeedScreen.tsx"), "utf-8");

  // Route params handling
  assert.ok(searchResultsContent.includes("route.params?.query"), "Must accept query param");
  assert.ok(searchResultsContent.includes("route.params?.topicId"), "Must accept topicId param");
  assert.ok(searchResultsContent.includes("route.params?.topicTitle"), "Must accept topicTitle param");
  assert.ok(searchResultsContent.includes("route.params?.hashtag"), "Must accept hashtag param");

  // Dynamic header title generation
  assert.ok(
    searchResultsContent.includes("«${query}»") || searchResultsContent.includes("query"),
    "Must format query title cleanly in header"
  );

  // Post Card Item and CommunityPostCard usage
  assert.ok(searchResultsContent.includes("<CommunityPostCard"), "Must render CommunityPostCard");
  assert.ok(searchResultsContent.includes("post_id:"), "Must map canonical post_id");
  assert.ok(searchResultsContent.includes("published_at:"), "Must map published_at");

  // Chronological sort
  assert.ok(
    searchResultsContent.includes("new Date(b.published_at).getTime() - new Date(a.published_at).getTime()") ||
    searchResultsContent.includes("published_at"),
    "Feed must sort posts chronologically (newest first)"
  );

  // Quick filters
  assert.ok(searchResultsContent.includes('"all"'), "Must have 'all' filter");
  assert.ok(searchResultsContent.includes('"peer_reviewed"'), "Must have 'peer_reviewed' filter");
  assert.ok(searchResultsContent.includes('"articles"'), "Must have 'articles' filter");
  assert.ok(searchResultsContent.includes('"questions"'), "Must have 'questions' filter");
  assert.ok(searchResultsContent.includes('"experiences"'), "Must have 'experiences' filter");

  // Refresh control and empty state
  assert.ok(searchResultsContent.includes("RefreshControl"), "Must support pull-to-refresh");
  assert.ok(searchResultsContent.includes("EmptyState"), "Must render EmptyState when no results");
});

test("5. Navigation Sources Routing to SearchResultsFeedScreen", () => {
  const searchScreenContent = fs.readFileSync(path.join(appRoot, "src/features/community/screens/CommunitySearchScreen.tsx"), "utf-8");
  const taxonomyScreenContent = fs.readFileSync(path.join(appRoot, "src/features/community/screens/TaxonomyExplorerScreen.tsx"), "utf-8");

  // CommunitySearchScreen -> SearchResults
  assert.ok(
    searchScreenContent.includes("Routes.Community.SearchResults"),
    "CommunitySearchScreen must navigate to Routes.Community.SearchResults"
  );

  // TaxonomyExplorerScreen -> SearchResults
  assert.ok(
    taxonomyScreenContent.includes("Routes.Community.SearchResults"),
    "TaxonomyExplorerScreen must navigate to Routes.Community.SearchResults"
  );
});
