/**
 * EditPatientProfileScreen — Phase 2 v3.
 *
 * Edit existing Self Patient profile.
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
  usePatientProfile,
  useUpdatePatientProfile,
} from "@/src/features/account/hooks";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AccountStackParamList } from "@/src/navigation/types";
import { describeApiError } from "@/src/lib/api/errorMessages";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.EditPatient">;

export function EditPatientProfileScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  const initializeActivePerson = useAccountStore(
    (s) => s.initializeActivePersonFromSelf,
  );

  const { data: profile, isLoading: profileLoading } = usePatientProfile();
  const updateProfile = useUpdatePatientProfile();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nickname, setNickname] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [loadedProfile, setLoadedProfile] = useState<typeof profile>(undefined);
  if (profile && profile !== loadedProfile) {
      setLoadedProfile(profile);
      setFirstName(profile.first_name);
      setLastName(profile.last_name);
      setNickname(profile.nickname || "");
      setDateOfBirth(profile.date_of_birth || "");
      setGender(profile.gender || "");
  }

  const handleSubmit = async () => {
    setError(null);
    if (!firstName.trim() || !lastName.trim()) {
      setError("نام و نام خانوادگی الزامی است");
      return;
    }
    try {
      const updated = await updateProfile.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        nickname: nickname.trim() || undefined,
        date_of_birth: dateOfBirth.trim() || undefined,
        gender: gender.trim() || undefined,
      });
      setSelfPatient(updated);
      initializeActivePerson();
      navigation.goBack();
    } catch (err) {
      const message = describeApiError(err, "خطا در به‌روزرسانی پروفایل");
      setError(message);
    }
  };

  const isLoading = updateProfile.isPending;

  return (
    <Screen scrollable>
      <Header
        title="ویرایش پروفایل"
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
          editable={!isLoading && !profileLoading}
        />

        <Input
          label="نام خانوادگی *"
          placeholder="نام خانوادگی"
          value={lastName}
          onChangeText={setLastName}
          editable={!isLoading && !profileLoading}
        />

        <Input
          label="نام مستعار"
          placeholder="نام مستعار"
          value={nickname}
          onChangeText={setNickname}
          editable={!isLoading && !profileLoading}
        />

        <Input
          label="تاریخ تولد"
          placeholder="سال-ماه-روز"
          value={dateOfBirth}
          onChangeText={setDateOfBirth}
          editable={!isLoading && !profileLoading}
        />

        <Input
          label="جنسیت"
          placeholder="مثال: مرد / زن / سایر"
          value={gender}
          onChangeText={setGender}
          editable={!isLoading && !profileLoading}
        />

        <Spacer size={32} />

        <Button
          title={isLoading ? "در حال ذخیره..." : "ذخیره"}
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

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.xxl,
      paddingBottom: theme.spacing["6xl"],
    },
  });
