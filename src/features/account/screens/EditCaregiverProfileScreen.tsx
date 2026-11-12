/**
 * EditCaregiverProfileScreen — Phase 2 v3.
 *
 * Edit existing Caregiver profile.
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
  useCaregiverProfile,
  useUpdateCaregiverProfile,
} from "@/src/features/account/hooks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AccountStackParamList } from "@/src/navigation/types";
import { describeApiError } from "@/src/lib/api/errorMessages";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.EditCaregiver">;

export function EditCaregiverProfileScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const { data: profile, isLoading: profileLoading } = useCaregiverProfile();
  const updateProfile = useUpdateCaregiverProfile();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [loadedProfile, setLoadedProfile] = useState<typeof profile>(undefined);
  if (profile && profile !== loadedProfile) {
      setLoadedProfile(profile);
      setFirstName(profile.first_name);
      setLastName(profile.last_name);
      setRelationship(profile.relationship_to_patient || "");
  }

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
      navigation.goBack();
    } catch (err) {
      const message = describeApiError(err, "خطا در به‌روزرسانی");
      setError(message);
    }
  };

  const isLoading = updateProfile.isPending;

  return (
    <Screen scrollable>
      <Header
        title="ویرایش پروفایل مراقب"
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
          value={firstName}
          onChangeText={setFirstName}
          editable={!isLoading && !profileLoading}
        />

        <Input
          label="نام خانوادگی *"
          value={lastName}
          onChangeText={setLastName}
          editable={!isLoading && !profileLoading}
        />

        <Input
          label="نسبت"
          value={relationship}
          onChangeText={setRelationship}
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
