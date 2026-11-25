import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  FlatList,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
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
  onSelectDoctor?: (doctorId: string) => void;
  onOpenAction?: (actionId: string) => void;
}

export function ForYouHubSection({
  availableDoctors,
  recentDoctorProfiles,
  currentSearchSpecialty,
  resumeCase,
  onNavigateArea,
  onNavigateDoctor,
  onNavigateAction,
  onSelectDoctor,
  onOpenAction,
}: ForYouHubSectionProps) {
  const theme = useAppTheme();

  const {
    allRecommendations,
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

  const [activeIndex, setActiveIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [selectedWhyItem, setSelectedWhyItem] = useState<RecommendationItem | null>(null);
  const [showPrivacySheet, setShowPrivacySheet] = useState(false);

  const handleAction = (item: RecommendationItem) => {
    if (item.action.type === "open_area" && item.action.params?.specialty) {
      onNavigateArea?.(item.action.params.specialty as string);
    } else if (item.action.type === "open_doctor" && item.action.params?.doctorId) {
      if (onSelectDoctor) {
        onSelectDoctor(item.action.params.doctorId as string);
      } else {
        onNavigateDoctor?.(item.action.params.doctorId as string);
      }
    } else if (item.action.type === "open_action" && item.action.route) {
      if (onOpenAction) {
        onOpenAction(item.action.route);
      } else {
        onNavigateAction?.(item.action.route, item.action.params);
      }
    }
  };

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== containerWidth) {
      setContainerWidth(w);
    }
  }, [containerWidth]);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (containerWidth <= 0) return;
      const offset = e.nativeEvent.contentOffset.x;
      const index = Math.round(offset / containerWidth);
      setActiveIndex(index);
    },
    [containerWidth],
  );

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

  // Exactly maximum 5 items for the clean slider
  const sliderItems = allRecommendations.slice(0, 5);
  if (sliderItems.length === 0) {
    return null;
  }

  return (
    <View testID="for-you-section" style={styles.container} onLayout={handleLayout}>
      {/* Header with Title and Privacy Button */}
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

      {/* 100% Width Horizontal Paging Slider */}
      {containerWidth > 0 ? (
        <FlatList
          data={sliderItems}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          renderItem={({ item }) => (
            <View style={{ width: containerWidth }}>
              <ForYouCard
                item={item}
                carousel={false}
                onPressAction={handleAction}
                onPressWhy={setSelectedWhyItem}
                onPressDismiss={dismissRecommendation}
                onPressComplete={markActionCompleted}
              />
            </View>
          )}
        />
      ) : (
        <ForYouCard
          item={sliderItems[0]}
          carousel={false}
          onPressAction={handleAction}
          onPressWhy={setSelectedWhyItem}
          onPressDismiss={dismissRecommendation}
          onPressComplete={markActionCompleted}
        />
      )}

      {/* Pagination Dots Indicator */}
      {sliderItems.length > 1 && (
        <View style={styles.paginationRow}>
          {sliderItems.map((_, idx) => {
            const isActive = idx === activeIndex;
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  isActive
                    ? [styles.activeDot, { backgroundColor: theme.colors.action.primary }]
                    : [styles.inactiveDot, { backgroundColor: theme.colors.border.secondary }],
                ]}
              />
            );
          })}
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
    paddingHorizontal: 0,
    paddingTop: 8,
    paddingBottom: 4,
    width: "100%",
  },
  headerRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    paddingHorizontal: 4,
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
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
    marginBottom: 4,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  activeDot: {
    width: 20,
  },
  inactiveDot: {
    width: 6,
  },
  offStateCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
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
