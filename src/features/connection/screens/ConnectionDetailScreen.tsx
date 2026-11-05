/**
 * ConnectionDetailScreen — Phase 2 v3.
 *
 * View a single connection's details + actions.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ConnectionTypeBadge } from "../components/ConnectionTypeBadge";
import {
  useConnection,
  useRevokeConnection,
} from "../hooks/useConnections";
import { useSetNotificationMute } from "../hooks/useCareTasks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { CONNECTION_PERMISSIONS, CONNECTION_STATUS_LABELS } from "../constants/connectionTypes";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Detail">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.Detail">;

export function ConnectionDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { connectionId } = route.params;

  const { data: connection, isLoading, isError, refetch } = useConnection(connectionId);
  const revoke = useRevokeConnection();
  const setMute = useSetNotificationMute();
  const [error, setError] = useState<string | null>(null);

  const handleRevoke = () => {
    Alert.alert(
      "لغو اتصال",
      "این اتصال لغو می‌شود و دسترسی‌های مرتبط قطع خواهد شد. مطمئن هستید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "لغو",
          style: "destructive",
          onPress: async () => {
            try {
              await revoke.mutateAsync(connectionId);
              navigation.goBack();
            } catch (err) {
              setError(
                connectionErrorToMessage(err, "خطا در لغو اتصال. لطفاً دوباره تلاش کنید."),
              );
            }
          },
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <Screen scrollable>
        <MedicationSelectionHeader title="جزئیات اتصال" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  if (isError || !connection) {
    return (
      <Screen scrollable>
        <MedicationSelectionHeader title="جزئیات اتصال" onBack={() => navigation.goBack()} />
        <ErrorStateOrButton onRetry={refetch} onBack={() => navigation.goBack()} />
      </Screen>
    );
  }

  const isRevoked = connection.status === "revoked";
  const nameParts = (connection.counterparty_display_name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : nameParts[0]?.slice(0, 1) ?? "";

  return (
    <Screen scrollable>
      <MedicationSelectionHeader title="جزئیات اتصال" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <Card>
          <View style={styles.memberRow}>
            <View style={styles.avatar}>
              {initials ? (
                <AppText variant="headingSm" style={{ color: theme.colors.action.primaryDark }}>
                  {initials}
                </AppText>
              ) : (
                <AppIcon name="User" size={26} color={theme.colors.action.primaryDark} />
              )}
            </View>
            <View style={styles.memberText}>
              <AppText variant="headingMd" numberOfLines={1}>
                {connection.counterparty_display_name?.trim() || "بدون نام"}
              </AppText>
              <AppText variant="bodySm" color="secondary">
                عضو شبکهٔ مراقبت شما
              </AppText>
            </View>
          </View>

          <Spacer size={16} />

          <View style={styles.headerRow}>
            <ConnectionTypeBadge
              type={connection.connection_type}
              size="md"
            />
            <View
              style={[
                styles.statusBadge,
                isRevoked
                  ? styles.statusRevoked
                  : styles.statusActive,
              ]}
            >
              <AppText
                variant="captionSm"
                color={isRevoked ? "error" : "success"}
              >
                {CONNECTION_STATUS_LABELS[connection.status]}
              </AppText>
            </View>
          </View>

          <Spacer size={16} />

          <AppText variant="labelMd" color="tertiary">
            تاریخ ایجاد
          </AppText>
          <AppText variant="bodyMd">
            {new Date(connection.created_at).toLocaleString("fa-IR")}
          </AppText>
          {connection.expires_at ? (
            <AppText variant="bodySm" color="secondary">
              پایان خودکار اعتبار:{" "}
              {new Date(connection.expires_at).toLocaleDateString("fa-IR")} —
              هر وقت بخواهید می‌توانید زودتر پایانش دهید.
            </AppText>
          ) : null}

          {connection.revoked_at ? (
            <>
              <Spacer size={12} />
              <AppText variant="labelMd" color="tertiary">
                تاریخ لغو
              </AppText>
              <AppText variant="bodyMd" color="error">
                {new Date(connection.revoked_at).toLocaleString("fa-IR")}
              </AppText>
            </>
          ) : null}
        </Card>

        <Spacer size={16} />

        <Card>
          <AppText variant="labelMd" color="tertiary" style={{ marginBottom: theme.spacing.sm }}>
            دسترسی‌ها
          </AppText>
          {connection.permissions.map((p) => {
            const label =
              CONNECTION_PERMISSIONS.find((cp) => cp.id === p)?.label || p;
            return (
              <View key={p} style={styles.permRow}>
                <AppText variant="bodyMd">• {label}</AppText>
              </View>
            );
          })}
        </Card>

        <Spacer size={24} />

        <Button
          title={
            connection.notification_muted
              ? "فعال‌کردن اعلان‌های این رابطه"
              : "بی‌صدا کردن اعلان‌های این رابطه"
          }
          onPress={() =>
            void setMute.mutateAsync({
              connectionId,
              muted: !connection.notification_muted,
            })
          }
          variant="outline"
          fullWidth
          leftIcon={connection.notification_muted ? "BellOff" : "Bell"}
          loading={setMute.isPending}
        />
        <Spacer size={12} />
        <Button
          title="تاریخچهٔ رابطه و دسترسی"
          onPress={() =>
            navigation.navigate(Routes.CareNetwork.Activity, {
              connectionId,
            })
          }
          variant="outline"
          fullWidth
          leftIcon="History"
        />
        <Spacer size={12} />

        {!isRevoked ? (
          <>
            <Button
              title="ویرایش دسترسی‌ها"
              onPress={() =>
                navigation.navigate(Routes.CareNetwork.EditPermissions, {
                  connectionId,
                })
              }
              variant="outline"
              fullWidth
              leftIcon="Settings"
            />
            <Spacer size={12} />
            <Button
              title="لغو اتصال"
              onPress={handleRevoke}
              variant="destructive"
              fullWidth
              loading={revoke.isPending}
            />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function ErrorStateOrButton({
  onRetry,
  onBack,
}: {
  onRetry: () => void;
  onBack: () => void;
}) {
  const theme = useAppTheme();
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: theme.spacing.xxl }}>
      <AppText variant="bodyMd" color="error" align="center">
        خطا در بارگذاری اطلاعات
      </AppText>
      <Spacer size={16} />
      <Button title="تلاش مجدد" onPress={onRetry} fullWidth />
      <Spacer size={8} />
      <Button title="بازگشت" onPress={onBack} variant="outline" fullWidth />
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    memberRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    memberText: { flex: 1, minWidth: 0 },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
    },
    statusActive: {
      backgroundColor: theme.colors.status.successSoft,
    },
    statusRevoked: {
      backgroundColor: theme.colors.status.errorSoft,
    },
    permRow: {
      paddingVertical: theme.spacing.xs,
    },
  });
