import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AvatarPickerSheet } from "@/src/components/avatar/AvatarPickerSheet";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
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

import { ProfileEntryRow } from "../components/ProfileEntryRow";
import { ProfileGroup } from "../components/ProfileGroup";
import { ProfileIdentityCard } from "../components/ProfileIdentityCard";
import { ProfileIdentitySkeleton } from "../components/ProfileSkeleton";
import { ProfileProCard } from "../components/ProfileProCard";
import { useProfileIdentity } from "../hooks/useProfileIdentity";
import { useUpdateCaregiverAvatar, useUpdatePatientAvatar } from "../hooks/useAccount";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Home">;

/**
 * AccountHomeScreen — the account hub and the root of the Profile tab.
 *
 * Four bands, in reading order:
 *   ۱) a centred «حساب کاربری» title over the app's mist background,
 *   ۲) who you are (the identity card — the only way out of an unfinished
 *      profile),
 *   ۳) two labelled groups of doors: the people and things that belong to you
 *      («مراقبان من»، «مسیرهای درمانی من»، «مقالات ذخیره‌شده») and the app
 *      itself («تنظیمات»),
 *   ۴) Yara Pro — about the product, not about the account, so it sits last.
 *
 * Health trends are deliberately NOT here any more: «وضعیت درمان» moved to the
 * Treatment tab, where the plan it summarises lives. This page stays what its
 * title says — an account page — and the analysis keeps one entrance, not two.
 *
 * The hub owns no flow of its own: every row is a door to a screen that already
 * exists (`Account.Settings`, `Account.Details`, `Account.Edit*`, the Care
 * Network stack, the Content stack and `Pro.Landing`).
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

  // P6 — «تغییر آواتار»: the canonical picker drafts locally; only «تأیید»
  // reaches the existing patient-profile PATCH. Server-first, honest errors:
  // the sheet stays open on failure and the toast says what happened.
  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  // B8 — the avatar sheet is role-aware: the patient saves through the patient
  // profile PATCH, the caregiver through THEIR OWN (B8) caregiver PATCH.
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
  // them); the two pages inside the account stack use the stack navigator.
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

  // `createTarget` = no record yet (the onboarding skip left the account with
  // nothing to edit); `editTarget` = a record that is simply unfinished. Both
  // doors open the flow that already exists for that role.
  const openProfileForm = useCallback(
    (intent: "create" | "edit") => {
      const who =
        intent === "create"
          ? identity.createTarget ?? identity.editTarget
          : identity.editTarget;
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

  // The hub is the tab root, so normally there is nothing to go back to. It is
  // *also* reached from `Account.Onboarding` while the account has no profile
  // yet — then it was pushed, and the back button is this stack's own index.
  const canGoBack = navigation.getState().index > 0;

  return (
    <Screen scrollable contentPadding={0}>
      {/* The atmosphere is a layer, not a band: it sits behind the title and the
          top card and scrolls away with them, so scrolling is what dissolves it.
          It is drawn at the top of the scroll content, which is why it starts at
          the very top of the page instead of under a header bar. */}
      <CloudBackground style={styles.cloudLayer} />

      <View style={styles.hero}>
        <View style={styles.heroRow}>
          {canGoBack ? (
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="بازگشت"
              hitSlop={theme.accessibility.hitSlop}
              style={({ pressed }) => [
                styles.backButton,
                {
                  borderColor: theme.colors.border.secondary,
                  backgroundColor: theme.colors.background.surface,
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
          ) : (
            <View style={styles.backButton} />
          )}

          {/* Centred on the screen, not on the space left between the edges. */}
          <View style={styles.titleSlot} pointerEvents="none">
            <AppText
              variant="headingSm"
              align="center"
              accessibilityRole="header"
              numberOfLines={1}
            >
              حساب کاربری
            </AppText>
          </View>

          <View style={styles.backButton} />
        </View>
      </View>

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
    hero: {
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
    heroRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.sm,
      minHeight: theme.spacing["5xl"],
    },
    backButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      borderColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
    },
    titleSlot: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    body: {
      paddingHorizontal: theme.spacing.lg,
      // The shared tab bar is absolutely positioned over the page, so the last
      // card has to be able to scroll clear of it — the same clearance the
      // Today and Treatment hubs use.
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
      gap: theme.spacing.xl,
    },
    proBlock: { marginTop: theme.spacing.xs },
  });
}
