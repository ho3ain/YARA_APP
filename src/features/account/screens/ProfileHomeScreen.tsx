import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { navigationRef, Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { ProfileEntryRow } from "../components/ProfileEntryRow";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { useStaggerDelay } from "@/src/lib/motion/choreography";
import { AvatarPickerSheet } from "@/src/components/avatar/AvatarPickerSheet";
import { celebrate } from "@/src/lib/celebration";
import type { PatientProfile } from "@/src/features/account/types/account.types";
import { normalizeAvatarValue } from "@/src/lib/avatar/avatarValidation";
import { describeApiError } from "@/src/lib/api/errorMessages";
import Toast from "react-native-toast-message";

import { useAccountStore } from "@/src/app/state/accountStore";

import { useUpdateCaregiverAvatar, useUpdatePatientAvatar } from "../hooks/useAccount";
import { ProfileIdentityCard } from "../components/ProfileIdentityCard";
import { ProfileIdentitySkeleton } from "../components/ProfileSkeleton";
import { ProfileProCard } from "../components/ProfileProCard";
import { ProfileProgressCard } from "../components/ProfileProgressCard";
import { useProfileIdentity } from "../hooks/useProfileIdentity";
import { useProfileProgressSummary } from "../hooks/useProfileProgressSummary";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Home">;

/**
 * ProfileHomeScreen — the account hub, and the root screen of the Profile tab.
 *
 * Four sections in one ranking: who you are (the strongest block, and the only
 * way out of an unfinished profile), how the treatment is going (the app's own
 * gauge, so the page says something before anything is tapped), how the app
 * behaves (a single borderless row, deliberately below the two above) and
 * Salamat Pro (a flat, outlined card — the one block that is about the product
 * rather than about the account).
 *
 * The rhythm is what keeps it from reading as four cards in a column: two shadowed
 * surface cards, a hairline-separated row, then an outlined card with more air
 * above it. Same radius, same type scale, no new components.
 *
 * Everything below the title is a door to a screen that already exists:
 * `Account.Edit*` / `Account.Create*`, `Account.Settings`, `Account.Details`,
 * `Pro.Landing` and `Root.Progress`. The hub owns no flow of its own, and a
 * failure in any one section cannot take the others with it — each async block is
 * a separate query with its own state.
 */
export function ProfileHomeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const {
    identity,
    isResolvingName,
    identityLoadFailed,
    retryIdentityLoad,
  } = useProfileIdentity();
  const progress = useProfileProgressSummary();

  // P6 — «تغییر آواتار»: the canonical picker drafts locally; only «تأیید»
  // reaches the existing patient-profile PATCH. Server-first, honest errors:
  // the sheet stays open on failure and the toast says what happened.
  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  // B8 — the avatar sheet is role-aware: the patient saves through the
  // patient profile PATCH, the caregiver through THEIR OWN (B8) caregiver
  // PATCH — one picker, one contract, two persistence targets.
  const patientAvatarMutation = useUpdatePatientAvatar();
  const caregiverAvatarMutation = useUpdateCaregiverAvatar();
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);
  const canChangeAvatar = identity.editTarget === "patient" || identity.editTarget === "caregiver";

  const handleAvatarConfirm = useCallback(
    (avatar: { color: string | null; icon: string | null }) => {
      const isCaregiver = identity.editTarget === "caregiver";
      const mutation = isCaregiver ? caregiverAvatarMutation : patientAvatarMutation;
      mutation.mutate(
        { avatar_color: avatar.color, avatar_icon: avatar.icon },
        {
          onSuccess: (updated) => {
            // The patient mirror lives in the account store; the caregiver's
            // truth flows through the invalidated caregiver-profile query.
            // (!isCaregiver ⇒ `updated` IS the patient mutation's profile.)
            if (!isCaregiver) setSelfPatient(updated as PatientProfile);
            setIsAvatarPickerOpen(false);
            celebrate("profileUpdated");
            Toast.show({ type: "success", text1: "آواتار ذخیره شد" });
          },
          onError: (error) => {
            Toast.show({
              type: "error",
              text1: describeApiError(error, "تغییر آواتار ذخیره نشد. دوباره امتحان کنید."),
            });
          },
        },
      );
    },
    [identity.editTarget, patientAvatarMutation, caregiverAvatarMutation, setSelfPatient],
  );

  // Progress is a root-level flow (`Root.Progress`), not a tab, so it is pushed
  // over the whole shell; recording lives on the Today tab, which is switched to
  // rather than pushed. Both go through `navigationRef` because the target is
  // outside this stack — the same way the account page reaches Care Network.
  const openSavedContent = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Content, {
        screen: Routes.Content.Saved,
      }),
    [],
  );

  const openMyJourneys = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Content, {
        screen: Routes.Content.Journeys,
      }),
    [],
  );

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
      const who =
        intent === "create" ? identity.createTarget ?? identity.editTarget : identity.editTarget;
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
        {isResolvingName ? (
          <ProfileIdentitySkeleton />
        ) : identityLoadFailed ? (
          // TS-ACCOUNT-STATE-001: an identity that could not be loaded is an
          // explicit, recoverable state — never a silent email fallback and
          // never a skeleton that never resolves.
          <ErrorBanner
            message="بارگذاری اطلاعات حساب ناموفق بود. دوباره تلاش کنید."
            actionLabel="تلاش دوباره"
            onAction={retryIdentityLoad}
          />
        ) : (
          <ProfileIdentityCard
            identity={identity}
            onEdit={identity.editTarget ? () => openProfileForm("edit") : null}
            onComplete={() => openProfileForm("create")}
            onDetails={openDetails}
            onAvatarChange={
              canChangeAvatar ? () => setIsAvatarPickerOpen(true) : null
            }
          />
        )}

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(1)}>
        <ProfileProgressCard
          state={progress.state}
          summary={progress.summary}
          subjectName={progress.subjectName}
          errorCopy={progress.errorCopy}
          unavailableReason={progress.unavailableReason}
          isRefreshing={progress.isRefreshing}
          onOpen={openProgress}
          onRetry={() => void progress.refetch()}
          onRecord={openToday}
        />
        </AnimatedView>

        {/* A row, not a card: settings is reachable, and it is not news. */}
        <View style={styles.settings}>
          <AppText
            variant="labelSm"
            color="tertiary"
            align="right"
            style={styles.settingsCaption}
          >
            برنامه
          </AppText>
          <ProfileEntryRow
            icon="Settings"
            title="تنظیمات"
            subtitle="تم و ظاهر برنامه"
            onPress={openSettings}
          />
        </View>

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(2)}>
        {/*
          The two things a reader keeps, rather than the two things a reader reads: their own
          saved articles and their own journey enrolments. Both are the server's lists
          (`GET /content/saved`, `GET /content/journeys/active`) — the hub stores nothing, so
          these rows are doors into freshly fetched data and there is no local bookmark state
          to go out of date.
        */}
        <View style={styles.settings}>
          <AppText
            variant="labelSm"
            color="tertiary"
            align="right"
            style={styles.settingsCaption}
          >
            من
          </AppText>
          <ProfileEntryRow
            icon="Bookmark"
            title="ذخیره‌شده‌ها"
            subtitle="مقالاتی که نگه داشته‌اید"
            onPress={openSavedContent}
          />
          <ProfileEntryRow
            icon="Map"
            title="مسیرهای درمانی من"
            subtitle="مراحلی که برایتان فعال است"
            onPress={openMyJourneys}
          />
        </View>
        </AnimatedView>

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(3)}>
        <View style={styles.proBlock}>
          <ProfileProCard onOpen={openPro} />
        </View>
        </AnimatedView>
      </View>
      <AvatarPickerSheet
        visible={isAvatarPickerOpen}
        value={normalizeAvatarValue({
          color: identity.avatar.avatar_color,
          icon: identity.avatar.avatar_icon,
        })}
        fallbackName={identity.displayName}
        confirming={
          (identity.editTarget === "caregiver"
            ? caregiverAvatarMutation.isPending
            : patientAvatarMutation.isPending)
        }
        onConfirm={handleAvatarConfirm}
        onClose={() => setIsAvatarPickerOpen(false)}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    // 16 on every side: the same inset a `Card` puts around its content (its `md`
    // padding is 16) and the same one `ProfileEntryRow` uses, so the borderless
    // row lines up with the cards without a wrapper of its own.
    body: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.lg,
    },
    // Bounded by hairlines instead of by a surface: the same disclosure affordance
    // as the cards, one level quieter.
    settings: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      borderBottomColor: theme.colors.border.secondary,
      marginTop: theme.spacing.sm,
    },
    settingsCaption: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
    },
    proBlock: { marginTop: theme.spacing.sm },
  });
}
