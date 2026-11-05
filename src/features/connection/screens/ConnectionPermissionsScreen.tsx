/**
 * ConnectionPermissionsScreen — Phase 2 v3.
 *
 * Patient selects permissions for the new connection request.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { PermissionChecklist } from "../components/PermissionChecklist";
import { useCreateConnectionRequest } from "../hooks/useConnections";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import {
  DEFAULT_CONNECTION_PERMISSIONS,
  type ConnectionPermission,
} from "../constants/connectionTypes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Permissions">;

export function ConnectionPermissionsScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const createRequest = useCreateConnectionRequest();

  const [permissions, setPermissions] = useState<ConnectionPermission[]>(
    DEFAULT_CONNECTION_PERMISSIONS,
  );
  // Spec §10.3 — relationship validity. Security and the patient's control
  // are never paywalled; duration is simply how long this grant lasts
  // unless the patient ends it sooner.
  const [durationDays, setDurationDays] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    if (permissions.length === 0) {
      setError("حداقل یک دسترسی باید انتخاب شود");
      return;
    }
    try {
      const result = await createRequest.mutateAsync({
        connection_type: "caregiver",
        target_type: "patient",
        requested_permissions: permissions,
        duration_days: durationDays,
      });
      navigation.replace(Routes.CareNetwork.Code, {
        connectionRequestId: result.id,
        code: result.code,
        qrRef: result.qr_ref,
        expiresAt: result.expires_at,
      });
    } catch (err: unknown) {
      setError(
        connectionErrorToMessage(err, "خطا در ایجاد درخواست اتصال. لطفاً دوباره تلاش کنید."),
      );
    }
  };

  return (
    <Screen scrollable>
      <MedicationSelectionHeader title="دسترسی‌ها" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <AppText variant="bodyMd" color="secondary">
          دسترسی‌هایی که می‌خواهید به مراقب خود بدهید را انتخاب کنید.
        </AppText>

        <Spacer size={16} />

        <View style={styles.list}>
          <PermissionChecklist
            selected={permissions}
            onChange={setPermissions}
            disabled={createRequest.isPending}
          />
        </View>

        <Spacer size={24} />

        <AppText variant="bodyMd" weight="medium">
          مدت اعتبار این رابطه
        </AppText>
        <AppText variant="bodySm" color="secondary">
          هر وقت بخواهید می‌توانید زودتر پایانش دهید؛ مدت اعتبار فقط یک سقف
          خودکار است.
        </AppText>
        <Spacer size={8} />
        <View style={styles.durationRow}>
          {[
            { days: undefined, label: "بدون انقضا" },
            { days: 30, label: "۳۰ روز" },
            { days: 90, label: "۹۰ روز" },
            { days: 180, label: "۱۸۰ روز" },
            { days: 365, label: "یک سال" },
          ].map((o) => (
            <Pressable
              key={o.label}
              style={[
                styles.durationChip,
                durationDays === o.days && styles.durationChipActive,
              ]}
              onPress={() => setDurationDays(o.days)}
            >
              <AppText
                variant="bodySm"
                color={durationDays === o.days ? "inverse" : "primary"}
              >
                {o.label}
              </AppText>
            </Pressable>
          ))}
        </View>

        <Spacer size={32} />

        <Button
          title={createRequest.isPending ? "در حال ایجاد..." : "ایجاد کد اتصال"}
          onPress={handleCreate}
          loading={createRequest.isPending}
          disabled={createRequest.isPending}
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
      padding: theme.spacing.lg,
    },
    list: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    durationRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    durationChip: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    durationChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
  });
