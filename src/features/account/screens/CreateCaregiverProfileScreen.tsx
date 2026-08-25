/**
 * CreateCaregiverProfileScreen — Phase 2 v3.
 *
 * Form to create the Caregiver profile after first login (caregiver role).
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
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import {
  useUpdateCaregiverProfile,
  useOnboardingStatus,
} from "@/src/features/account/hooks";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { SalamatError } from "@/src/lib/api/errors";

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

  const handleSubmit = async () => {
    setError(null);
    if (!firstName.trim() || !lastName.trim()) {
      setError("نام و نام خانوادگی الزامی است");
      return;
    }
    try {
      await updateProfile.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        relationship_to_patient: relationship.trim() || undefined,
      });
      setOnboardingCompleted(true);
      try {
        await updateOnboarding.mutateAsync({ step: 1, completed: true });
      } catch {
        // Non-fatal
      }
      setIsOnboarding(false);
      navigation.getParent()?.navigate(Routes.Root.Main);
    } catch (err) {
      const message =
        err instanceof SalamatError ? err.message : "خطا در ایجاد پروفایل";
      setError(message);
    }
  };

  const isLoading = updateProfile.isPending;

  return (
    <Screen scrollable>
      <Header
        title="پروفایل مراقب"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {error ? <ErrorBanner message={error} /> : null}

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
          label="نسبت (اختیاری)"
          placeholder="مثال: پسر، دختر، برادر"
          value={relationship}
          onChangeText={setRelationship}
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
