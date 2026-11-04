/**
 * CareNetworkHomeScreen — Phase 2 v3.
 *
 * List of Connections for the current user.
 * For Patient role: list of Caregivers (outgoing).
 * For Caregiver role: list of Patients (incoming).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ConnectionListItem } from "../components/ConnectionListItem";
import { useConnections } from "../hooks/useConnections";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Home">;

export function CareNetworkHomeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const accountInfo = useAccountStore((s) => s.accountInfo);

  const { data, isLoading, isError, refetch } = useConnections();
  const connections = useMemo(() => data?.items ?? [], [data]);

  const isPatient = accountInfo?.role === "patient";

  return (
    <Screen scrollable>
      <Header
        title="شبکه مراقبت"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {isLoading ? (
          <LoadingState message="در حال بارگذاری..." />
        ) : isError ? (
          <ErrorState
            message="خطا در بارگذاری ارتباط‌ها"
            onRetry={refetch}
          />
        ) : connections.length === 0 ? (
          <EmptyState
            illustration="connect"
            title="هنوز ارتباطی ندارید"
            message={
              isPatient
                ? "برای شروع، یک مراقب اضافه کنید."
                : "برای شروع، یک کد یا QR از بیمار دریافت کنید."
            }
          />
        ) : (
          <Card>
            {connections.map((conn) => (
              <ConnectionListItem
                key={conn.id}
                connection={conn}
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.Detail, {
                    connectionId: conn.id,
                  })
                }
              />
            ))}
          </Card>
        )}

        <Spacer size={24} />

        {isPatient && connections.length > 0 ? (
          <>
            <Button
              title="وظایف مراقبتی"
              onPress={() => navigation.navigate(Routes.CareNetwork.Tasks)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="ListChecks"
            />
            <Spacer size={12} />
            <Button
              title="تقویم مشترک مراقبت"
              onPress={() => navigation.navigate(Routes.CareNetwork.Calendar)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="Calendar"
            />
            <Spacer size={12} />
            <Button
              title="انتقال مسئولیت مراقبت"
              onPress={() => navigation.navigate(Routes.CareNetwork.Handovers)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="ArrowLeftRight"
            />
            <Spacer size={12} />
            <Button
              title="گزارش مراقبت"
              onPress={() => navigation.navigate(Routes.CareNetwork.Report)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="FileText"
            />
            <Spacer size={12} />
            <Button
              title="تنظیمات اعلان حلقهٔ مراقبت"
              onPress={() => navigation.navigate(Routes.CareNetwork.NotificationSettings)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="Bell"
            />
            <Spacer size={24} />
          </>
        ) : null}

        {/* V1 exposes caregiver creation; the accept side is generic — a
            patient can receive a doctor's/pharmacy's request code too. */}
        <Button
          title={isPatient ? "افزودن مراقب" : "اتصال به بیمار"}
          onPress={() => {
            if (isPatient) {
              navigation.navigate(Routes.CareNetwork.Permissions);
            } else {
              navigation.navigate(Routes.CareNetwork.EnterCode);
            }
          }}
          fullWidth
          size="lg"
          leftIcon="UserPlus"
        />
        {isPatient ? (
          <>
            <Spacer size={12} />
            <Button
              title="ورود با کد"
              onPress={() => navigation.navigate(Routes.CareNetwork.EnterCode)}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="Keyboard"
              accessibilityHint="پذیرش درخواست اتصال دریافتی با کد ۶ رقمی"
            />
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
    },
  });
