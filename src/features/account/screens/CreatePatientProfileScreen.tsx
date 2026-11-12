/**
 * CreatePatientProfileScreen — Phase 8 «optional personalization».
 *
 * One screen serves two legitimate moments:
 *   - the last optional step of onboarding (draft-persisted, §16), and
 *   - later profile completion from the Profile hub (same screen, no draft).
 *
 * Product rules implemented here (all evidence-based):
 *   - EVERYTHING is optional; nothing here can block reaching Today.
 *   - No role question anywhere.
 *   - Birth date uses the canonical Jalali `CalendarPickerModal`
 *     (TS-ONB-FORM-001); the ISO wire conversion happens at this single
 *     boundary via `shared/calendar` — never typed by the user.
 *   - Gender is deliberately NOT asked: the real backend value set
 *     (PD-11) could not be derived from the repository, so asking here
 *     would mean inventing values. BLOCKED, documented in the report;
 *     the Profile hub keeps the existing (legacy) field for now.
 *   - The backend profile contract requires first_name + last_name.
 *     Without them there is no valid profile to create, so:
 *       «ذخیره و ادامه» with a full name  → creates the profile (real API)
 *       data typed but no full name       → honest inline notice, NO API
 *                                           call, nothing silently discarded
 *                                           until the user chooses
 *       «بعداً ثبت می‌کنم»                → completes onboarding without
 *                                           any write and without any
 *                                           "saved" claim (copy fixed from
 *                                           «بعدن ثبت میکنم», UX-040)
 *   - The draft survives process death while onboarding is active
 *     (TS-ONB-STATE-001) and is cleared on completion, skip and logout.
 *     A draft is NEVER shown as "saved" — only the API write is.
 *   - Exactly one loading indicator: the primary button (TS-ONB-FB-001).
 *   - Failure: classified Persian banner + retry; every value preserved;
 *     never a raw `err.message` (§36).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { IconButton } from "@/src/components/ui/IconButton";
import { Input } from "@/src/components/ui/Input";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import {
  useCreatePatientProfile,
} from "@/src/features/account/hooks";
import {
  clearOnboardingDraft,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from "@/src/features/onboarding/services/onboardingDraft";
import { CalendarPickerModal } from "@/src/features/reminder/components/calendar";
import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import {
  calendarDateToIsoDate,
  formatJalaliDayFa,
  isoDateToCalendarDate,
} from "@/src/shared/calendar/jalaliDate";
import { SalamatError } from "@/src/lib/api";
import { isConnectivityError } from "@/src/features/auth/utils/authErrors";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.CreatePatient">;

/** Classified Persian failure copy — never the raw server message. */
function profileErrorToMessage(err: unknown): string {
  if (err instanceof SalamatError) {
    if (err.isValidationError()) {
      return "اطلاعات وارد شده معتبر نیست. لطفاً نام و نام خانوادگی را بررسی کنید.";
    }
    if (err.isUnauthorized()) {
      return "نشست شما منقضی شده است. لطفاً دوباره وارد شوید.";
    }
    return "ذخیره اطلاعات ناموفق بود — لطفاً دوباره تلاش کنید";
  }
  if (isConnectivityError(err)) {
    return "اتصال به سرور برقرار نیست — دوباره تلاش کنید";
  }
  return "ذخیره اطلاعات ناموفق بود — لطفاً دوباره تلاش کنید";
}

