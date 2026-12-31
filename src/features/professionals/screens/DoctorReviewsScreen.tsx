import React from "react";
import { StyleSheet, View } from "react-native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import type { PublicProfessional } from "../types";

export interface DoctorReviewsScreenProps {
  profile: PublicProfessional;
  hasConsultationHistory?: boolean;
  onBack: () => void;
}

/**
 * Reviews are not part of the public-professional response contract. Keep this
 * route as an honest empty state instead of presenting invented patients,
 * ratings, or a local-only review submission as verified feedback.
 */
export function DoctorReviewsScreen({ profile, onBack }: DoctorReviewsScreenProps) {
  return (
    <Screen contentPadding={0}>
      <Header
        title={`نظرات مراجعین · ${profile.display_name}`}
        titleVariant="headingSm"
        showBack
        onBackPress={onBack}
        align="center"
      />
      <View style={styles.emptyState}>
        <AppText variant="bodyMd" color="secondary" align="center">
          سرویس عمومی نظرات برای این پروفایل در دسترس نیست.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
});
