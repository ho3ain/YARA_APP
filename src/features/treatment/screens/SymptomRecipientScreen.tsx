import { colors } from "@/src/constants/colors";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";

import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useAccountStore } from "@/src/app/state/accountStore";
import { CareRecipient, CareRecipientSelector } from "../components/CareRecipientSelector";

function getInitialRecipients(selfPatientName: string | null): CareRecipient[] {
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

export function SymptomRecipientScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<any>();

  const { symptomDetails, newRecipient } = route.params;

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
    if (!newRecipient) return;

    setRecipients((prevRecipients) => {
      const alreadyExists = prevRecipients.some((r) => r.id === newRecipient.id);
      if (alreadyExists) return prevRecipients;
      return [...prevRecipients, newRecipient];
    });

    setSelectedRecipientId(newRecipient.id);
    navigation.setParams({ newRecipient: undefined });
  }, [navigation, newRecipient]);

  const selectedRecipient = recipients.find((r) => r.id === selectedRecipientId);

  const handleAddCareRecipient = () => {
    navigation.navigate(Routes.Treatment.AddCareRecipient, { ...route.params });
  };

  const handleContinue = () => {
    if (!selectedRecipient) return;

    navigation.navigate(Routes.Reminder.Pattern, {
      targetType: "mood",
      symptomDetails: symptomDetails,
      recipientId: selectedRecipient.id,
      recipientName: selectedRecipient.name,
    });
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="بازگشت">
          <AppIcon name="ChevronLeft" size={theme.icons.lg} color={theme.colors.text.primary} />
        </Pressable>
      </View>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.titleSection}>
          <AppText variant="captionMd" weight="medium" style={styles.activityName}>{symptomDetails?.displayName}</AppText>
          <AppText variant="headingMd" weight="bold" style={styles.title}>این پیگیری برای چه کسی است؟</AppText>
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
    header: { height: 56, justifyContent: "center", alignItems: "flex-start", paddingHorizontal: theme.spacing.md },
    backButton: { width: 44, height: 44, borderRadius: theme.radius.full, alignItems: "center", justifyContent: "center" },
    scrollView: { flex: 1 },
    content: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.layout.footerClearance },
    titleSection: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.xl, gap: theme.spacing.xs },
    activityName: { color: theme.colors.text.tertiary, textAlign: "right" },
    title: { color: theme.colors.text.primary, textAlign: "right" },
    footer: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: theme.colors.background.primary, borderTopWidth: 1, borderTopColor: theme.colors.border.secondary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
