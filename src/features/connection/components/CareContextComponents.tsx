/**
 * Care Circle shared components (spec §7):
 *   - CompanionContextBanner: always says whose health space this is and how
 *     to leave it. Companion mode must never look like self mode.
 *   - AccessProvenanceBadge: «ثبت‌شده توسط همراه» style provenance so data
 *     entered by a companion is never mistaken for the patient's own entry.
 *   - PermissionDeniedState: a calm, explained state for a 403 (what is
 *     missing, who can grant it) — never a raw error or a retry loop.
 *   - RelationshipEndedState: the relationship ended (revoked/expired) while
 *     the user was looking at shared data; the only action is to go back.
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useCareContextStore } from "../state/careContextStore";
import { useAccountStore } from "@/src/app/state/accountStore";

type AppTheme = ReturnType<typeof useAppTheme>;

export function CompanionContextBanner() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);
  const exitToSelf = useCareContextStore((s) => s.exitToSelf);
  const initializeActivePersonFromSelf = useAccountStore(
    (s) => s.initializeActivePersonFromSelf,
  );

  if (context.mode !== "companion") return null;

  const exit = () => {
    exitToSelf();
    // The recipient flows read the account store's active person; leaving
    // companion mode must restore Self there too, or the next self entry
    // would silently land on the supported patient.
    initializeActivePersonFromSelf();
  };

  return (
    <View style={styles.banner} accessibilityRole="summary">
      <AppIcon name="User" size={18} color={theme.colors.text.inverse} />
      <AppText variant="bodySm" color="inverse" style={styles.bannerText}>
        در حال مشاهدهٔ فضای سلامت {context.patientLabel} هستید
      </AppText>
      <Pressable onPress={exit} hitSlop={8}>
        <AppText variant="bodySm" color="inverse" style={styles.bannerAction}>
          بازگشت به فضای خودم
        </AppText>
      </Pressable>
    </View>
  );
}

export function AccessProvenanceBadge({
  byCompanion,
}: {
  byCompanion: boolean;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  if (!byCompanion) return null;
  return (
    <View style={styles.badge}>
      <AppIcon name="User" size={12} color={theme.colors.text.secondary} />
      <AppText variant="captionSm" color="secondary">
        ثبت‌شده توسط همراه
      </AppText>
    </View>
  );
}

export function PermissionDeniedState({
  permissionLabel,
}: {
  permissionLabel?: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.centerState}>
      <AppIcon name="Lock" size={40} color={theme.colors.text.secondary} />
      <AppText variant="headingMd" style={styles.stateTitle}>
        دسترسی به این بخش را ندارید
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.stateBody}>
        {permissionLabel
          ? `برای ادامه، بیمار باید مجوز «${permissionLabel}» را به شما بدهد.`
          : "بیمار هنوز این دسترسی را به شما نداده است."}{" "}
        هر وقت بیمار بخواهد می‌تواند این دسترسی را تغییر دهد یا پس بگیرد.
      </AppText>
    </View>
  );
}

export function RelationshipEndedState({ onBack }: { onBack: () => void }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.centerState}>
      <AppIcon name="Info" size={40} color={theme.colors.text.secondary} />
      <AppText variant="headingMd" style={styles.stateTitle}>
        این رابطهٔ مراقبتی پایان یافته است
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.stateBody}>
        دسترسی به اطلاعات این بیمار دیگر فعال نیست. اگر فکر می‌کنید اشتباهی
        رخ داده، از بیمار بخواهید دعوت جدیدی ارسال کند.
      </AppText>
      <Pressable style={styles.backButton} onPress={onBack}>
        <AppText variant="bodyMd" color="inverse">
          بازگشت
        </AppText>
      </Pressable>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[8],
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[8],
      borderRadius: theme.radius.md,
      marginBottom: theme.spacing[12],
    },
    bannerText: { flex: 1 },
    bannerAction: { textDecorationLine: "underline" },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[4],
      alignSelf: "flex-start",
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.sm,
      paddingHorizontal: theme.spacing[8],
      paddingVertical: theme.spacing[4],
    },
    centerState: {
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing[24],
      gap: theme.spacing[12],
      flex: 1,
    },
    stateTitle: { textAlign: "center" },
    stateBody: { textAlign: "center", lineHeight: 22 },
    backButton: {
      backgroundColor: theme.colors.action.primary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[24],
      paddingVertical: theme.spacing[12],
      marginTop: theme.spacing[8],
    },
  });
}
