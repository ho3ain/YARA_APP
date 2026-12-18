import React, { useMemo } from "react";
import {
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";

export type CareCategoryItem = {
  id: string;
  topicCode: string;
  title: string;
  description: string;
  icon: IconName;
  accentColor: string;
  permittedChannels: string[];
  onPress: () => void;
};

export function CoreCareCategories() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const categories: CareCategoryItem[] = useMemo(
    () => [
      {
        id: "doctor",
        topicCode: "H01",
        title: "خدمات پزشک",
        description: "ویزیت آنلاین و نوبت حضوری",
        icon: "Stethoscope",
        accentColor: "#0D9488",
        permittedChannels: ["CHANNEL-VIDEO", "CHANNEL-IN_PERSON", "CHANNEL-TEXT"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.HealthHubs, {
            screen: Routes.HealthHubs.Doctor,
          }),
      },
      {
        id: "lab",
        topicCode: "H25",
        title: "آزمایشگاه و تشخیص",
        description: "تحلیل جواب و نمونه‌گیری منزل",
        icon: "FlaskConical",
        accentColor: "#2563EB",
        permittedChannels: ["CHANNEL-IN_PERSON", "CHANNEL-TEXT"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Consultation, {
            screen: Routes.Consultation.IntakeWizard,
            params: { topicId: "lab_review", topicCode: "H25" },
          }),
      },
      {
        id: "nursing",
        topicCode: "H21",
        title: "پرستاری در منزل (H21)",
        description: "تزریقات، سرم، پانسمان و مراقبت",
        icon: "Activity",
        accentColor: "#E11D48",
        permittedChannels: ["CHANNEL-IN_PERSON"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Consultation, {
            screen: Routes.Consultation.IntakeWizard,
            params: { topicId: "home_nursing", topicCode: "H21" },
          }),
      },
      {
        id: "pharmacy",
        topicCode: "H24",
        title: "مشاوره داروسازی (H24)",
        description: "تداخلات و راهنمایی داروها",
        icon: "Pill",
        accentColor: "#059669",
        permittedChannels: ["CHANNEL-TEXT", "CHANNEL-VOICE"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.HealthHubs, {
            screen: Routes.HealthHubs.Pharmacy,
          }),
      },
      {
        id: "documents",
        topicCode: "H25",
        title: "مدارک و نظر دوم (H25)",
        description: "بررسی پرونده، پاتولوژی و MRI",
        icon: "FileText",
        accentColor: "#7C3AED",
        permittedChannels: ["CHANNEL-TEXT", "CHANNEL-VIDEO"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Consultation, {
            screen: Routes.Consultation.IntakeWizard,
            params: { topicId: "prescription_review", topicCode: "H25" },
          }),
      },
      {
        id: "monitoring",
        topicCode: "H11",
        title: "پایش قند و غدد (H11)",
        description: "کنترل دیابت، تیروئید و متابولیسم",
        icon: "HeartPulse",
        accentColor: "#EA580C",
        permittedChannels: ["CHANNEL-DEVICE_SYNC", "CHANNEL-TEXT"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Treatment, {
            screen: Routes.Treatment.Home,
          }),
      },
      {
        id: "rehab",
        topicCode: "H19",
        title: "توان‌بخشی و فیزیوتراپی (H19)",
        description: "کاردرمانی و بازتوانی حرکتی",
        icon: "Accessibility",
        accentColor: "#0284C7",
        permittedChannels: ["CHANNEL-IN_PERSON", "CHANNEL-VIDEO"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Consultation, {
            screen: Routes.Consultation.IntakeWizard,
            params: { topicId: "rehabilitation", topicCode: "H19" },
          }),
      },
      {
        id: "mental",
        topicCode: "H07",
        title: "سلامت روان (H07)",
        description: "مشاوره فردی، اضطراب و خلق",
        icon: "Brain",
        accentColor: "#D97706",
        permittedChannels: ["CHANNEL-VIDEO", "CHANNEL-VOICE", "CHANNEL-TEXT"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Consultation, {
            screen: Routes.Consultation.IntakeWizard,
            params: { topicId: "mental_health", topicCode: "H07" },
          }),
      },
      {
        id: "prevention",
        topicCode: "H29",
        title: "پیشگیری و چکاپ",
        description: "غربالگری دوره‌ای سلامت",
        icon: "ShieldCheck",
        accentColor: "#10B981",
        permittedChannels: ["CHANNEL-TEXT", "CHANNEL-IN_PERSON"],
        onPress: () =>
          navigationRef.navigate(Routes.Root.Consultation, {
            screen: Routes.Consultation.IntakeWizard,
            params: { topicId: "smart_intake", topicCode: "H29" },
          }),
      },
    ],
    [],
  );

  return (
    <View style={styles.gridContainer} testID="core-care-categories-grid">
      {categories.map((cat) => (
        <Pressable
          key={cat.id}
          onPress={cat.onPress}
          style={({ pressed }) => [
            styles.categoryCard,
            pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel={cat.title}
          testID={`care-category-${cat.id}`}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: `${cat.accentColor}18` },
            ]}
          >
            <AppIcon name={cat.icon} size={22} color={cat.accentColor} />
          </View>
          <AppText
            variant="bodySm"
            weight="bold"
            align="center"
            style={styles.cardTitle}
            numberOfLines={1}
          >
            {cat.title}
          </AppText>
          <AppText
            variant="captionSm"
            color="secondary"
            align="center"
            style={styles.cardDesc}
            numberOfLines={1}
          >
            {cat.description}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    gridContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 10,
      width: "100%",
    },
    categoryCard: {
      width: "31.3%",
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#FFFFFF",
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.isDark ? theme.colors.border.secondary : "#E2E8F0",
      paddingVertical: 12,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 8,
    },
    cardTitle: {
      fontSize: 12,
      marginBottom: 2,
    },
    cardDesc: {
      fontSize: 10,
      lineHeight: 14,
    },
  });
}
