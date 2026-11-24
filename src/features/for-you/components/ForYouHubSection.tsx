import React, { useState } from "react";
import { StyleSheet, View, Pressable, ScrollView } from "react-native";
import { toPersianDigits } from "@/src/utils/digits";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import type { PublicProfessional } from "@/src/features/professionals/types";
import { useForYouRecommendations } from "../hooks/useForYouRecommendations";
import { ForYouCard } from "./ForYouCard";
import { RecommendationWhySheet } from "./RecommendationWhySheet";
import { PrivacyAndPersonalizationSheet } from "./PrivacyAndPersonalizationSheet";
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

  // Limit initial display to exactly 5 items
  const initialItems = allRecommendations.slice(0, 5);
  const remainingItems = allRecommendations.slice(5);
  const hasMore = remainingItems.length > 0;

  return (
    <View testID="for-you-section" style={styles.container}>
      {/* Header with Title and Privacy Control Button */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <AppText variant="headingSm" weight="bold" align="right">
            پیشنهادهایی برای شما
          </AppText>
        </View>

        <View style={styles.headerControls}>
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
              size={18}
              color={theme.colors.action.primary}
            />
          </Pressable>
        </View>
      </View>

      {/* Primary 5 Recommendation Cards in Horizontal Scroll */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalScrollContent}
      >
        {initialItems.map((item) => (
          <ForYouCard
            key={item.id}
            item={item}
            carousel
            onPressAction={handleAction}
            onPressWhy={setSelectedWhyItem}
            onPressDismiss={dismissRecommendation}
            onPressComplete={markActionCompleted}
          />
        ))}
      </ScrollView>

      {/* Expanded items when showMore is true */}
      {showMore && hasMore && (
        <View style={styles.expandedStack}>
          {remainingItems.map((item) => (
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
      {hasMore && (
        <View style={styles.showMoreContainer}>
          <Button
            title={
              showMore
                ? "نمایش کمتر ↑"
                : `بیشتر (${toPersianDigits(remainingItems.length)} پیشنهاد دیگر) ↓`
            }
            variant="ghost"
            size="sm"
            fullWidth
            onPress={() => setShowMore((prev) => !prev)}
          />
        </View>
      )}

      {/* Sheets */}
      <RecommendationWhySheet
        visible={Boolean(selectedWhyItem)}
        item={selectedWhyItem}
        onClose={() => setSelectedWhyItem(null)}
        onDismiss={(item) => dismissRecommendation(item.id)}
        onComplete={(item) => markActionCompleted(item.id)}
        onOpenPreferences={() => setShowPrivacySheet(true)}
      />

      <PrivacyAndPersonalizationSheet
        visible={showPrivacySheet}
        onClose={() => setShowPrivacySheet(false)}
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
  iconControlBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  expandedStack: {
    marginTop: 8,
  },
  horizontalScrollContent: {
    flexDirection: "row-reverse",
    gap: 12,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  showMoreContainer: {
    marginTop: 8,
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
