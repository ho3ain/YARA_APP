/**
 * ConnectionConfirmationScreen — 4-Step Care Network Invitation Flow (Step 4: تأیید اتصال).
 *
 * Identity + access review before accepting a connection request:
 * - Standard YARA header (MedicationSelectionHeader)
 * - Clear bilateral context: counterparty identity, avatar, relationship & role
 * - Read-only categorized review of exact requested permissions (View / Log / Manage / Sensitive)
 * - Relationship validity duration context
 * - Explicit patient rights notice (revocation / modification at any time)
 * - Two distinct actions: تأیید اتصال and رد کردن
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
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
  const [isSubmitting, setIsSubmitting] = useState(false);

  const typeLabel =
    CONNECTION_TYPE_LABELS[connection_request.connection_type] ??
    connection_request.connection_type;

  const isBusy = accept.isPending || reject.isPending || isSubmitting;

  const handleAccept = async () => {
    if (isBusy) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await accept.mutateAsync(connection_request.id);
      setAcceptedId(connection_request.id);
    } catch (err) {
      if (
        err instanceof SalamatError &&
        (err.code === "CONNECTION_REQUEST_ALREADY_ACCEPTED" ||
          err.code === "CONNECTION_ALREADY_EXISTS")
      ) {
        // Idempotent recovery: relationship is already active
        setAcceptedId(connection_request.id);
        Toast.show({
          type: "success",
          text1: "شما با موفقیت به این کاربر متصل شدید",
          position: "top",
        });
        return;
      }
      const msg = connectionErrorToMessage(
        err,
        "خطا در پذیرش اتصال. لطفاً دوباره تلاش کنید.",
      );
      setError(msg);
      Toast.show({
        type: "error",
        text1: msg,
        position: "top",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (isBusy) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await reject.mutateAsync(connection_request.id);
      navigation.goBack();
    } catch (err) {
      const msg = connectionErrorToMessage(
        err,
        "خطا در رد اتصال. لطفاً دوباره تلاش کنید.",
      );
      setError(msg);
      Toast.show({
        type: "error",
        text1: msg,
        position: "top",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Accepted → calm, truthful success
  if (acceptedId) {
    return (
      <Screen scrollable contentPadding={0}>
        <MedicationSelectionHeader
          title="درخواست اتصال"
          onBack={() => navigation.goBack()}
          showBack={false}
        />
        <ScrollView contentContainerStyle={styles.content}>
          <ConnectionVisual
            type={connection_request.connection_type}
            state="connected"
          />
          <Spacer size={20} />
          <AppText variant="headingMd" align="center" color="primary">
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
    <Screen scrollable contentPadding={0}>
      <MedicationSelectionHeader
        title="درخواست اتصال"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {error ? <ErrorBanner message={error} /> : null}

        {/* Identity & Counterparty Card */}
        <Card style={styles.identityCard}>
          <ConnectionVisual
            type={connection_request.connection_type}
            size="md"
          />
          <Spacer size={12} />
          <AppText variant="headingMd" align="center" color="primary">
            {requester_identity.display_name}
          </AppText>
          <Spacer size={8} />
          <View style={styles.roleBadge}>
            <AppText variant="captionSm" color="primary" weight="bold">
              نقش: {typeLabel}
            </AppText>
          </View>
          <Spacer size={8} />
          <AppText variant="bodyMd" color="secondary" align="center">
            {typeLabel} می‌خواهد به اطلاعات شما دسترسی داشته باشد.
          </AppText>
        </Card>

        <Spacer size={24} />

        {/* Requested Permissions Review */}
        <View style={styles.permissionsHeader}>
          <AppText variant="headingSm" color="primary" style={styles.rightAlign}>
            دسترسی‌های درخواست‌شده
          </AppText>
          <Spacer size={4} />
          <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
            این دسترسی‌ها توسط طرف مقابل درخواست شده است و پس از تأیید فعال خواهند شد:
          </AppText>
        </View>

        <Spacer size={12} />

        <PermissionChecklist
          selected={connection_request.requested_permissions}
          onChange={() => undefined}
          readOnly
        />

        <Spacer size={20} />

        {/* Transparency & Revocation Rights Warning Box */}
        <View style={styles.warningBox}>
          <AppIcon name="Shield" size={20} color={theme.colors.status.warning} />
          <View style={styles.warningTextContainer}>
            <AppText variant="labelMd" weight="bold" color="primary" style={styles.rightAlign}>
              حقوق و حاکمیت بر داده‌ها
            </AppText>
            <Spacer size={4} />
            <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
              با تأیید، دقیقاً این دسترسی‌ها به {requester_identity.display_name}{" "}
              اعطا می‌شود. شما در هر زمان می‌توانید این دسترسی‌ها را محدود کرده یا اتصال را به‌طور کامل لغو نمایید.
            </AppText>
          </View>
        </View>

        <Spacer size={24} />

        {/* Action Buttons */}
        <Button
          title={isBusy && accept.isPending ? "در حال اتصال..." : "تأیید اتصال"}
          onPress={handleAccept}
          loading={isBusy && accept.isPending}
          disabled={isBusy}
          fullWidth
          size="lg"
          accessibilityHint={`دسترسی‌های فهرست‌شده به ${requester_identity.display_name} اعطا می‌شود`}
        />
        <Spacer size={12} />
        <Button
          title={isBusy && reject.isPending ? "در حال رد کردن..." : "رد کردن"}
          onPress={handleReject}
          variant="outline"
          fullWidth
          size="lg"
          loading={isBusy && reject.isPending}
          disabled={isBusy}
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
    identityCard: {
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    roleBadge: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.radius.sm,
    },
    permissionsHeader: {
      alignItems: "flex-end",
    },
    rightAlign: {
      textAlign: "right",
      width: "100%",
    },
    warningBox: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 12,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.status.warningSoft,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.status.warning,
    },
    warningTextContainer: {
      flex: 1,
      alignItems: "flex-end",
    },
  });
