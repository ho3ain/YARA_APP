import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useCompanionCustomizationStore } from "@/src/features/connection/state/useCompanionCustomizationStore";
import { medicationAppearanceColor } from "../utils/medicationAppearance";
import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { CareRecipientSelector, type CareRecipient } from "./CareRecipientSelector";
import { MedicationSelectionHeader } from "./MedicationSelectionHeader";
import { AddCareRecipientMethodSheet } from "./AddCareRecipientMethodSheet";

import { COMPREHENSIVE_MEASUREMENT_UNITS } from "./MeasurementUnitPickerSheet";

type Flow = "measurement" | "activity" | "mood";
const labels: Record<Flow, string> = { measurement: "این اندازه‌گیری برای چه کسی است؟", activity: "این فعالیت برای چه کسی است؟", mood: "این پیگیری برای چه کسی است؟" };
const keys = { measurement: "measurementDetails", activity: "activityDetails", mood: "symptomDetails" } as const;

/** Same self selection, avatar, header and footer as the medication recipient step. */
export function ReminderRecipientScreen({ flow }: { flow: Flow }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const route = useRoute<any>();
  const details = route.params?.[keys[flow]];
  const newRecipient: CareRecipient | undefined = route.params?.newRecipient;
  const patientId: string | undefined = route.params?.patientId;
  const selfPatient = useAccountStore(s => s.selfPatient);
  const activePerson = useAccountStore(s => s.activePerson);
  const connectionsQuery = useConnections();
  const connections = connectionsQuery.data?.items ?? [];
  const customizationStore = useCompanionCustomizationStore();

  const [addMethodSheetOpen, setAddMethodSheetOpen] = useState(false);

  const selfName = selfPatient ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() : "";
  const [recipients, setRecipients] = useState<CareRecipient[]>(() => [{ id: "me", name: selfName || "حساب کاربری", avatarColor: theme.colors.action.primarySoft, isMe: true }]);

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

  const [selectedId, setSelectedId] = useState(() => {
    if (patientId) {
      if (patientId === selfPatient?.patient_id) return "me";
      return patientId;
    }
    if (!activePerson || activePerson.type === "self" || activePerson.id === selfPatient?.patient_id) return "me";
    return activePerson.id;
  });
  const [lastReturnedId, setLastReturnedId] = useState<string | undefined>();
  // A route update is an input to this screen, not an external subscription.
  if (newRecipient && newRecipient.id !== lastReturnedId) {
    setLastReturnedId(newRecipient.id);
    setRecipients(previous => previous.some(r => r.id === newRecipient.id) ? previous : [...previous, newRecipient]);
    setSelectedId(newRecipient.id);
  }
  const visibleRecipients = recipients.map(r => r.isMe ? { ...r, name: selfName || "حساب کاربری" } : r);
  const selected = visibleRecipients.find(r => r.id === selectedId);
  const localOnlyRecipient = Boolean(selected && !selected.isMe && selected.id.startsWith("care-recipient-"));
  const selfAvatar = selfPatient ? { display_name: selfName, profile_picture_url: selfPatient.profile_picture_url ?? null, avatar_color: selfPatient.avatar_color ?? null, avatar_icon: selfPatient.avatar_icon ?? null, is_self: true } : null;

  const handleAddLocalCareRecipient = () => {
    navigation.navigate(Routes.Treatment.AddCareRecipient, { returnFlow: flow, [keys[flow]]: details });
  };

  const handleConnectCareNetwork = () => {
    navigation.navigate(Routes.CareNetwork.Permissions as any);
  };

  const next = () => {
    if (!selected || localOnlyRecipient) return;

    if (flow === "measurement") {
      if (details?.needsConfiguration) {
        navigation.navigate(Routes.Treatment.MeasurementConfiguration, {
          isCustom: true,
          displayName: details.displayName,
          defaultUnitCode: details.unitCode || "%",
          allowedUnitCodes: details.allowedUnitCodes || COMPREHENSIVE_MEASUREMENT_UNITS.map(u => u.code),
          supportsGoal: false,
          valueType: "single",
          recipientId: selected.id,
          recipientName: selected.name,
        });
        return;
      }
      navigation.navigate(Routes.Reminder.Pattern, {
        targetType: "measurement",
        measurementDetails: details,
        recipientId: selected.id,
        recipientName: selected.name,
      });
      return;
    }

    navigation.navigate(Routes.Reminder.Pattern, { targetType: flow, [keys[flow]]: details, recipientId: selected.id, recipientName: selected.name });
  };
  return <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
    <MedicationSelectionHeader title="انتخاب دریافت کننده" onBack={() => navigation.goBack()} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleSection}><AppText variant="captionMd" weight="medium" style={styles.name}>{details?.displayName}</AppText><AppText variant="headingMd" weight="bold" style={styles.title}>{labels[flow]}</AppText></View>
      <CareRecipientSelector
        recipients={visibleRecipients}
        selfAvatar={selfAvatar}
        selectedRecipientId={selectedId}
        onSelectRecipient={setSelectedId}
        onAddRecipientPress={() => setAddMethodSheetOpen(true)}
      />
      {localOnlyRecipient ? <AppText variant="bodySm" color="secondary" align="right">این فرد فقط در این دستگاه ساخته شده و هنوز حساب قابل ثبت در سرور ندارد. برای ادامه حساب خودتان را انتخاب کنید.</AppText> : null}
    </ScrollView>
    <View style={styles.footer}><Button title="ادامه" onPress={next} disabled={!selected || localOnlyRecipient} fullWidth /><MedicationWizardProgress step={1} total={3} label="پیشرفت ثبت یادآور" /></View>

    {/* Recipient addition method picker sheet (Local vs Online Care Network) */}
    <AddCareRecipientMethodSheet
      visible={addMethodSheetOpen}
      onClose={() => setAddMethodSheetOpen(false)}
      onSelectLocal={handleAddLocalCareRecipient}
      onSelectConnect={handleConnectCareNetwork}
    />
  </Screen>;
}
  return <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
    <MedicationSelectionHeader title="انتخاب دریافت کننده" onBack={() => navigation.goBack()} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleSection}><AppText variant="captionMd" weight="medium" style={styles.name}>{details?.displayName}</AppText><AppText variant="headingMd" weight="bold" style={styles.title}>{labels[flow]}</AppText></View>
      <CareRecipientSelector recipients={visibleRecipients} selfAvatar={selfAvatar} selectedRecipientId={selectedId} onSelectRecipient={setSelectedId} onAddRecipientPress={add} />
      {localOnlyRecipient ? <AppText variant="bodySm" color="secondary" align="right">این فرد فقط در این دستگاه ساخته شده و هنوز حساب قابل ثبت در سرور ندارد. برای ادامه حساب خودتان را انتخاب کنید.</AppText> : null}
    </ScrollView>
    <View style={styles.footer}><Button title="ادامه" onPress={next} disabled={!selected || localOnlyRecipient} fullWidth /><MedicationWizardProgress step={1} total={3} label="پیشرفت ثبت یادآور" /></View>
  </Screen>;
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  scroll: { flex: 1 }, content: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.layout.footerClearance },
  titleSection: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.xl, gap: theme.spacing.xs }, name: { color: theme.colors.text.tertiary, textAlign: "right" }, title: { color: theme.colors.text.primary, textAlign: "right" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.background.primary,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border.secondary,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xs,
    paddingBottom: Platform.OS === "ios" ? theme.spacing.sm : 6,
  },
}); }
