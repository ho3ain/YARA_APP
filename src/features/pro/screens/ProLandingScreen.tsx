import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import type { AccountStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { ProBenefits } from "../components/ProBenefits";
import { ProStatusBlock } from "../components/ProStatusBlock";
import { PRO_LANDING_COPY } from "../copy";
import { useProEntitlement } from "../hooks/useProEntitlement";
import { buildProCardViewModel } from "../utils/proCardModel";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Pro.Landing">;

/**
 * What Yara Pro is, and where this account stands.
 *
 * The page is deliberately small. The REAL commerce backend now exists, but
 * plan prices/durations are still undecided, so nothing can be bought here.
 * The primary action is a bridge to the real plans screen in the consultation
 * stack; the entitlement state is written by `useProEntitlementSync`. (a) is hidden as soon as there is a plan to report, and both (a)
 * and (b) are the same blocks the hub card renders.
 * When the provider lands, this screen starts showing plan details and the
 * management actions on its own — the hub's card does not change.
 */
export function ProLandingScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const { entitlement, isConfigured } = useProEntitlement();
  const model = useMemo(() => buildProCardViewModel(entitlement), [entitlement]);

  return (
    <Screen scrollable contentPadding={0}>
      <Header
        title={PRO_LANDING_COPY.title}
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <View style={styles.body}>
        <AppText variant="bodyMd" color="secondary" align="right">
          {PRO_LANDING_COPY.intro}
        </AppText>

        {model.benefits.length ? (
          <Card style={styles.block}>
            <AppText variant="labelSm" color="tertiary">
              {PRO_LANDING_COPY.benefitsHeading}
            </AppText>
            <ProBenefits lead={PRO_LANDING_COPY.benefitsLead} items={model.benefits} />
          </Card>
        ) : null}

        <Card style={styles.block}>
          <AppText variant="labelSm" color="tertiary">
            {PRO_LANDING_COPY.statusHeading}
          </AppText>
          <ProStatusBlock model={model} />
        </Card>

        {!isConfigured ? (
          <Card style={styles.notice} variant="outlined">
            <AppText variant="headingSm">{PRO_LANDING_COPY.noticeTitle}</AppText>
            <AppText variant="bodySm" color="secondary">
              {PRO_LANDING_COPY.noticeBody}
            </AppText>
          </Card>
        ) : null}

        <Button
          title="مشاهدهٔ پلنها و وضعیت"
          variant="outline"
          size="sm"
          fullWidth
          onPress={() =>
            navigationRef.navigate(Routes.Root.Consultation, {
              screen: Routes.Consultation.Plans,
            })
          }
          testID="pro-open-real-plans"
        />

        <Button
          title={PRO_LANDING_COPY.ctaBack}
          variant="outline"
          size="sm"
          fullWidth
          onPress={() => navigation.goBack()}
        />
      </View>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: {
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
    },
    block: { gap: theme.spacing.sm },
    notice: { gap: theme.spacing.xs },
  });
}
