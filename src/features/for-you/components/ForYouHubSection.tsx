import React, { useState } from "react";
import { StyleSheet, View, Pressable } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import type { PublicProfessional } from "@/src/features/professionals/types";
import { useForYouRecommendations } from "../hooks/useForYouRecommendations";
import { ForYouCard } from "./ForYouCard";
import { RecommendationWhySheet } from "./RecommendationWhySheet";
import { PrivacyAndPersonalizationSheet } from "./PrivacyAndPersonalizationSheet";
import { ImproveRecommendationsSheet } from "./ImproveRecommendationsSheet";
import type { RecommendationItem } from "../types";
import { useForYouStore } from "../store/forYouStore";

export interface ForYouHubSectionProps {
  availableDoctors?: PublicProfessional[];
  recentDoctorProfiles?: PublicProfessional[];
  currentSearchSpecialty?: string | null;
  resumeCase?: {
    caseId?: string;
    specialty?: string;
    statusText?: string;
    doctorName?: string;
  } | null;
  onNavigateArea?: (specialty: string) => void;
  onNavigateDoctor?: (doctorId: string) => void;
  onNavigateAction?: (actionId: string, params?: Record<string, unknown>) => void;
}

export function ForYouHubSection({
  availableDoctors,
  recentDoctorProfiles,
  currentSearchSpecialty,
  resumeCase,
  onNavigateArea,
  onNavigateDoctor,
  onNavigateAction,
}: ForYouHubSectionProps) {
  const theme = useAppTheme();

  const {
    sections,
    allRecommendations,
    nextBestActions,
    suggestedDoctors,
    careContinuity,
    relevantServices,
    healthGoals,
    educationalContent,
    discovery,
    isPersonalizationEnabled,
    dismissRecommendation,
    markActionCompleted,
  } = useForYouRecommendations({
    availableDoctors,
    recentDoctorProfiles,
    currentSearchSpecialty,
    resumeCase,
  });

  const setConsent = useForYouStore((state) => state.setConsent);

  const [showMore, setShowMore] = useState(false);
  const [selectedWhyItem, setSelectedWhyItem] = useState<RecommendationItem | null>(null);
  const [showPrivacySheet, setShowPrivacySheet] = useState(false);
  const [showImproveSheet, setShowImproveSheet] = useState(false);

  const handleAction = (item: RecommendationItem) => {
    if (item.action.type === "open_area" && item.action.params?.specialty) {
      onNavigateArea?.(item.action.params.specialty as string);
    } else if (item.action.type === "open_doctor" && item.action.params?.doctorId) {
      onNavigateDoctor?.(item.action.params.doctorId as string);
    } else if (item.action.type === "open_action" && item.action.route) {
      onNavigateAction?.(item.action.route, item.action.params);
    }
  };

  if (!isPersonalizationEnabled) {
    return (
      <View testID="for-you-off-state" style={styles.container}>
        <View
          style={[
            styles.offStateCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              ...theme.shadows.xs,
            },
          ]}
        >
          <View style={styles.offStateTopRow}>
            <View
              style={[
                styles.offIconWrap,
                { backgroundColor: theme.colors.background.subtle },
              ]}
            >
              <AppIcon
                name="SlidersHorizontal"
                size={20}
                color={theme.colors.text.tertiary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodySm" weight="bold" align="right">
                شخصی‌سازی پیشنهادها غیرفعال است
              </AppText>
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.secondary, marginTop: 2, lineHeight: 18 }}
                align="right"
              >
                پیشنهادهای هوشمند متناسب با ترجیحات شما خاموش هستند. تمامی خدمات و جست‌وجوی پزشکان بدون محدودیت در دسترس شماست.
              </AppText>
            </View>
          </View>

          <View style={styles.offStateActions}>
            <Button
              title="فعال‌سازی شخصی‌سازی هوشمند"
              variant="outline"
              size="sm"
              onPress={() => setConsent("personalization", true)}
            />
            <Button
              title="تنظیمات حریم خصوصی"
              variant="ghost"
              size="sm"
              onPress={() => setShowPrivacySheet(true)}
            />
          </View>
        </View>

        <PrivacyAndPersonalizationSheet
          visible={showPrivacySheet}
          onClose={() => setShowPrivacySheet(false)}
        />
      </View>
    );
  }

  const hasAnyRecs = allRecommendations.length > 0;
  if (!hasAnyRecs) {
    return null;
  }

  // Visible items based on showMore toggle
  const primaryDoctors = suggestedDoctors.slice(0, 2);
  const primaryGoals = healthGoals.slice(0, 2);
  const primaryServices = relevantServices.slice(0, 2);

  const extraDoctors = suggestedDoctors.slice(2);
  const extraGoals = healthGoals.slice(2);
  const extraServices = relevantServices.slice(2);

  return (
    <View testID="for-you-section" style={styles.container}>
      {/* Header with Title and Control Buttons */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <AppText variant="headingSm" weight="bold" align="right">
            پیشنهادهایی برای شما
          </AppText>
        </View>

        <View style={styles.headerControls}>
          <Pressable
            onPress={() => setShowImproveSheet(true)}
            style={({ pressed }) => [
              styles.headerControlBtn,
              {
                backgroundColor: theme.colors.action.primarySoft,
                borderColor: theme.colors.action.primary,
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <AppIcon
              name="Sparkles"
              size={13}
              color={theme.colors.action.primary}
            />
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: theme.colors.action.primary }}
            >
              دقیق‌تر کن
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => setShowPrivacySheet(true)}
            hitSlop={8}
            accessibilityLabel="تنظیمات حریم خصوصی و شخصی‌سازی"
            style={({ pressed }) => [
              styles.iconControlBtn,
              { backgroundColor: theme.colors.background.subtle },
              pressed && { opacity: 0.7 },
            ]}
          >
            <AppIcon
              name="ShieldCheck"
              size={16}
              color={theme.colors.text.secondary}
            />
          </Pressable>
        </View>
      </View>

      {/* 1. Next Best Actions (Urgent Workflow Step) */}
      {nextBestActions.map((item) => (
        <ForYouCard
          key={item.id}
          item={item}
          onPressAction={handleAction}
          onPressWhy={setSelectedWhyItem}
          onPressDismiss={dismissRecommendation}
          onPressComplete={markActionCompleted}
        />
      ))}

      {/* 2. Suggested Doctors */}
      {primaryDoctors.map((item) => (
        <ForYouCard
          key={item.id}
          item={item}
          onPressAction={handleAction}
          onPressWhy={setSelectedWhyItem}
          onPressDismiss={dismissRecommendation}
          onPressComplete={markActionCompleted}
        />
      ))}

      {/* 3. Health Goals */}
      {primaryGoals.map((item) => (
        <ForYouCard
          key={item.id}
          item={item}
          onPressAction={handleAction}
          onPressWhy={setSelectedWhyItem}
          onPressDismiss={dismissRecommendation}
          onPressComplete={markActionCompleted}
        />
      ))}

      {/* 4. Relevant Services */}
      {primaryServices.map((item) => (
        <ForYouCard
          key={item.id}
          item={item}
          onPressAction={handleAction}
          onPressWhy={setSelectedWhyItem}
          onPressDismiss={dismissRecommendation}
          onPressComplete={markActionCompleted}
        />
      ))}

      {/* 5. Expanded items when showMore is true */}
      {showMore && (
        <View style={styles.expandedStack}>
          {extraDoctors.map((item) => (
            <ForYouCard
              key={item.id}
              item={item}
              onPressAction={handleAction}
              onPressWhy={setSelectedWhyItem}
              onPressDismiss={dismissRecommendation}
              onPressComplete={markActionCompleted}
            />
          ))}

          {extraGoals.map((item) => (
            <ForYouCard
              key={item.id}
              item={item}
              onPressAction={handleAction}
              onPressWhy={setSelectedWhyItem}
              onPressDismiss={dismissRecommendation}
              onPressComplete={markActionCompleted}
            />
          ))}

          {careContinuity.map((item) => (
            <ForYouCard
              key={item.id}
              item={item}
              onPressAction={handleAction}
              onPressWhy={setSelectedWhyItem}
              onPressDismiss={dismissRecommendation}
              onPressComplete={markActionCompleted}
            />
          ))}

          {educationalContent.map((item) => (
            <ForYouCard
              key={item.id}
              item={item}
              onPressAction={handleAction}
              onPressWhy={setSelectedWhyItem}
              onPressDismiss={dismissRecommendation}
              onPressComplete={markActionCompleted}
            />
          ))}

          {extraServices.map((item) => (
            <ForYouCard
              key={item.id}
              item={item}
              onPressAction={handleAction}
              onPressWhy={setSelectedWhyItem}
              onPressDismiss={dismissRecommendation}
              onPressComplete={markActionCompleted}
            />
          ))}

          {discovery.map((item) => (
            <ForYouCard
              key={item.id}
              item={item}
              onPressAction={handleAction}
              onPressWhy={setSelectedWhyItem}
              onPressDismiss={dismissRecommendation}
              onPressComplete={markActionCompleted}
            />
          ))}
        </View>
      )}

      {/* Show More / Show Less Button */}
      <View style={styles.showMoreContainer}>
        <Button
          title={showMore ? "نمایش کمتر ↑" : "نمایش موارد بیشتر ↓"}
          variant="ghost"
          size="sm"
          fullWidth
          onPress={() => setShowMore((prev) => !prev)}
        />
      </View>

      {/* Sheets */}
      <RecommendationWhySheet
        visible={Boolean(selectedWhyItem)}
        item={selectedWhyItem}
        onClose={() => setSelectedWhyItem(null)}
        onDismiss={(item) => dismissRecommendation(item.id)}
        onComplete={(item) => markActionCompleted(item.id)}
        onOpenPreferences={() => setShowImproveSheet(true)}
      />

      <PrivacyAndPersonalizationSheet
        visible={showPrivacySheet}
        onClose={() => setShowPrivacySheet(false)}
      />

      <ImproveRecommendationsSheet
        visible={showImproveSheet}
        onClose={() => setShowImproveSheet(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  titleWrap: {
    flex: 1,
  },
  headerControls: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  headerControlBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  iconControlBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  expandedStack: {
    marginTop: 4,
  },
  showMoreContainer: {
    marginTop: 6,
  },
  offStateCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  offStateTopRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 12,
  },
  offIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  offStateActions: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
});
