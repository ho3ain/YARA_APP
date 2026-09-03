import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Card } from "@/src/components/ui/Card";
import { navigationRef, Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { ProfileEntryRow } from "../components/ProfileEntryRow";
import { ProfileIdentityCard } from "../components/ProfileIdentityCard";
import { ProfileProgressCard } from "../components/ProfileProgressCard";
import { ProfileProCard } from "../components/ProfileProCard";
import { useProfileIdentity } from "../hooks/useProfileIdentity";
import { useProfileProgressSummary } from "../hooks/useProfileProgressSummary";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Home">;

/**
 * ProfileHomeScreen — the account hub, and the root screen of the Profile tab.
 *
 * Four sections, ranked by what the account needs first:
 *   A who you are (identity, and the only way out of an unfinished profile)
 *   B how the treatment is going (a summary of Progress, never a second one)
 *   C how the app behaves (the door to the existing settings)
 *   D Salamat Pro (the entitlement, as it is reported)
 *
 * Everything below the title is a door to a screen that already exists:
 * `Account.Edit*` / `Account.Create*`, `Account.Settings`, `Account.Details`,
 * `Pro.Landing` and `Root.Progress`. The hub owns no flow of its own, and a
 * failure in any one section cannot take the others with it — each async block
 * is a separate query with its own state.
 */
export function ProfileHomeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const { identity } = useProfileIdentity();
  const progress = useProfileProgressSummary();

  // Progress is a root-level flow (`Root.Progress`), not a tab, so it is pushed
  // over the whole shell; recording lives on the Today tab, which is switched to
  // rather than pushed. Both go through `navigationRef` because the target is
  // outside this stack — the same way the account page reaches Care Network.
  const openProgress = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Progress, {
        screen: Routes.Progress.Home,
      }),
    [],
  );
  const openToday = useCallback(
    () => navigationRef.navigate(Routes.Tabs.Today, { screen: Routes.Today.Home }),
    [],
  );
  const openSettings = useCallback(
    () => navigation.navigate(Routes.Account.Settings),
    [navigation],
  );
  const openDetails = useCallback(
    () => navigation.navigate(Routes.Account.Details),
    [navigation],
  );
  const openPro = useCallback(() => navigation.navigate(Routes.Pro.Landing), [navigation]);

  // `createTarget` = no record yet (the onboarding skip left the account with
  // nothing to edit); `editTarget` = a record that is simply unfinished. Both
  // doors open the flow that already exists for that role — the hub owns no
  // profile form of its own.
  const openProfileForm = useCallback(
    (intent: "create" | "edit") => {
      const who = intent === "create" ? identity.createTarget ?? identity.editTarget : identity.editTarget;
      if (who === "patient") {
        navigation.navigate(
          intent === "create" && identity.createTarget
            ? Routes.Account.CreatePatient
            : Routes.Account.EditPatient,
        );
      } else if (who === "caregiver") {
        navigation.navigate(
          intent === "create" && identity.createTarget
            ? Routes.Account.CreateCaregiver
            : Routes.Account.EditCaregiver,
        );
      }
    },
    [identity.createTarget, identity.editTarget, navigation],
  );

  return (
    <Screen scrollable contentPadding={0}>
      {/* The hub is the Profile tab's root, so normally there is nothing to go
          back to. It is *also* reached from `Account.Onboarding` while the account
          has no profile yet — then it was pushed, and the back button is its own
          stack's index, not `canGoBack()` (which walks up into the tab
          navigator and would answer for the wrong stack). */}
      <Header
        title="پروفایل"
        showBack={navigation.getState().index > 0}
        onBackPress={() => navigation.goBack()}
      />

      <View style={styles.body}>
        <ProfileIdentityCard
          identity={identity}
          onEdit={identity.editTarget ? () => openProfileForm("edit") : null}
          onComplete={() => openProfileForm("create")}
          onDetails={openDetails}
        />

        <ProfileProgressCard
          state={progress.state}
          summary={progress.summary}
          subjectName={progress.subjectName}
          errorCopy={progress.errorCopy}
          unavailableReason={progress.unavailableReason}
          onOpen={openProgress}
          onRetry={() => void progress.refetch()}
          onRecord={openToday}
        />

        <Card padding="none">
          <ProfileEntryRow
            icon="Settings"
            title="تنظیمات"
            subtitle="تم برنامه"
            onPress={openSettings}
          />
        </Card>

        <ProfileProCard onOpen={openPro} />
      </View>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: {
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
    },
  });
}
