import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AvatarPickerSheet } from "@/src/components/avatar/AvatarPickerSheet";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { CloudBackground } from "@/src/components/ui/CloudBackground";
import { celebrate } from "@/src/lib/celebration";
import { describeApiError } from "@/src/lib/api/errorMessages";
import { useStaggerDelay } from "@/src/lib/motion/choreography";
import { navigationRef, Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { normalizeAvatarValue } from "@/src/lib/avatar/avatarValidation";
import Toast from "react-native-toast-message";

import { useAccountStore } from "@/src/app/state/accountStore";
import type { PatientProfile } from "@/src/features/account/types/account.types";

import { ProfileCompletionCallout } from "../components/ProfileCompletionCallout";
import { ProfileEntryRow } from "../components/ProfileEntryRow";
import { ProfileGroup } from "../components/ProfileGroup";
import { ProfileIdentityCard } from "../components/ProfileIdentityCard";
import { ProfileIdentitySkeleton } from "../components/ProfileSkeleton";
import { ProfileProCard } from "../components/ProfileProCard";
import { useProfileIdentity } from "../hooks/useProfileIdentity";
import { useUpdateCaregiverAvatar, useUpdatePatientAvatar } from "../hooks/useAccount";


type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Home">;

/**
 * The account page — the root of the Profile tab.
 *
 * Three bands, in reading order, and no page title: the tab is already named in
 * the bar below, so a heading here only repeated it and pushed the first real
 * object down the page.
 *
 *   ۱) the account card on its warm tinted well, over the app's mist — who you
 *      are, and the one door into your details,
 *   ۲) the lime completion callout, directly under the card, only while the
 *      required identity names are missing,
 *   ۳) the doors (people and content, then the app's own settings) and Pro.
 *
 * Health analysis is deliberately NOT here: «وضعیت درمان» lives on the
 * Treatment hub, beside the plan it summarises.
 */
export function ProfileHomeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const { identity, isResolvingName, identityLoadFailed, retryIdentityLoad } =
    useProfileIdentity();

  const completion = identity.accountCompletion ?? { status: "unknown" as const };
  const completionDelay = useStaggerDelay(0);
  // P6 — «تغییر آواتار»: the canonical picker drafts locally; only «تأیید»
  // reaches the existing patient-profile PATCH. Server-first, honest errors.
  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  const patientAvatarMutation = useUpdatePatientAvatar();
  const caregiverAvatarMutation = useUpdateCaregiverAvatar();
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);
  const canChangeAvatar =
    identity.editTarget === "patient" || identity.editTarget === "caregiver";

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

  // Doors outside this stack go through `navigationRef` (the tab shell owns
  // them); the pages inside the account stack use the stack navigator.
  const openCaregivers = useCallback(
    () => navigationRef.navigate(Routes.Root.CareNetwork, { screen: Routes.CareNetwork.Home }),
    [],
  );
  const openMyJourneys = useCallback(
    () => navigationRef.navigate(Routes.Root.Content, { screen: Routes.Content.Journeys }),
    [],
  );
  const openSavedContent = useCallback(
    () => navigationRef.navigate(Routes.Root.Content, { screen: Routes.Content.Saved }),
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

  // The card's door and the callout's door are the same page on purpose: one
  // place to see the account, edit it, and finish what is missing.
  const openCompletion = openDetails;

  // `createTarget` = no record yet (the onboarding skip left the account with
  // nothing to edit). The form that already exists for that role is reused.
  const openCreateProfile = useCallback(() => {
    const who = identity.createTarget ?? identity.editTarget;
    if (who === "patient") navigation.navigate(Routes.Account.CreatePatient);
    else if (who === "caregiver") navigation.navigate(Routes.Account.CreateCaregiver);
  }, [identity.createTarget, identity.editTarget, navigation]);

  // The hub is the tab root, so normally there is nothing to go back to. It is
  // *also* reached from `Account.Onboarding` while the account has no profile
  // yet — then it was pushed, and the back button is this stack's own index.
  const canGoBack = navigation.getState().index > 0;

  return (
    <Screen scrollable contentPadding={0}>
      {/* The atmosphere is a layer, not a band: it sits behind the account card
          and scrolls away with it, so scrolling is what dissolves it. */}
      <CloudBackground style={styles.cloudLayer} />

      <View style={styles.body}>
        {canGoBack ? (
          <View style={styles.backRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="بازگشت"
              hitSlop={theme.accessibility.hitSlop}
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  opacity: pressed ? theme.motion.pressed.opacity : 1,
                },
              ]}
            >
              <AppIcon
                name="ChevronRight"
                size={theme.icons.md}
                color={theme.colors.text.primary}
              />
            </Pressable>
          </View>
        ) : null}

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
          // Card + callout are one block: the callout belongs to the card, so it
          // sits a step under it (12), not a section away (24).
          <View style={styles.identityBlock}>
            <ProfileIdentityCard
              identity={identity}
              onOpen={openDetails}
              onAvatarChange={canChangeAvatar ? () => setIsAvatarPickerOpen(true) : null}
              onCreate={identity.createTarget ? openCreateProfile : null}
            />

            {/* Directly under the card — the same object, continued: identity
                first, "and here is what is left" second. */}
            {completion.status === "incomplete" ? (
              <AnimatedView enter="fadeUp" delay={completionDelay}>
                <ProfileCompletionCallout
                  completion={completion}
                  onPress={openCompletion}
                />
              </AnimatedView>
            ) : null}
          </View>
        )}

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(1)}>
          <ProfileGroup title="مدیریت شخصی" testID="profile-group-personal">
            <ProfileEntryRow
              icon="Users"
              title="مراقبان من"
              subtitle="افرادی که به اطلاعات درمانی شما دسترسی دارند"
              onPress={openCaregivers}
            />
            <ProfileEntryRow
              icon="Map"
              title="مسیرهای درمانی من"
              subtitle="برنامه‌های درمانی که برایتان فعال است"
              onPress={openMyJourneys}
            />
            <ProfileEntryRow
              icon="Bookmark"
              title="مقالات ذخیره‌شده"
              subtitle="مطالبی که نگه داشته‌اید"
              onPress={openSavedContent}
            />
          </ProfileGroup>
        </AnimatedView>

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(2)}>
          <ProfileGroup title="برنامه" testID="profile-group-app">
            <ProfileEntryRow
              icon="Settings"
              title="تنظیمات"
              subtitle="نمایش، یادآوری و امنیت حساب"
              onPress={openSettings}
            />
          </ProfileGroup>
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
          identity.editTarget === "caregiver"
            ? caregiverAvatarMutation.isPending
            : patientAvatarMutation.isPending
        }
        onConfirm={handleAvatarConfirm}
        onClose={() => setIsAvatarPickerOpen(false)}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    cloudLayer: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
    },
    body: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      // The shared tab bar is absolutely positioned over the page, so the last
      // card has to be able to scroll clear of it — the same clearance the
      // Today and Treatment hubs use, plus the tab bar's own inset.
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
      gap: theme.spacing.xl,
    },
    identityBlock: { gap: theme.spacing.md },
    backRow: {
      flexDirection: "row-reverse",
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
    },
    backButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      alignItems: "center",
      justifyContent: "center",
    },
    proBlock: { marginTop: theme.spacing.xs },
  });
}
