import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { CareAvatarId, CareColorId } from "../avatar/careAvatar";
import { CareAvatarIllustration } from "../components/CareAvatarIllustration";
import { CareAvatarPickerSheet } from "../components/CareAvatarPickerSheet";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";
import { useLocalCareRecipientsStore } from "../state/localCareRecipientsStore";

type Nav = NativeStackNavigationProp<TreatmentStackParamList>;
type Route = RouteProp<TreatmentStackParamList, typeof Routes.Treatment.AddCareRecipient>;

export function AddCareRecipientScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const [nickname, setNickname] = useState("");
  const [persona, setPersona] = useState<CareAvatarId>("woman");
  const [color, setColor] = useState<CareColorId>("mint");
  const [pickerVisible, setPickerVisible] = useState(true);

  const handleContinue = () => {
    const name = nickname.trim();
    if (!name) return;
    // Existing wizard-only recipient; no server profile is created by this step.
    const newRecipient = {
      id: `care-recipient-${Date.now()}`,
      name, subtitle: "فرد تحت مراقبت", avatarColor: theme.colors.avatar[color],
      avatarIconName: "User" as const, avatarPersona: persona, isMe: false,
    };
    // FEAT-002 R-03: persist the device-local person so recipient lists
    // outside this wizard (e.g. the Progress report) can offer them later.
    // Display facts only — never uploaded; no server profile is created.
    void useLocalCareRecipientsStore.getState().addRecipient({
      id: newRecipient.id,
      name: newRecipient.name,
      subtitle: newRecipient.subtitle,
      avatarPersona: newRecipient.avatarPersona,
      avatarColor: color,
    });
    if (route.params?.returnFlow === "measurement") {
      navigation.navigate(Routes.Treatment.MeasurementRecipient, { measurementDetails: route.params.measurementDetails, newRecipient });
      return;
    }
    if (route.params?.returnFlow === "activity") {
      navigation.navigate(Routes.Treatment.ActivityRecipient, { activityDetails: route.params.activityDetails, newRecipient });
      return;
    }
    if (route.params?.returnFlow === "mood") {
      navigation.navigate(Routes.Treatment.SymptomRecipient, { symptomDetails: route.params.symptomDetails, newRecipient });
      return;
    }
    if (route.params?.returnFlow === "booking") {
      navigation.navigate(Routes.Consultation.Booking as any, {
        ...(route.params?.bookingParams || {}),
        newRecipient,
      });
      return;
    }
    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId: route.params?.medicationId, medicationName: route.params?.medicationName ?? "",
      medicationType: route.params?.medicationType, isCustom: route.params?.isCustom ?? false,
      medicationUnit: route.params?.medicationUnit, medicationUnitLabel: route.params?.medicationUnitLabel,
      medicationDosageForm: route.params?.medicationDosageForm,
      newRecipient,
    });
  };
  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <MedicationSelectionHeader title="افزودن فرد تحت مراقبت" onBack={() => navigation.goBack()} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => setPickerVisible(true)} accessibilityRole="button" accessibilityLabel="انتخاب آواتار"
          style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.avatar[color] }]}>
            <CareAvatarIllustration persona={persona} size={theme.spacing[64]} />
          </View>
          <View style={styles.editBadge}><AppIcon name="Pencil" size={theme.icons.sm} color={theme.colors.text.inverse} /></View>
        </Pressable>
        <AppText variant="bodyMd" color="secondary" align="center" style={styles.description}>
          برای فردی که از او مراقبت می‌کنید، یک آواتار و نام انتخاب کنید.
        </AppText>
        <Input label="نام مستعار" accessibilityLabel="نام مستعار" value={nickname} onChangeText={setNickname}
          placeholder="مثلاً مادر" autoCorrect={false} returnKeyType="done" maxLength={100}
          containerStyle={styles.input} labelStyle={styles.inputText} inputStyle={styles.inputText} />
      </ScrollView>
      <View style={styles.footer}><Button title="ادامه" size="lg" fullWidth onPress={handleContinue} disabled={!nickname.trim()} /></View>
      <CareAvatarPickerSheet visible={pickerVisible} onClose={() => setPickerVisible(false)} persona={persona} color={color} onPersona={setPersona} onColor={setColor} />
    </Screen>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: { flex: 1 },
    body: { alignItems: "center", paddingHorizontal: theme.spacing.xxl, paddingTop: theme.spacing["4xl"], paddingBottom: theme.spacing.xl },
    avatarButton: { position: "relative" },
    avatar: { width: theme.spacing[64] + theme.spacing[32], height: theme.spacing[64] + theme.spacing[32], borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    editBadge: { position: "absolute", right: 0, bottom: 0, width: theme.spacing.xxl, height: theme.spacing.xxl, borderRadius: theme.radius.pill, backgroundColor: theme.colors.action.primary, alignItems: "center", justifyContent: "center", borderWidth: theme.borders.medium, borderColor: theme.colors.background.primary },
    description: { marginTop: theme.spacing.xl, maxWidth: theme.layout.contentMaxWidth },
    input: { width: "100%", marginTop: theme.spacing[32] },
    inputText: { textAlign: "right" },
    footer: { paddingHorizontal: theme.spacing.xxl, paddingTop: theme.spacing.md, paddingBottom: theme.spacing.lg },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
