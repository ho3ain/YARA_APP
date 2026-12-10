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

const PROMPT_SUGGESTIONS = [
  "برای مادرم پزشک می‌خوام",
  "بررسی و تفسیر جواب آزمایش",
  "پرستار برای پانسمان در منزل",
  "مشاوره با داروساز درباره داروهام",
];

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
      {/* Search Input Box with AI Assistant Badge */}
      <View style={styles.searchBar}>
        <View style={styles.aiBadge}>
          <AppIcon name="Sparkles" size={16} color={theme.colors.action.primary} />
        </View>
        <TextInput
          style={styles.input}
          placeholder="نیاز سلامت خود را به زبان خودتان بنویسید..."
          placeholderTextColor={theme.colors.text.tertiary}
          value={query}
          onChangeText={setQuery}
          textAlign="right"
          accessibilityLabel="جستجوی هوشمند نیاز سلامت"
          testID="smart-search-input"
        />
        {query ? (
          <Pressable
            onPress={() => setQuery("")}
            style={styles.clearBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="پاک کردن متن جستجو"
          >
            <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
          </Pressable>
        ) : null}
      </View>

      {/* Example Prompt Chips */}
      {!query ? (
        <View style={styles.promptsContainer}>
          <AppText variant="captionSm" color="secondary" style={styles.promptLabel}>
            پیشنهادهای متداول:
          </AppText>
          <View style={styles.promptsRow}>
            {PROMPT_SUGGESTIONS.map((p) => (
              <Pressable
                key={p}
                onPress={() => setQuery(p)}
                style={({ pressed }) => [
                  styles.promptChip,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <AppText variant="captionSm" style={styles.promptText}>
                  {p}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* Dynamic Intent & Ambiguity Resolution Card */}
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

          {/* Extracted Context Badges (Recipient / Modality) */}
          {(intentResult.extractedDetails.recipient || intentResult.extractedDetails.modality) ? (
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
      paddingVertical: theme.spacing.xs,
    },
    searchBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#FFFFFF",
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: theme.isDark ? theme.colors.border.secondary : "#E2E8F0",
      paddingHorizontal: 12,
      height: 52,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 2,
    },
    aiBadge: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 8,
    },
    input: {
      flex: 1,
      height: "100%",
      fontSize: 14,
      fontFamily: theme.typography.fontFamily.persian,
      color: theme.colors.text.primary,
      paddingHorizontal: 6,
    },
    clearBtn: {
      padding: 6,
    },
    promptsContainer: {
      marginTop: 10,
      gap: 6,
    },
    promptLabel: {
      marginRight: 4,
    },
    promptsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },
    promptChip: {
      backgroundColor: theme.isDark ? theme.colors.background.tinted : "#F1F5F9",
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    promptText: {
      color: theme.colors.text.secondary,
    },
    intentCard: {
      marginTop: 12,
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#FFFFFF",
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: "#0D9488",
      padding: 16,
      gap: 10,
      shadowColor: "#0D9488",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 3,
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
