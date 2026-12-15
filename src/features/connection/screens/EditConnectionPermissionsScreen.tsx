/**
 * EditConnectionPermissionsScreen — Phase 2 v3.
 *
 * Edit permissions of an existing connection.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { PermissionChecklist } from "../components/PermissionChecklist";
import { useConnection, useUpdateConnectionPermissions } from "../hooks/useConnections";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { CONNECTION_PERMISSIONS, type ConnectionPermission } from "../constants/connectionTypes";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.EditPermissions">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.EditPermissions">;

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

export function EditConnectionPermissionsScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const styles = makeStyles(theme);
  const { connectionId } = route.params;

  const { data: connection, isLoading } = useConnection(connectionId);
  const update = useUpdateConnectionPermissions();

  const [permissions, setPermissions] = useState<ConnectionPermission[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Seed the checklist once per connection (React's adjust-state-on-render
  // pattern). The wire speaks snake_case (`view_medications`); the checklist
  // keys are the catalog's UPPER ids — normalize on load or every checkbox
  // renders unchecked and this page disagrees with the detail screen.
  const [seededId, setSeededId] = useState<string | null>(null);
  if (connection && seededId !== connection.id) {
    setSeededId(connection.id);
    const catalog = new Set<string>(CONNECTION_PERMISSIONS.map((p) => p.id));
    setPermissions(
      connection.permissions
        .map((p) => String(p).trim().toUpperCase())
        .filter((p): p is ConnectionPermission => catalog.has(p)),
    );
  }

  const handleSave = async () => {
    setError(null);
    if (permissions.length === 0) {
      setError("حداقل یک دسترسی باید انتخاب شود");
      return;
    }
    try {
      await update.mutateAsync({ id: connectionId, payload: { permissions } });
      navigation.goBack();
    } catch (err) {
      setError(
        connectionErrorToMessage(err, "خطا در به‌روزرسانی دسترسی‌ها. لطفاً دوباره تلاش کنید."),
      );
    }
  };

  const bottomPadding = Math.max(insets.bottom, 16) + 24;

  if (isLoading || !connection) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="دسترسی‌های همراه" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="دسترسی‌های همراه" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        {error ? <ErrorBanner message={error} /> : null}

        <View style={styles.list}>
          <PermissionChecklist
            selected={permissions}
            onChange={setPermissions}
            disabled={update.isPending}
          />
        </View>

        <Spacer size={24} />

        <Button
          title={update.isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
          onPress={handleSave}
          loading={update.isPending}
          disabled={update.isPending}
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
      width: "100%",
    },
  });
