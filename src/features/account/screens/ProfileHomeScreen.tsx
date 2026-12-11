import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AvatarPickerSheet } from "@/src/components/avatar/AvatarPickerSheet";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { ProfileHalo } from "../components/ProfileHalo";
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
import {
  useUpdateCaregiverAvatar,
  useUpdatePatientAvatar,
} from "../hooks/useAccount";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { AppText } from "@/src/components/ui/AppText";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Home">;

function useSafeCaregiverConnections() {
  try {
    return useConnections({ type: "caregiver" });
  } catch {
    return { data: undefined, isLoading: false, isError: false } as any;
  }
}

/** Account hub: centered identity above compact navigation and the Pro card. */
export function ProfileHomeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const { identity, isResolvingName, identityLoadFailed, retryIdentityLoad } =
    useProfileIdentity();

  const connectionsQuery = useSafeCaregiverConnections();
  const activeCaregivers = useMemo(() => {
    return (connectionsQuery.data?.items ?? []).filter((c) => c.status === "active");
  }, [connectionsQuery.data]);

  const completion = identity.accountCompletion ?? {
    status: "unknown" as const,
  };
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
      const mutation = isCaregiver
        ? caregiverAvatarMutation
        : patientAvatarMutation;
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
              text1: describeApiError(
                error,
                "تغییر آواتار ذخیره نشد. دوباره امتحان کنید.",
              ),
            });
          },
        },
      );
    },
    [
      identity.editTarget,
      patientAvatarMutation,
      caregiverAvatarMutation,
      setSelfPatient,
    ],
  );

  // Doors outside this stack go through `navigationRef` (the tab shell owns
  // them); the pages inside the account stack use the stack navigator.
  const openCaregivers = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.CareNetwork, {
        screen: Routes.CareNetwork.Home,
      }),
    [],
  );
  const openCompanion = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Companion, {
        screen: Routes.Companion.People,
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
  const openSavedContent = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Content, {
        screen: Routes.Content.Saved,
      }),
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
  const openPro = useCallback(
    () => navigation.navigate(Routes.Pro.Landing),
    [navigation],
  );
  /** Floating wallet shortcut (top-right), owner decision. */
  const openWallet = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Consultation, {
        screen: Routes.Consultation.Wallet,
      }),
    [],
  );

  // Missing identity data goes directly to the existing form for that role.
  const openCompletion = useCallback(() => {
    const who = identity.editTarget ?? identity.createTarget;
    if (who === "patient")
      navigation.navigate(
        identity.editTarget
          ? Routes.Account.EditPatient
          : Routes.Account.CreatePatient,
      );
    else if (who === "caregiver")
      navigation.navigate(
        identity.editTarget
          ? Routes.Account.EditCaregiver
          : Routes.Account.CreateCaregiver,
      );
  }, [identity.editTarget, identity.createTarget, navigation]);

  // The hub is the tab root, so normally there is nothing to go back to. It is
  // *also* reached from `Account.Onboarding` while the account has no profile
  // yet — then it was pushed, and the back button is this stack's own index.
  const canGoBack = navigation.getState().index > 0;

  return (
    <Screen scrollable contentPadding={0}>
      {/* A clipped mint circle scrolls with the identity hero. */}
      <ProfileHalo />

      {/* Floating wallet shortcut — top right, always reachable. */}
      <Pressable
        onPress={openWallet}
        accessibilityRole="button"
        accessibilityLabel="کیف پول"
        testID="profile-wallet-fab"
        hitSlop={theme.accessibility.hitSlop}
        style={({ pressed }) => [
          styles.walletFab,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
          },
          pressed && { opacity: theme.motion.pressed.opacity },
        ]}
      >
        <AppIcon
          name="Wallet"
          size={theme.icons.md}
          color={theme.colors.action.primary}
        />
      </Pressable>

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
          // Completion stays near the identity and opens its existing editor.
          <View style={styles.identityBlock}>
            <ProfileIdentityCard
              identity={identity}
              onOpen={openDetails}
              onAvatarChange={
                canChangeAvatar ? () => setIsAvatarPickerOpen(true) : null
              }
            />

            {/* Shown only for missing required identity information. */}
            {completion.status === "incomplete" ? (
              <ProfileCompletionCallout
                completion={completion}
                onPress={openCompletion}
              />
            ) : null}
          </View>
        )}

        {/* نوار همراهان درمان (مراقبان) بصورت دایره‌ای با دکمه افزودن (+) */}
        <AnimatedView enter="fadeUp" delay={useStaggerDelay(1)}>
          <View style={styles.caregiversSection} testID="profile-caregivers-section">
            <View style={styles.caregiversSectionHeader}>
              <Pressable
                onPress={openCaregivers}
                hitSlop={theme.accessibility.hitSlop}
                style={({ pressed }) => [styles.caregiversHeaderLink, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel="مدیریت شبکه مراقبت"
              >
                <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                  مدیریت همه
                </AppText>
                <AppIcon name="ChevronLeft" size={14} color={theme.colors.action.primary} />
              </Pressable>
              <AppText variant="labelMd" weight="bold" color="primary" align="right">
                همراهان درمان (مراقبان)
              </AppText>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.caregiversScrollContent}
            >
              {/* دکمه افزودن مراقب جدید */}
              <Pressable
                onPress={openCaregivers}
                style={({ pressed }) => [
                  styles.caregiverCircleCard,
                  pressed && { opacity: 0.8 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="افزودن همراه درمان جدید"
                testID="profile-add-caregiver-btn"
              >
                <View
                  style={[
                    styles.caregiverAddCircle,
                    {
                      borderColor: theme.colors.action.primary,
                      backgroundColor: theme.colors.action.primarySoft,
                    },
                  ]}
                >
                  <AppIcon name="Plus" size={22} color={theme.colors.action.primary} />
                </View>
                <AppText
                  variant="captionSm"
                  weight="bold"
                  align="center"
                  numberOfLines={1}
                  style={{ color: theme.colors.action.primary, marginTop: 6 }}
                >
                  افزودن
                </AppText>
                <AppText variant="captionSm" color="tertiary" align="center" numberOfLines={1}>
                  مراقب جدید
                </AppText>
              </Pressable>

              {/* لیست مراقبان فعال */}
              {activeCaregivers.map((conn) => {
                const displayName = conn.counterparty_display_name || "مراقب همراه";
                const roleLabel = "همراه درمان";

                return (
                  <Pressable
                    key={conn.id}
                    onPress={() =>
                      navigationRef.navigate(Routes.Root.CareNetwork, {
                        screen: Routes.CareNetwork.Detail,
                        params: { connectionId: conn.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.caregiverCircleCard,
                      pressed && { opacity: 0.8 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`جزئیات همراه درمان ${displayName}`}
                    testID={`profile-caregiver-item-${conn.id}`}
                  >
                    <View
                      style={[
                        styles.caregiverAvatarCircle,
                        {
                          backgroundColor: theme.colors.background.surface,
                          borderColor: theme.colors.border.secondary,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.caregiverIconBadge,
                          { backgroundColor: theme.colors.action.primarySoft },
                        ]}
                      >
                        <AppIcon
                          name="HeartHandshake"
                          size={22}
                          color={theme.colors.action.primary}
                        />
                      </View>
                    </View>
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      color="primary"
                      align="center"
                      numberOfLines={1}
                      style={{ marginTop: 6, maxWidth: 76 }}
                    >
                      {displayName}
                    </AppText>
                    <AppText
                      variant="captionSm"
                      color="secondary"
                      align="center"
                      numberOfLines={1}
                      style={{ maxWidth: 76 }}
                    >
                      {roleLabel}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </AnimatedView>

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(2)}>
          <ProfileGroup title="مدیریت شخصی" testID="profile-group-personal">
            <ProfileEntryRow
              compact
              icon="HeartHandshake"
              title="شبکه مراقبت"
              onPress={openCaregivers}
            />
            <ProfileEntryRow
              compact
              icon="HandHeart"
              title="مراقبت از دیگران"
              onPress={openCompanion}
            />
            <ProfileEntryRow
              compact
              icon="Map"
              title="مسیرهای درمانی من"
              onPress={openMyJourneys}
            />
            <ProfileEntryRow
              compact
              icon="Bookmark"
              title="مقالات ذخیره‌شده"
              onPress={openSavedContent}
            />
          </ProfileGroup>
        </AnimatedView>

        <AnimatedView enter="fadeUp" delay={useStaggerDelay(2)}>
          <ProfileGroup title="برنامه" testID="profile-group-app">
            <ProfileEntryRow
              compact
              icon="Settings"
              title="تنظیمات"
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
    walletFab: {
      position: "absolute",
      top: theme.spacing.md,
      right: theme.spacing.lg,
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 2,
      ...theme.shadows.xs,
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
    identityBlock: { gap: theme.spacing.sm },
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
    caregiversSection: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    caregiversSectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.xs,
    },
    caregiversHeaderLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
    caregiversScrollContent: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    caregiverCircleCard: {
      alignItems: "center",
      width: 76,
    },
    caregiverAddCircle: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.pill,
      borderWidth: 1.5,
      borderStyle: "dashed",
      alignItems: "center",
      justifyContent: "center",
    },
    caregiverAvatarCircle: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.xs,
    },
    caregiverIconBadge: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    proBlock: { marginTop: theme.spacing.xs },
  });
}
