/**
 * CreateCaregiverProfileScreen — Phase 2 v3.
 *
 * Form to create the Caregiver profile after first login (caregiver role).
 *
 * ALL fields are optional — mirrors CreatePatientProfileScreen:
 *   - "ذخیره و ادامه" saves the profile when a full name is provided,
 *     otherwise it completes onboarding and moves on.
 *   - "بعدن ثبت میکنم" skips the step entirely (no profile created).
 *
 * Fixed layout (no vertical scrolling); the hint collapses when the
 * keyboard is visible.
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
  useUpdateCaregiverProfile,
  useOnboardingStatus,
} from "@/src/features/account/hooks";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AccountStackParamList } from "@/src/navigation/types";
import { isConnectivityError } from "@/src/features/auth/utils/authErrors";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.CreateCaregiver">;

export function CreateCaregiverProfileScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const setOnboardingCompleted = useAccountStore(
    (s) => s.setOnboardingCompleted,
  );
  const setIsOnboarding = useAccountStore((s) => s.setIsOnboarding);

  const updateProfile = useUpdateCaregiverProfile();
  const updateOnboarding = useOnboardingStatus();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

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

  /** Complete onboarding WITHOUT creating a profile and move to Main. */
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

    // Without a full name there is no valid profile to save → skip path.
    if (!first || !last) {
      await passToMainWithoutProfile();
      return;
    }

    try {
      await updateProfile.mutateAsync({
        first_name: first,
        last_name: last,
        relationship_to_patient: relationship.trim() || undefined,
      });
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
      setError(
        isConnectivityError(err)
          ? "اتصال به سرور برقرار نیست — دوباره تلاش کنید"
          : "ذخیره اطلاعات ناموفق بود — لطفاً دوباره تلاش کنید",
      );
    }
  };

  const isLoading = updateProfile.isPending;

  return (
    <Screen>
      <Header
        title="پروفایل مراقب"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      {error ? <ErrorBanner message={error} /> : null}

      {!keyboardVisible ? (
        <>
          <AppText variant="bodyMd" color="secondary">
            همه‌ی موارد در این صفحه اختیاری است. می‌توانید بعداً از بخش
            «پروفایل» پروفایل خود را کامل کنید.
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
          label="نسبت"
          placeholder="مثال: پسر، دختر، برادر"
          value={relationship}
          onChangeText={setRelationship}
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
        title="بعداً ثبت می‌کنم"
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

const makeStyles = (_theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    fields: {
      flex: 1,
      justifyContent: "flex-start",
    },
    fieldGap: {
      marginBottom: 10,
    },
  });
