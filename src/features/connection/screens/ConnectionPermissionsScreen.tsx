/**
 * ConnectionPermissionsScreen — Phase 2 v3.
 *
 * Patient selects permissions for the new connection request.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Header } from "@/src/components/layout/Header";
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
      <Header
        title="دسترسی‌ها"
        showBack
        onBackPress={() => navigation.goBack()}
      />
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
  });
