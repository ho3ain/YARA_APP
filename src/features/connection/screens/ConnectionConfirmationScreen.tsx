/**
 * ConnectionConfirmationScreen — Phase 2 v3.
 *
 * Identity confirmation before accepting a connection.
 * Shows requester identity + requested permissions + Confirm/Reject.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { PermissionChecklist } from "../components/PermissionChecklist";
import { ConnectionTypeBadge } from "../components/ConnectionTypeBadge";
import { useAcceptConnection, useRejectConnection } from "../hooks/useConnections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { type ConnectionPermission } from "../constants/connectionTypes";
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
  const [acceptedPermissions, setAcceptedPermissions] = useState<ConnectionPermission[]>(
    connection_request.requested_permissions,
  );

  const handleAccept = async () => {
    setError(null);
    if (acceptedPermissions.length === 0) {
      setError("حداقل یک دسترسی باید پذیرفته شود");
      return;
    }
    try {
      await accept.mutateAsync(connection_request.id);
      // Navigate to Account home (success)
      navigation.getParent()?.goBack();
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

  return (
    <Screen scrollable>
      <Header
        title="درخواست اتصال"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <Card>
          <View style={styles.avatarBox}>
            <AppIcon
              name="User"
              size={48}
              color={theme.colors.text.primary}
            />
          </View>
          <Spacer size={12} />
          <AppText variant="headingMd" align="center">
            {requester_identity.display_name}
          </AppText>
          <Spacer size={8} />
          <View style={styles.badgeRow}>
            <ConnectionTypeBadge
              type={connection_request.connection_type}
              size="md"
            />
          </View>
        </Card>

        <Spacer size={24} />

        <AppText variant="headingSm">دسترسی‌های درخواستی</AppText>
        <Spacer size={12} />

        <Card>
          <PermissionChecklist
            selected={acceptedPermissions}
            onChange={setAcceptedPermissions}
            disabled={accept.isPending}
          />
        </Card>

        <Spacer size={16} />

        <View style={styles.warning}>
          <AppIcon
            name="AlertCircle"
            size={18}
            color={theme.colors.status.warning}
          />
          <AppText
            variant="captionMd"
            color="secondary"
            style={{ flex: 1, marginLeft: theme.spacing.sm }}
          >
            تأیید شما به منزله اعطای دسترسی‌های انتخاب‌شده به این فرد است. این دسترسی‌ها
            در هر زمان قابل لغو هستند.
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
        />
        <Spacer size={12} />
        <Button
          title="رد کردن"
          onPress={handleReject}
          variant="outline"
          fullWidth
          size="lg"
          loading={reject.isPending}
          disabled={accept.isPending || reject.isPending}
        />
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
    avatarBox: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
    },
    badgeRow: {
      alignItems: "center",
    },
    warning: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.status.warningSoft,
      borderRadius: theme.radius.md,
    },
  });
