import React, { useState, useMemo } from "react";
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  parseNaturalCareIntent,
  type CareIntentResult,
} from "../utils/careIntentEngine";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";

type Props = {
  onStartIntake?: (intentQuery: string, topicId?: string) => void;
};

export function SmartNaturalSearch({ onStartIntake }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [query, setQuery] = useState("");

  const intentResult: CareIntentResult | null = useMemo(
    () => parseNaturalCareIntent(query),
    [query],
  );

  const handleLaunchWizard = (topicId?: string) => {
    if (onStartIntake) {
      onStartIntake(query, topicId);
      return;
    }
    navigationRef.navigate(Routes.Root.Consultation, {
      screen: Routes.Consultation.IntakeWizard,
      params: {
        searchQuery: query,
        topicId: topicId ?? intentResult?.primaryIntent.topicId,
      },
    });
  };

  return (
    <View style={styles.container} testID="service-hub-smart-search">
      {/* 1. Hero H1 Question Heading with generous top spacing */}
      <View style={styles.heroHeadingWrap}>
        <AppText
          variant="headingLg"
          weight="bold"
          align="right"
          style={styles.heroH1}
          accessibilityRole="header"
          testID="smart-search-hero-h1"
        >
          چه کاری می‌تونم برات انجام بدم؟
        </AppText>
      </View>

      {/* 2. Borderless Search Input Box with Full-Height Orange Action Button */}
      <View style={styles.searchBar}>
        {/* Right Column Button matching box height in vibrant Orange */}
        <Pressable
          style={({ pressed }) => [
            styles.searchButtonColumn,
            pressed && { opacity: 0.9 },
          ]}
          onPress={() => query && handleLaunchWizard()}
          accessibilityRole="button"
          accessibilityLabel="جستجوی نیاز سلامت"
        >
          <AppIcon name="Sparkles" size={20} color="#FFFFFF" />
        </Pressable>

        {/* Text Input Area */}
        <TextInput
          style={styles.input}
          placeholder="نیاز سلامت خود را به زبان خودتان بنویسید..."
          placeholderTextColor="#94A3B8"
          value={query}
          onChangeText={setQuery}
          textAlign="right"
          accessibilityLabel="جستجوی هوشمند نیاز سلامت"
          testID="smart-search-input"
        />

        {/* Left Clear Button when query has text */}
        {query ? (
          <Pressable
            onPress={() => setQuery("")}
            style={styles.clearBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="پاک کردن متن جستجو"
          >
            <AppIcon name="X" size={18} color="#64748B" />
          </Pressable>
        ) : null}
      </View>

      {/* 3. Dynamic Intent & Ambiguity Resolution Card */}
      {intentResult ? (
        <View style={styles.intentCard} testID="care-intent-result-card">
          <View style={styles.intentHeader}>
            <View style={styles.intentIconBadge}>
              <AppIcon name="CheckCircle2" size={18} color="#0D9488" />
            </View>
            <View style={styles.flex}>
              <AppText variant="captionSm" weight="bold" style={{ color: "#0D9488" }}>
                نیاز شما احتمالاً این است:
              </AppText>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {intentResult.primaryIntent.title}
              </AppText>
            </View>
          </View>

          <AppText variant="captionMd" color="secondary" style={styles.intentDesc}>
            {intentResult.primaryIntent.description}
          </AppText>

          {/* Extracted Context Badges (Recipient / Modality / Urgency) */}
          {(intentResult.extractedDetails.recipient ||
            intentResult.extractedDetails.modality ||
            intentResult.extractedDetails.urgency) ? (
            <View style={styles.detailsRow}>
              {intentResult.extractedDetails.recipient ? (
                <View style={styles.detailPill}>
                  <AppIcon name="User" size={12} color={theme.colors.text.secondary} />
                  <AppText variant="captionSm" color="secondary">
                    {`برای: ${intentResult.extractedDetails.recipient}`}
                  </AppText>
                </View>
              ) : null}
              {intentResult.extractedDetails.modality ? (
                <View style={styles.detailPill}>
                  <AppIcon name="MapPin" size={12} color={theme.colors.text.secondary} />
                  <AppText variant="captionSm" color="secondary">
                    {intentResult.extractedDetails.modality}
                  </AppText>
                </View>
              ) : null}
              {intentResult.extractedDetails.urgency ? (
                <View style={[styles.detailPill, { borderColor: "#F87171" }]}>
                  <AppIcon name="AlertCircle" size={12} color="#EF4444" />
                  <AppText variant="captionSm" style={{ color: "#EF4444" }}>
                    {intentResult.extractedDetails.urgency}
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Primary Action Button */}
          <Pressable
            onPress={() => handleLaunchWizard(intentResult.primaryIntent.topicId)}
            style={({ pressed }) => [
              styles.primaryIntentBtn,
              pressed && { opacity: 0.88 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="شروع خدمت هوشمند"
            testID="launch-intent-wizard-btn"
          >
            <AppText variant="labelMd" weight="bold" style={{ color: "#FFFFFF" }}>
              شروع ویزارد خدمت
            </AppText>
            <AppIcon name="ArrowLeft" size={16} color="#FFFFFF" />
          </Pressable>

          {/* Ambiguity Alternatives (یا شاید منظورتان این باشد) */}
          {intentResult.alternatives.length > 0 ? (
            <View style={styles.alternativesSection}>
              <AppText variant="captionSm" weight="bold" color="secondary" style={styles.altTitle}>
                یا شاید منظورتان این باشد:
              </AppText>
              {intentResult.alternatives.map((alt, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => handleLaunchWizard(alt.topicId)}
                  style={({ pressed }) => [
                    styles.altRow,
                    pressed && { backgroundColor: theme.isDark ? "rgba(255,255,255,0.05)" : "#F1F5F9" },
                  ]}
                >
                  <View style={styles.altBullet} />
                  <View style={styles.flex}>
                    <AppText variant="labelSm" weight="bold" color="primary">
                      {alt.title}
                    </AppText>
                    <AppText variant="captionSm" color="secondary">
                      {alt.description}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={14} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    container: {
      width: "100%",
    },
    heroHeadingWrap: {
      marginTop: 20, // generous spacing from top header
      marginBottom: 16,
    },
    heroH1: {
      color: "#FFFFFF",
      fontSize: 22,
      lineHeight: 32,
    },
    searchBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: "#FFFFFF",
      borderRadius: 16,
      borderWidth: 0, // borderless
      height: 56, // tall input
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 4,
      overflow: "hidden",
    },
    searchButtonColumn: {
      width: 54,
      height: "100%", // exact same height
      backgroundColor: "#FF6A00", // vibrant brand orange
      alignItems: "center",
      justifyContent: "center",
      borderTopRightRadius: 16,
      borderBottomRightRadius: 16,
    },
    input: {
      flex: 1,
      height: "100%",
      fontSize: 14,
      fontFamily: theme.typography.fontFamily.persian,
      color: "#1E293B",
      paddingHorizontal: 12,
    },
    clearBtn: {
      padding: 10,
    },
    intentCard: {
      marginTop: 14,
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#FFFFFF",
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: "#0D9488",
      padding: 16,
      gap: 10,
      shadowColor: "#0D9488",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 10,
      elevation: 4,
    },
    intentHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    intentIconBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "#CCFBF1",
      alignItems: "center",
      justifyContent: "center",
    },
    intentDesc: {
      lineHeight: 20,
    },
    detailsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 2,
    },
    detailPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.isDark ? theme.colors.background.tinted : "#F8FAFC",
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    primaryIntentBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#0D9488",
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 16,
      gap: 8,
      marginTop: 4,
    },
    alternativesSection: {
      marginTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: 10,
      gap: 8,
    },
    altTitle: {
      marginBottom: 2,
    },
    altRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderRadius: 10,
    },
    altBullet: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.action.primary,
    },
    flex: {
      flex: 1,
    },
  });
}
