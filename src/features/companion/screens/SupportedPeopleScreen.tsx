/**
 * SupportedPeopleScreen — «افرادی که حمایتشان می‌کنم» (spec §5 page 9).
 *
 * Lists the relationships where THIS account is the acceptor (companion).
 * Entering one switches the app into companion mode for that patient
 * (CareContext + the account store's active person, the mechanism the
 * existing recipient flows already read). Ended relationships stay visible,
 * clearly marked, and cannot be entered.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { CompanionStackParamList } from "@/src/navigation/types";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useCareContextStore } from "@/src/features/connection/state/careContextStore";
import type { Connection } from "@/src/features/connection/types/connection.types";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.People">;

export function supportedLabel(connection: Connection): string {
  // The server projects the counterparty's display name onto party-only
  // connection responses (the parties exchanged identity at invitation
  // time). Fall back to a relational label — never invent a name.
  if (connection.counterparty_display_name) {
    return connection.counterparty_display_name;
  }
  return connection.connection_type === "caregiver"
    ? "بیمار تحت پوشش شما"
    : "فرد تحت پوشش شما";
}

export function SupportedPeopleScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);
  const setActivePerson = useAccountStore((s) => s.setActivePerson);
  const enterCompanion = useCareContextStore((s) => s.enterCompanion);

  const connections = useConnections({ type: "caregiver" });
  const mine = (connections.data?.items ?? []).filter(
    (c) => c.acceptor_account_id === myUserId,
  );
  const active = mine.filter((c) => c.status === "active");
  const ended = mine.filter((c) => c.status !== "active");

  const enter = (connection: Connection) => {
    const label = supportedLabel(connection);
    enterCompanion({
      connectionId: connection.id,
      patientId: connection.target_person_id,
      patientLabel: label,
      permissions: connection.permissions,
    });
    setActivePerson({
      id: connection.target_person_id,
      type: "caregiver-managed",
      displayName: label,
      relationship: "caregiver",
      permissions: connection.permissions as unknown as string[],
    });
    navigation.navigate(Routes.Companion.Home);
  };

  return (
    <Screen>
      <MedicationSelectionHeader title="مراقبت از دیگران" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="bodySm" color="secondary" style={styles.intro}>
          افرادی که دعوتشان را پذیرفته‌اید. وارد فضای هر نفر که شوید، بالای
          صفحه همیشه مشخص است که در فضای سلامت او هستید، نه فضای خودتان.
        </AppText>
        {connections.isPending ? (
          <LoadingState message="در حال بارگذاری…" />
        ) : connections.isError ? (
          <ErrorState message="بارگذاری فهرست انجام نشد." onRetry={() => void connections.refetch()} />
        ) : mine.length === 0 ? (
          <EmptyState
            title="هنوز همراه کسی نیستید"
            message="وقتی بیماری شما را دعوت کند و بپذیرید، نام او اینجا می‌آید. کد دعوت را از بخش «شبکهٔ مراقبت» وارد کنید."
          />
        ) : (
          <>
            {active.map((c) => (
              <Pressable key={c.id} style={styles.row} onPress={() => enter(c)}>
                <View style={styles.rowText}>
                  <AppText variant="bodyMd" weight="medium">
                    {supportedLabel(c)}
                  </AppText>
                  <AppText variant="captionSm" color="secondary">
                    {c.permissions.length} مجوز فعال • ورود به فضای سلامت
                  </AppText>
                </View>
              </Pressable>
            ))}
            {ended.length > 0 ? (
              <>
                <AppText variant="headingSm" weight="bold" style={styles.section}>
                  رابطه‌های پایان‌یافته
                </AppText>
                {ended.map((c) => (
                  <View key={c.id} style={[styles.row, styles.rowEnded]}>
                    <AppText variant="bodyMd" color="secondary">
                      {supportedLabel(c)} • پایان‌یافته
                    </AppText>
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[8] },
    intro: { lineHeight: 22 },
    row: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
    rowEnded: { opacity: 0.6 },
    rowText: { gap: theme.spacing[2] },
    section: { marginTop: theme.spacing[16] },
  });
}