export function CreatePatientProfileScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const user = useAuthStore((s) => s.user);
  const isOnboarding = useAccountStore((s) => s.isOnboarding);
  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  const initializeActivePerson = useAccountStore(
    (s) => s.initializeActivePersonFromSelf,
  );

  const createProfile = useCreatePatientProfile();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nickname, setNickname] = useState("");
  const [dobIso, setDobIso] = useState<string | undefined>(undefined);
  const [dobPickerOpen, setDobPickerOpen] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [needsNameNotice, setNeedsNameNotice] = useState(false);
  const [loadedDraftFor, setLoadedDraftFor] = useState<string | null>(null);
  const draftReady = !isOnboarding || !user || loadedDraftFor === user.user_id;

  // Draft restore: silent, account-scoped, onboarding-only.
  useEffect(() => {
    if (!isOnboarding || !user) return;
    let cancelled = false;
    loadOnboardingDraft(user.user_id).then((draft) => {
      if (cancelled) return;
      if (draft) {
        setNickname(draft.nickname ?? "");
        setFirstName(draft.first_name ?? "");
        setLastName(draft.last_name ?? "");
        setDobIso(draft.date_of_birth);
      }
      setLoadedDraftFor(user.user_id);
    });
    return () => {
      cancelled = true;
    };
  }, [isOnboarding, user]);

  // Draft save on every edit (onboarding only) — best-effort by design.
  useEffect(() => {
    if (!draftReady || !isOnboarding || !user) return;
    void saveOnboardingDraft({
      user_id: user.user_id,
      nickname: nickname.trim() || undefined,
      first_name: firstName.trim() || undefined,
      last_name: lastName.trim() || undefined,
      date_of_birth: dobIso,
    });
  }, [draftReady, isOnboarding, user, firstName, lastName, nickname, dobIso]);

  const dobValue: CalendarDateValue | undefined = dobIso
    ? isoDateToCalendarDate(dobIso)
    : undefined;
  // Persian-digit Jalali presentation — the canonical user-facing rendering.
  const dobFa = formatJalaliDayFa(dobIso);

  const hasAnyEntry =
    firstName.trim() !== "" ||
    lastName.trim() !== "" ||
    nickname.trim() !== "" ||
    dobIso !== undefined;

  /** «بعداً ثبت می‌کنم» — no write, no "saved" claim, draft cleared. */
  const handleSkip = useCallback(async () => {
    await clearOnboardingDraft();
    // Same phase rule as save: the connection question (still mounted inside
    // the onboarding phase) owns the actual completion.
    navigation.navigate(Routes.Account.ConnectOptional);
  }, [navigation]);

  const handleSubmit = async () => {
    setError(null);
    setNeedsNameNotice(false);

    const first = firstName.trim();
    const last = lastName.trim();

    // The backend profile contract requires a full name. Without one there
    // is no valid profile to create — but silently discarding typed data
    // (the old behavior) is a silent failure, so the user is told exactly
    // why nothing was saved, and their input stays on screen.
    if (!first || !last) {
      if (hasAnyEntry) {
        setNeedsNameNotice(true);
      } else {
        await handleSkip();
      }
      return;
    }

    try {
      const profile = await createProfile.mutateAsync({
        first_name: first,
        last_name: last,
        nickname: nickname.trim() || undefined,
        date_of_birth: dobIso,
        preferred_language: "fa",
        timezone: "Asia/Tehran",
      });

      setSelfPatient(profile);
      initializeActivePerson();
      await clearOnboardingDraft();

      if (isOnboarding) {
        // Advance to the optional connection question. The phase switch is
        // NOT triggered here on purpose: completing onboarding now would
        // re-key RootNavigator to main and unmount this stack before the
        // navigation could land. The connection question's own exits
        // («فعلاً نه» / «ادامه») are the single completion point.
        navigation.navigate(Routes.Account.ConnectOptional);
      } else {
        // Hub-driven completion: back to wherever the hub was opened from.
        navigation.goBack();
      }
    } catch (err) {
      setError(profileErrorToMessage(err));
    }
  };

  const isLoading = createProfile.isPending;

  return (
    <Screen scrollable keyboardAvoiding>
      <Header
        title="پروفایل شما"
        showBack={isOnboarding}
        onBackPress={() => navigation.goBack()}
      />

      {error ? (
        <>
          <ErrorBanner
            message={error}
            onDismiss={() => setError(null)}
            actionLabel="تلاش دوباره"
            onAction={handleSubmit}
          />
          <Spacer size={12} />
        </>
      ) : null}

      <AppText variant="bodyMd" color="secondary">
        همه‌ی موارد این صفحه اختیاری است و می‌توانید بعداً از بخش «پروفایل» آن‌ها را کامل کنید.
      </AppText>
      <Spacer size={20} />

      <View style={styles.fields}>
        <Input
          label="دوست دارید سلامت شما را با چه نامی صدا کند؟"
          placeholder="مثلاً: مامان، اکبر، خانم دکتر…"
          value={nickname}
          onChangeText={(v) => {
            setNickname(v);
            if (needsNameNotice) setNeedsNameNotice(false);
          }}
          editable={!isLoading}
          autoCapitalize="none"
          containerStyle={styles.fieldGap}
        />
        <Input
          label="نام (برای ذخیره در پروفایل)"
          placeholder="نام"
          value={firstName}
          onChangeText={(v) => {
            setFirstName(v);
            if (needsNameNotice) setNeedsNameNotice(false);
          }}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />
        <Input
          label="نام خانوادگی (برای ذخیره در پروفایل)"
          placeholder="نام خانوادگی"
          value={lastName}
          onChangeText={(v) => {
            setLastName(v);
            if (needsNameNotice) setNeedsNameNotice(false);
          }}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />

        <View style={styles.fieldGap}>
          <AppText variant="labelMd" color="primary">
            تاریخ تولد
          </AppText>
          <Spacer size={4} />
          <View style={styles.dateRow}>
            <Pressable
              onPress={() => setDobPickerOpen(true)}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel={
                dobFa
                  ? `تاریخ تولد: ${dobFa} — برای تغییر فعال کنید`
                  : "انتخاب تاریخ تولد"
              }
              style={({ pressed }) => [
                styles.dateField,
                pressed && styles.dateFieldPressed,
              ]}
            >
              <AppText variant="bodyMd" color={dobIso ? "primary" : "tertiary"}>
                {dobFa ?? "انتخاب تاریخ"}
              </AppText>
            </Pressable>
            {dobIso ? (
              <IconButton
                icon="X"
                variant="ghost"
                onPress={() => setDobIso(undefined)}
                accessibilityRole="button"
                accessibilityLabel="حذف تاریخ تولد"
              />
            ) : null}
          </View>
        </View>
      </View>

      {needsNameNotice ? (
        <>
          <Spacer size={12} />
          <AppText variant="bodySm" color="warning">
            برای ذخیره در پروفایل، نام و نام خانوادگی لازم است. بدون آن‌ها فقط با «بعداً ثبت می‌کنم» خارج شوید.
          </AppText>
        </>
      ) : null}

      <Spacer size={24} />
      <Button
        title={isLoading ? "در حال ذخیره…" : "ذخیره و ادامه"}
        onPress={handleSubmit}
        loading={isLoading}
        disabled={isLoading || !draftReady}
        fullWidth
        size="lg"
      />
      <Spacer size={8} />
      {isOnboarding ? (
        <Button
          title="بعداً ثبت می‌کنم"
          onPress={() => {
            void handleSkip();
          }}
          disabled={isLoading}
          fullWidth
          variant="outline"
          size="md"
        />
      ) : null}
      <Spacer size={12} />

      <CalendarPickerModal
        visible={dobPickerOpen}
        value={dobValue}
        onCancel={() => setDobPickerOpen(false)}
        onConfirm={(date) => {
          setDobIso(calendarDateToIsoDate(date));
          setDobPickerOpen(false);
        }}
      />
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    fields: {
      flexGrow: 1,
    },
    fieldGap: {
      marginBottom: 10,
    },
    dateRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    dateField: {
      flex: 1,
      minHeight: 52,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      justifyContent: "center",
    },
    dateFieldPressed: {
      borderColor: theme.colors.border.focus,
    },
  });
