/**
 * CreatePatientProfileScreen — Phase 2 v3.
 *
 * Form to create the Self Patient profile after first login.
 *
 * ALL fields are optional:
 *   - "ذخیره و ادامه" creates the profile when a full name is provided,
 *     otherwise it completes onboarding and moves on (profile can be
 *     completed later from Account → "تکمیل پروفایل").
 *   - "بعدن ثبت میکنم" always skips: onboarding is marked completed and
 *     the app goes straight to Main without creating a profile.
 *
 * The layout is fixed (no vertical scrolling) — when the keyboard shows,
 * the hint text collapses to keep the form visible.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import {
  useCreatePatientProfile,
  useOnboardingStatus,
} from "@/src/features/account/hooks";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AccountStackParamList } from "@/src/navigation/types";
import { SalamatError } from "@/src/lib/api/errors";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.CreatePatient">;

export function CreatePatientProfileScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  const initializeActivePerson = useAccountStore(
    (s) => s.initializeActivePersonFromSelf,
  );
  const setOnboardingCompleted = useAccountStore(
    (s) => s.setOnboardingCompleted,
  );
  const setIsOnboarding = useAccountStore((s) => s.setIsOnboarding);

  const createProfile = useCreatePatientProfile();
  const updateOnboarding = useOnboardingStatus();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nickname, setNickname] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Collapse the hint while typing so the fixed layout never needs to scroll.
  useEffect(() => {
    const show = () => setKeyboardVisible(true);
    const hide = () => setKeyboardVisible(false);
    const willShow = Keyboard.addListener("keyboardWillShow", show);
    const willHide = Keyboard.addListener("keyboardWillHide", hide);
    const didShow = Keyboard.addListener("keyboardDidShow", show);
    const didHide = Keyboard.addListener("keyboardDidHide", hide);
    return () => {
      willShow.remove();
      willHide.remove();
      didShow.remove();
      didHide.remove();
    };
  }, []);

  /**
   * Complete onboarding WITHOUT creating a profile and move to Main.
   * (PATCH onboarding-status is best-effort — the local store drives the flow.)
   */
  const passToMainWithoutProfile = async () => {
    try {
      await updateOnboarding.mutateAsync({ step: 1, completed: true });
    } catch {
      // Non-fatal
    }
    //
    // PHASE NAVIGATION IS STORE-DRIVEN — do NOT navigate manually here.
    // `Root.Main` is not mounted while the onboarding phase is active, so a
    // manual navigate(Routes.Root.Main) would be unhandled ("was not handled
    // by any navigator"). Flipping the store flags below makes RootNavigator
    // re-key to the "main" phase and mount Main automatically.
    //
    setOnboardingCompleted(true);
    setIsOnboarding(false);
  };

  /** "بعدن ثبت میکنم" — pass this step now, complete the profile later. */
  const handleSkip = async () => {
    await passToMainWithoutProfile();
  };

  const handleSubmit = async () => {
    setError(null);

    const first = firstName.trim();
    const last = lastName.trim();

    // The backend profile contract requires a full name. Without one there is
    // no valid profile to create → behave exactly like the skip button.
    if (!first || !last) {
      await passToMainWithoutProfile();
      return;
    }

    try {
      const profile = await createProfile.mutateAsync({
        first_name: first,
        last_name: last,
        nickname: nickname.trim() || undefined,
        date_of_birth: dateOfBirth.trim() || undefined,
        gender: gender.trim() || undefined,
        preferred_language: "fa",
        timezone: "Asia/Tehran",
      });

      setSelfPatient(profile);
      initializeActivePerson();
      setOnboardingCompleted(true);

      try {
        await updateOnboarding.mutateAsync({ step: 1, completed: true });
      } catch {
        // Non-fatal
      }

      setIsOnboarding(false);
      // No manual navigation: the phase switch above (store-driven) makes
      // RootNavigator mount Main automatically.
    } catch (err) {
      const message =
        err instanceof SalamatError ? err.message : "خطا در ایجاد پروفایل";
      setError(message);
    }
  };

  const isLoading = createProfile.isPending;

  return (
    <Screen>
      <Header title="پروفایل شما" showBack onBackPress={() => navigation.goBack()} />

      {error ? <ErrorBanner message={error} /> : null}

      {!keyboardVisible ? (
        <>
          <AppText variant="bodyMd" color="secondary">
            همه‌ی موارد در این صفحه اختیاری است. می‌توانید بعداً از بخش
            «حساب کاربری» پروفایل خود را کامل کنید.
          </AppText>
          <Spacer size={12} />
        </>
      ) : null}

      <View style={styles.fields}>
        <Input
          label="نام"
          placeholder="نام"
          value={firstName}
          onChangeText={setFirstName}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />
        <Input
          label="نام خانوادگی"
          placeholder="نام خانوادگی"
          value={lastName}
          onChangeText={setLastName}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />
        <Input
          label="نام مستعار"
          placeholder="نام مستعار"
          value={nickname}
          onChangeText={setNickname}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />
        <Input
          label="تاریخ تولد"
          placeholder="YYYY-MM-DD"
          value={dateOfBirth}
          onChangeText={setDateOfBirth}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />
        <Input
          label="جنسیت"
          placeholder="مثال: مرد / زن / سایر"
          value={gender}
          onChangeText={setGender}
          editable={!isLoading}
          containerStyle={styles.fieldGap}
        />
      </View>

      <Button
        title={isLoading ? "در حال ذخیره..." : "ذخیره و ادامه"}
        onPress={handleSubmit}
        loading={isLoading}
        disabled={isLoading}
        fullWidth
        size="lg"
      />
      <Spacer size={8} />
      <Button
        title="بعدن ثبت میکنم"
        onPress={handleSkip}
        disabled={isLoading}
        fullWidth
        variant="outline"
        size="md"
      />
      <Spacer size={12} />
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    fields: {
      flex: 1,
      justifyContent: "flex-start",
    },
    fieldGap: {
      marginBottom: 10,
    },
  });
