/**
 * CreatePatientProfileScreen — Phase 2 v3.
 *
 * Form to create the Self Patient profile after first login.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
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
import { Routes } from "@/src/navigation";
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

  const handleSubmit = async () => {
    setError(null);
    if (!firstName.trim() || !lastName.trim()) {
      setError("نام و نام خانوادگی الزامی است");
      return;
    }

    try {
      const profile = await createProfile.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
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
      // Navigate back to Root which will re-evaluate and go to Main
      navigation.getParent()?.navigate(Routes.Root.Main);
    } catch (err) {
      const message =
        err instanceof SalamatError ? err.message : "خطا در ایجاد پروفایل";
      setError(message);
    }
  };

  const isLoading = createProfile.isPending;

  return (
    <Screen scrollable>
      <Header title="پروفایل شما" showBack onBackPress={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {error ? <ErrorBanner message={error} /> : null}

        <AppText variant="bodyMd" color="secondary">
          لطفاً اطلاعات زیر را وارد کنید. این اطلاعات برای ارائه خدمات بهتر استفاده می‌شود.
        </AppText>

        <Spacer size={24} />

        <Input
          label="نام *"
          placeholder="نام"
          value={firstName}
          onChangeText={setFirstName}
          editable={!isLoading}
        />

        <Input
          label="نام خانوادگی *"
          placeholder="نام خانوادگی"
          value={lastName}
          onChangeText={setLastName}
          editable={!isLoading}
        />

        <Input
          label="نام مستعار (اختیاری)"
          placeholder="نام مستعار"
          value={nickname}
          onChangeText={setNickname}
          editable={!isLoading}
        />

        <Input
          label="تاریخ تولد (اختیاری)"
          placeholder="YYYY-MM-DD"
          value={dateOfBirth}
          onChangeText={setDateOfBirth}
          editable={!isLoading}
        />

        <Input
          label="جنسیت (اختیاری)"
          placeholder="مثال: مرد / زن / سایر"
          value={gender}
          onChangeText={setGender}
          editable={!isLoading}
        />

        <Spacer size={32} />

        <Button
          title={isLoading ? "در حال ذخیره..." : "ذخیره و ادامه"}
          onPress={handleSubmit}
          loading={isLoading}
          disabled={isLoading}
          fullWidth
          size="lg"
        />
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (_theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: 24,
      paddingBottom: 64,
    },
  });
