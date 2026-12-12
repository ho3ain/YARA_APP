import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useCompanionCustomizationStore } from "@/src/features/connection/state/useCompanionCustomizationStore";
import { medicationAppearanceColor } from "../utils/medicationAppearance";
import { unitForMedicationType } from "../utils/medicationCatalogPresentation";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";
import {
  CareRecipient,
  CareRecipientSelector,
} from "../components/CareRecipientSelector";
import { AddCareRecipientMethodSheet } from "../components/AddCareRecipientMethodSheet";

type MedicationRecipientRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationRecipient
>["route"];

type MedicationRecipientNavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationRecipient
>;

function getInitialRecipients(
  selfPatientName: string | null,
  avatarColor: string,
): CareRecipient[] {
  return [
    {
      id: "me",
      name: selfPatientName || "حساب کاربری",
      avatarColor,
      isMe: true,
    },
  ];
}

export function MedicationRecipientScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<MedicationRecipientNavigationProp>();
  const route = useRoute<MedicationRecipientRouteProp>();

  const { medicationName, newRecipient, patientId } = route.params;

  const selfPatient = useAccountStore((s) => s.selfPatient);
  const activePerson = useAccountStore((s) => s.activePerson);
  const connectionsQuery = useConnections();
  const connections = connectionsQuery.data?.items ?? [];
  const customizationStore = useCompanionCustomizationStore();

  const [addMethodSheetOpen, setAddMethodSheetOpen] = useState(false);

  const [recipients, setRecipients] = useState<CareRecipient[]>(() =>
    getInitialRecipients(selfPatient ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() : null, theme.colors.action.primarySoft),
  );

  // Populate connected care recipients with custom alias and theme color
  useEffect(() => {
    if (connections.length > 0) {
      setRecipients((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const toAdd = connections
          .map((c) => {
            const colorId = customizationStore.getColorId(c.id, c.theme_color || null);
            const boxBg = colorId ? medicationAppearanceColor(theme, colorId) : undefined;
            const aliasName = customizationStore.getAlias(
              c.id,
              c.custom_alias?.trim() || c.counterparty_display_name?.trim() || "همراه",
            );
            return {
              id: c.patient_id || c.counterparty_user_id || c.id,
              connectionId: c.id,
              isConnected: true,
              name: aliasName,
              avatarColor: boxBg ?? theme.colors.action.primarySoft,
              boxBgColor: boxBg,
              isMe: false,
            };
          })
          .filter((r) => !existingIds.has(r.id));
        return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
      });
    }
  }, [connections, customizationStore, theme]);

  const [selectedRecipientId, setSelectedRecipientId] = useState(() => {
    if (patientId) {
      if (patientId === selfPatient?.patient_id) return "me";
      return patientId;
    }
    // The list uses "me", whereas the active self context uses the patient UUID.
    // Preserve a different active person (do not silently redirect their care to self).
    if (!activePerson || activePerson.type === "self" || activePerson.id === selfPatient?.patient_id) return "me";
    return activePerson.id;
  });

  const [consumedRecipient, setConsumedRecipient] = useState<typeof newRecipient>(undefined);
  if (newRecipient && consumedRecipient !== newRecipient) {
    setConsumedRecipient(newRecipient);
    setRecipients((previous) => previous.some((recipient) => recipient.id === newRecipient.id) ? previous : [...previous, newRecipient]);
    setSelectedRecipientId(newRecipient.id);
  }
  useEffect(() => {
    if (newRecipient) navigation.setParams({ newRecipient: undefined });
  }, [navigation, newRecipient]);

  const selfName = selfPatient ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() : "";
  // Hydration/profile updates must be reflected without resetting a selection.
  const visibleRecipients = recipients.map((recipient) => recipient.isMe
    ? { ...recipient, name: selfName || "حساب کاربری" }
    : recipient);
  const selectedRecipient = visibleRecipients.find((recipient) => recipient.id === selectedRecipientId);
  const selfAvatar = selfPatient ? {
    display_name: selfName,
    profile_picture_url: selfPatient.profile_picture_url ?? null,
    avatar_color: selfPatient.avatar_color ?? null,
    avatar_icon: selfPatient.avatar_icon ?? null,
    is_self: true,
  } : null;

  const handleAddLocalCareRecipient = () => {
    navigation.navigate(Routes.Treatment.AddCareRecipient, {
      medicationId: route.params.medicationId,
      medicationName: route.params.medicationName,
      medicationType: route.params.medicationType,
      isCustom: route.params.isCustom,
      medicationUnit: route.params.medicationUnit,
      medicationUnitLabel: route.params.medicationUnitLabel,
      medicationDosageForm: route.params.medicationDosageForm,
    });
  };

  const handleConnectCareNetwork = () => {
    navigation.navigate(Routes.CareNetwork.Permissions as any);
  };

  const { startWizard, setRecipient } = useMedicationWizardStore();

  const handleContinue = () => {
    if (!selectedRecipient) {
      return;
    }

    const isCustom = Boolean(
      route.params.isCustom || !route.params.medicationId,
    );

    if (isCustom) {
      startWizard({
        medicationId: undefined,
        medicationName: route.params.medicationName,
        isCustom: true,
      });
      setRecipient({
        patientId: selectedRecipient.isMe ? undefined : selectedRecipient.id,
        name: selectedRecipient.name,
        isSelf: selectedRecipient.isMe ?? false,
      });
      navigation.navigate(Routes.Treatment.SelectMedicationUnit, {
        medicationName: route.params.medicationName,
        isCustom: true,
      });
    } else {
      startWizard({
        medicationId: route.params.medicationId,
        medicationName: route.params.medicationName,
        dosageForm: route.params.medicationDosageForm,
        isCustom: false,
        unitLabel:
          route.params.medicationUnitLabel ??
          unitForMedicationType(route.params.medicationType),
      });
      setRecipient({
        patientId: selectedRecipient.isMe ? undefined : selectedRecipient.id,
        name: selectedRecipient.name,
        isSelf: selectedRecipient.isMe ?? false,
      });
      navigation.navigate(Routes.Reminder.Frequency);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>

      <MedicationSelectionHeader title="انتخاب دریافت کننده" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleSection}>
          <AppText
            variant="captionMd"
            weight="medium"
            style={styles.medicationName}
          >
            {medicationName}
          </AppText>

          <AppText variant="headingMd" weight="bold" style={styles.title}>
            این دارو برای چه کسی است؟
          </AppText>
        </View>

        <CareRecipientSelector
          recipients={visibleRecipients}
          selfAvatar={selfAvatar}
          selectedRecipientId={selectedRecipientId}
          onSelectRecipient={setSelectedRecipientId}
          onAddRecipientPress={() => setAddMethodSheetOpen(true)}
        />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="ادامه"
          onPress={handleContinue}
          disabled={!selectedRecipient}
          fullWidth
        />
        <MedicationWizardProgress step={1} />
      </View>

      {/* Recipient addition method picker sheet (Local vs Online Care Network) */}
      <AddCareRecipientMethodSheet
        visible={addMethodSheetOpen}
        onClose={() => setAddMethodSheetOpen(false)}
        onSelectLocal={handleAddLocalCareRecipient}
        onSelectConnect={handleConnectCareNetwork}
      />
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({

    scrollView: {
      flex: 1,
    },

    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.layout.footerClearance,
    },

    titleSection: {
      marginTop: theme.spacing.lg,
      marginBottom: theme.spacing.xl,
      gap: theme.spacing.xs,
    },

    medicationName: {
      color: theme.colors.text.tertiary,
      textAlign: "right",
    },

    title: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },

    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: theme.borders.thin,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.md : theme.spacing.sm,
    },

  });
