/**
 * SupportScreen — the premium Support tab home.
 *
 * Product decision (owner): a calm, image-led hub instead of a wall of help
 * cards. Three deliberate rows:
 *   1. two editorial role cards (one image + one text) for «داروساز» / «پزشک»;
 *      the doctor card is honestly badged «به زودی» because doctor consultation
 *      is structure-ready but disabled.
 *   2. «فعالیتها» — four square buttons, each wired to a REAL mounted route.
 *   3. «خدمات بیشتر» — the settings-page row shape (white surface, icon chip,
 *      title, disclosure). «مشاوره» moved here; «فروشگاه» is a disabled,
 *      explicitly badged «به زودی» row; «پشتیبانی» opens the full help center.
 *
 * Header: centred title, NO subtitle (owner decision).
 *
 * No entitlement summary lives here any more: wallet management moved to the
 * Today header and the Profile floating action. Nothing on this page can reach
 * the old entitlement-error state. No fabricated capability, no
 * fifth bottom tab, no consultation entry outside «خدمات بیشتر».
 */
import React, { useCallback } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { useAccountStore } from "@/src/app/state/accountStore";
import { navigationRef, Routes } from "@/src/navigation";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import {
  ActivityTile,
  HubSectionTitle,
  HubServiceGroup,
  HubServiceRow,
  RoleShowcaseCard,
} from "../components/SupportHubParts";

const pharmacistImage = require("../../../../assets/images/support-pharmacist.png");
const doctorImage = require("../../../../assets/images/support-doctor.png");

export function SupportScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const isPatient = accountInfo?.role === "patient";

  const openConsultation = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Consultation, {
        screen: Routes.Consultation.Home,
      }),
    [],
  );
  const openTickets = useCallback(
    () => navigationRef.navigate(Routes.Support.Tickets, undefined),
    [],
  );
  const openRequests = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Consultation, {
        screen: Routes.Consultation.Cases,
      }),
    [],
  );
  const openCompanions = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.CareNetwork, {
        screen: Routes.CareNetwork.Home,
      }),
    [],
  );
  const openFavorites = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Content, {
        screen: Routes.Content.Saved,
      }),
    [],
  );
  const openHelpCenter = useCallback(
    () => navigationRef.navigate(Routes.Support.Center, undefined),
    [],
  );

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header title="پشتیبانی" align="center" />

      {!isConnected ? (
        <View
          style={[
            styles.offlineBanner,
            { backgroundColor: theme.colors.status.warningSoft },
          ]}
          accessibilityRole="text"
        >
          <AppText variant="captionMd" color="secondary" align="center">
            آفلاین هستید؛ بخشهای آنلاین پس از اتصال در دسترساند.
          </AppText>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Row 1: two editorial role cards ── */}
        <View style={styles.rolesRow}>
          <RoleShowcaseCard
            image={pharmacistImage}
            title="داروساز"
            caption="پرسش و پیگیری مشاوره"
            testID="support-role-pharmacist"
          />
          <RoleShowcaseCard
            image={doctorImage}
            title="پزشک"
            caption="ساختار آماده، هنوز غیرفعال"
            badge="به زودی"
            testID="support-role-doctor"
          />
        </View>

        {/* ── Row 2: four square activity buttons ── */}
        <HubSectionTitle title="فعالیتها" />
        <View style={styles.tilesRow}>
          <ActivityTile
            icon="MessagesSquare"
            label="گفتگوهای من"
            onPress={openTickets}
            testID="support-activity-conversations"
          />
          <ActivityTile
            icon="ClipboardList"
            label="درخواست‌های من"
            onPress={openRequests}
            testID="support-activity-requests"
          />
          <ActivityTile
            icon="HeartHandshake"
            label="همراهان من"
            onPress={openCompanions}
            testID="support-activity-companions"
          />
          <ActivityTile
            icon="Bookmark"
            label={"علاقه\u200cمندیها"}
            onPress={openFavorites}
            testID="support-activity-favorites"
          />
        </View>

        {/* ── Row 3: settings-style white service rows ── */}
        <HubServiceGroup title="خدمات بیشتر">
          <HubServiceRow
            icon="Stethoscope"
            title="مشاوره"
            hint={
              isPatient
                ? "گفتگو با داروساز و پیگیری پرونده"
                : "این بخش با حساب بیمار در دسترس است."
            }
            disabled={!isPatient}
            onPress={openConsultation}
            testID="support-service-consultation"
          />
          <HubServiceRow
            icon="LifeBuoy"
            title="پشتیبانی"
            hint="راهنما، تیکتها و راههای ارتباط"
            onPress={openHelpCenter}
            testID="support-service-help"
          />
          <HubServiceRow
            icon="ShoppingBag"
            title="فروشگاه"
            hint="بهزودی"
            badge="به زودی"
            disabled
            testID="support-service-store"
          />
        </HubServiceGroup>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    offlineBanner: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
    },
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
      gap: theme.spacing.xl,
    },
    rolesRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
    },
    tilesRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
  });
}
