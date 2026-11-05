/**
 * ConnectionConfirmationScreen — Phase 2 v3 (Prompt 11).
 *
 * Identity + access review before accepting a connection request.
 *
 * TRUTHFULNESS (Prompt 11, "Connection ≠ authorization"):
 * The accept endpoint (POST /connection-requests/{id}/accept) takes no body —
 * the acceptor cannot trim the requested accesses at accept time. The review
 * below is therefore a READ-ONLY review of exactly what will be granted;
 * the previous editable checklist was a silent lie (its state was never sent).
 * Post-connection management exists on the connection itself
 * (PATCH /connections/{id}/permissions — requester side).
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { PermissionChecklist } from "../components/PermissionChecklist";
import {
  ConnectionVisual,
  connectionStateLabel,
} from "../components/ConnectionVisual";
import { CONNECTION_TYPE_LABELS } from "../constants/connectionTypes";
import { useAcceptConnection, useRejectConnection } from "../hooks/useConnections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import type { ConnectionRequestLookupResponse } from "../types/connection.types";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Confirmation">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.Confirmation">;

export function ConnectionConfirmationScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const lookupResult: ConnectionRequestLookupResponse = React.useMemo(() => {
    try {
      return JSON.parse(route.params.lookupResult);
    } catch {
      throw new Error("Invalid lookup result");
    }
  }, [route.params.lookupResult]);

  const { connection_request, requester_identity } = lookupResult;

  const accept = useAcceptConnection();
  const reject = useRejectConnection();
  const [error, setError] = useState<string | null>(null);
  const [acceptedId, setAcceptedId] = useState<string | null>(null);

  const typeLabel =
    CONNECTION_TYPE_LABELS[connection_request.connection_type] ??
    connection_request.connection_type;

  const handleAccept = async () => {
    setError(null);
    try {
      await accept.mutateAsync(connection_request.id);
      setAcceptedId(connection_request.id);
    } catch (err) {
      // Classified Persian copy — never the raw server message (Phase 8 §36).
      setError(connectionErrorToMessage(err, "خطا در پذیرش اتصال. لطفاً دوباره تلاش کنید."));
    }
  };

  const handleReject = async () => {
    setError(null);
    try {
      await reject.mutateAsync(connection_request.id);
      navigation.goBack();
    } catch (err) {
      setError(connectionErrorToMessage(err, "خطا در رد اتصال. لطفاً دوباره تلاش کنید."));
    }
  };

  // Accepted → calm, truthful success, then the real destination: the
  // connection list this stack is rooted at.
  if (acceptedId) {
    return (
      <Screen scrollable>
        <MedicationSelectionHeader title="درخواست اتصال" onBack={() => navigation.goBack()} showBack={false} />
        <ScrollView contentContainerStyle={styles.content}>
          <ConnectionVisual
            type={connection_request.connection_type}
            state="connected"
          />
          <Spacer size={20} />
          <AppText variant="headingMd" align="center">
            اتصال انجام شد
          </AppText>
          <Spacer size={8} />
          <AppText variant="bodyMd" color="secondary" align="center">
            اکنون به {requester_identity.display_name} متصل هستید و دسترسی‌های
            تأییدشده فعال است.
          </AppText>
          <Spacer size={32} />
          <Button
            title="مشاهده ارتباط‌ها"
            onPress={() => navigation.popToTop()}
            fullWidth
            size="lg"
          />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen scrollable>
      <MedicationSelectionHeader title="درخواست اتصال" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <Card>
          <ConnectionVisual
            type={connection_request.connection_type}
            size="md"
          />
          <Spacer size={12} />
          <AppText variant="headingMd" align="center">
            {requester_identity.display_name}
          </AppText>
          <Spacer size={8} />
          <AppText variant="bodyMd" color="secondary" align="center">
            {typeLabel} می‌خواهد به اطلاعات شما دسترسی داشته باشد.
          </AppText>
        </Card>

        <Spacer size={24} />

        <AppText variant="headingSm">دسترسی‌های درخواست‌شده</AppText>
        <Spacer size={12} />

        <Card>
          <PermissionChecklist
            selected={connection_request.requested_permissions}
            onChange={() => undefined}
            readOnly
          />
        </Card>

        <Spacer size={16} />

        <View style={styles.warning}>
          <AppText
            variant="captionMd"
            color="secondary"
            style={{ flex: 1 }}
          >
            با تأیید، دقیقاً این دسترسی‌ها به {requester_identity.display_name}{" "}
            اعطا می‌شود. اتصال و دسترسی‌ها را هر زمان می‌توانید لغو کنید.
          </AppText>
        </View>

        <Spacer size={24} />

        <Button
          title={accept.isPending ? "در حال اتصال..." : "تأیید اتصال"}
          onPress={handleAccept}
          loading={accept.isPending}
          disabled={accept.isPending || reject.isPending}
          fullWidth
          size="lg"
          accessibilityHint={`دسترسی‌های فهرست‌شده به ${requester_identity.display_name} اعطا می‌شود`}
        />
        <Spacer size={12} />
        <Button
          title={reject.isPending ? "در حال رد کردن..." : "رد کردن"}
          onPress={handleReject}
          variant="outline"
          fullWidth
          size="lg"
          loading={reject.isPending}
          disabled={accept.isPending || reject.isPending}
        />
        {connection_request.status !== "pending" ? (
          <>
            <Spacer size={16} />
            <AppText variant="captionMd" color="secondary" align="center">
              وضعیت این درخواست: {connectionStateLabel(
                connection_request.status === "accepted"
                  ? "accepted"
                  : connection_request.status === "rejected"
                    ? "rejected"
                    : connection_request.status === "expired"
                      ? "expired"
                      : "revoked",
              ) ?? connection_request.status}
            </AppText>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
    },
    warning: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.status.warningSoft,
      borderRadius: theme.radius.md,
    },
  });
