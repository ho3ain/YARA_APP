import { colors } from "@/src/constants/colors";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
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
import {
  CareRecipient,
  CareRecipientSelector,
} from "../components/CareRecipientSelector";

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
): CareRecipient[] {
  // V1: only Self is available.
  // V1.1+: This will be replaced with useConnections() data.
  return [
    {
      id: "me",
      name: selfPatientName || "من",
      subtitle: "من",
      initials: selfPatientName?.charAt(0) || "م",
      avatarColor: colors.category.blue,
      isMe: true,
    },
  ];
}

export function MedicationRecipientScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<MedicationRecipientNavigationProp>();
  const route = useRoute<MedicationRecipientRouteProp>();

  const { medicationName, newRecipient } = route.params;

  const selfPatient = useAccountStore((s) => s.selfPatient);
  const activePerson = useAccountStore((s) => s.activePerson);

  const [recipients, setRecipients] = useState<CareRecipient[]>(() =>
    getInitialRecipients(selfPatient ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() : null),
  );

  const [selectedRecipientId, setSelectedRecipientId] = useState(() => {
    const initial = getInitialRecipients(selfPatient ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() : null);
    return activePerson?.id || initial[0]?.id || "";
  });

  useEffect(() => {
    if (!newRecipient) {
      return;
    }

    setRecipients((prevRecipients) => {
      const alreadyExists = prevRecipients.some(
        (recipient) => recipient.id === newRecipient.id,
      );

      if (alreadyExists) {
        return prevRecipients;
      }

      return [...prevRecipients, newRecipient];
    });

    setSelectedRecipientId(newRecipient.id);

    navigation.setParams({
      newRecipient: undefined,
    });
  }, [navigation, newRecipient]);

  const selectedRecipient = recipients.find(
    (recipient) => recipient.id === selectedRecipientId,
  );

  const handleAddCareRecipient = () => {
    navigation.navigate(Routes.Treatment.AddCareRecipient, {
      medicationId: route.params.medicationId,
      medicationName: route.params.medicationName,
      medicationType: route.params.medicationType,
      isCustom: route.params.isCustom,
      medicationUnit: route.params.medicationUnit,
      medicationUnitLabel: route.params.medicationUnitLabel,
    });
  };

  const { startWizard, setRecipient } = useMedicationWizardStore();

  const handleContinue = () => {
    if (!selectedRecipient) {
      return;
    }

    // Enter the 7-step medication wizard. The draft store keeps everything
    // (state survives back-nav and the caregiver round-trip by construction).
    startWizard({
      medicationId: route.params.medicationId,
      medicationName: route.params.medicationName,
      isCustom: route.params.medicationId === undefined, // Using undefined as isCustom indicator from SelectMedication
      unitLabel: route.params.medicationUnitLabel,
    });
    setRecipient({
      patientId: selectedRecipient.isMe ? undefined : selectedRecipient.id,
      name: selectedRecipient.name,
      isSelf: selectedRecipient.isMe ?? false,
    });

    navigation.navigate(Routes.Reminder.Frequency);
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>

      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <AppIcon
            name="ChevronLeft"
            size={theme.icons.lg}
            color={theme.colors.text.primary}
          />
        </Pressable>
      </View>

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
          recipients={recipients}
          selectedRecipientId={selectedRecipientId}
          onSelectRecipient={setSelectedRecipientId}
          onAddRecipientPress={handleAddCareRecipient}
        />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="ادامه"
          onPress={handleContinue}
          disabled={!selectedRecipient}
          fullWidth
        />
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({

    header: {
      height: 56,
      justifyContent: "center",
      alignItems: "flex-start",
      paddingHorizontal: theme.spacing.md,
    },

    backButton: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },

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
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
    },

    pressed: {
      opacity: 0.7,
    },
  });
